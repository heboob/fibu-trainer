import { hash } from '../engine/random';
import { emptyProgress, type Progress } from './progress';
import type { Card } from './srs';

/**
 * Fortschritt kompakt verpacken, damit er in QR-Codes passt:
 * JSON -> deflate -> base64url -> in Teile zerlegt.
 * Jeder QR-Code traegt "FT1/<nr>/<anzahl>/<pruefsumme>/<daten>".
 */

const PREFIX = 'FT1';
export const PART_SIZE = 650;

interface Packed {
  c: [string, number, number, number, number, number][];
  l: [string, number, number, number][];
  x: [string, number][];
  e: Record<string, number>;
  s: string[];
  b: number;
  /** Klausur-Ergebnisse: [Klausur, Zeit, Punkte, max, Note] */
  k?: [string, number, number, number, string][];
  /** T-Konten: [Aufgabe, pos, ok[], bad[], sb | 0, t, Mischung, Anfangsbestaende 0/1] */
  a?: [string, number, number[], number[], [number, number] | 0, number, number?, number?][];
}

function pack(p: Progress): Packed {
  return {
    c: Object.entries(p.cards).map(([id, c]) => [id, c.b, c.d, c.t, c.n, c.w]),
    l: Object.entries(p.lessons).map(([id, l]) => [id, l.n, Math.round(l.acc * 100), l.t]),
    x: Object.entries(p.xp),
    e: p.err,
    s: Object.keys(p.tips),
    b: p.best,
    a: Object.entries(p.a4 ?? {}).map(([id, s]) => [id, s.pos, s.ok, s.bad, s.sb ?? 0, s.t, s.g ?? 1, s.eb ? 1 : 0]),
    k: (p.exams ?? []).map((e) => [e.def, e.ts, e.pts, e.max, e.grade]),
  };
}

function unpack(k: Packed): Progress {
  const p = emptyProgress();
  for (const [id, b, d, t, n, w] of k.c ?? []) p.cards[id] = { b, d, t, n, w } satisfies Card;
  for (const [id, n, acc, t] of k.l ?? []) p.lessons[id] = { n, acc: acc / 100, t };
  for (const [d, v] of k.x ?? []) p.xp[d] = v;
  p.err = k.e ?? {};
  for (const id of k.s ?? []) p.tips[id] = 1;
  p.best = k.b ?? 0;
  for (const [id, pos, ok, bad, sb, t, g, eb] of k.a ?? [])
    p.a4[id] = { pos, ok, bad, sb: sb || undefined, t, g: g ?? 1, eb: eb || pos > 0 ? 1 : undefined };
  p.exams = (k.k ?? []).map(([def, ts, pts, max, grade]) => ({ def, ts, pts, max, grade, parts: {} }));
  p.old = 1;
  p.oldA4 = 1;
  return p;
}

function toB64url(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64url(s: string): Uint8Array {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
  return out;
}

async function pipe(data: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const res = new Response(new Blob([data as BlobPart]).stream().pipeThrough(stream));
  return new Uint8Array(await res.arrayBuffer());
}

const canZip = typeof CompressionStream !== 'undefined';

/** Fortschritt -> Text (z = komprimiert, j = nur JSON). */
export async function encodeProgress(p: Progress): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(pack(p)));
  if (canZip) return 'z' + toB64url(await pipe(json, new CompressionStream('deflate-raw')));
  return 'j' + toB64url(json);
}

export async function decodeProgress(s: string): Promise<Progress> {
  const kind = s[0];
  let bytes = fromB64url(s.slice(1));
  if (kind === 'z') bytes = await pipe(bytes, new DecompressionStream('deflate-raw'));
  else if (kind !== 'j') throw new Error('Unbekanntes Format');
  return unpack(JSON.parse(new TextDecoder().decode(bytes)) as Packed);
}

/** Text in QR-taugliche Teile zerlegen. */
export function toFrames(code: string, size = PART_SIZE): string[] {
  const h = hash(code).toString(36);
  const n = Math.max(1, Math.ceil(code.length / size));
  return Array.from({ length: n }, (_, i) => `${PREFIX}/${i + 1}/${n}/${h}/${code.slice(i * size, (i + 1) * size)}`);
}

/** Sammelt gescannte Teile, bis der Code vollstaendig ist. */
export class FrameCollector {
  private parts = new Map<number, string>();
  private total = 0;
  private sum = '';

  /** true, wenn der Text ein gueltiger Teil war. */
  add(text: string): boolean {
    const m = /^FT1\/(\d+)\/(\d+)\/([0-9a-z]+)\/(.*)$/s.exec(text.trim());
    if (!m) return false;
    const [, i, n, h, data] = m;
    if (h !== this.sum) {
      // Neuer Code (anderes Geraet oder neuer Stand) -> von vorn.
      this.parts.clear();
      this.sum = h;
      this.total = +n;
    }
    this.parts.set(+i, data);
    return true;
  }

  get received(): number {
    return this.parts.size;
  }

  get expected(): number {
    return this.total;
  }

  /** Fertiger Code oder null; prueft die Pruefsumme. */
  result(): string | null {
    if (!this.total || this.parts.size < this.total) return null;
    let code = '';
    for (let i = 1; i <= this.total; i++) code += this.parts.get(i) ?? '';
    return hash(code).toString(36) === this.sum ? code : null;
  }
}
