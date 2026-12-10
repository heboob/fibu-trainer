/** Kleiner, reproduzierbarer Zufallsgenerator (mulberry32). */
export function seeded(seed: string | number): () => number {
  let h = typeof seed === 'number' ? seed : hash(seed);
  return () => {
    h |= 0;
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function shuffle<T>(a: T[], r: () => number = Math.random): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

/** Teilt a in n moeglichst gleich grosse Stuecke. */
export function chunks<T>(a: T[], n: number): T[][] {
  const out: T[][] = [];
  let i = 0;
  for (let c = 0; c < n; c++) {
    const size = Math.floor(a.length / n) + (c < a.length % n ? 1 : 0);
    out.push(a.slice(i, i + size));
    i += size;
  }
  return out.filter((x) => x.length);
}
