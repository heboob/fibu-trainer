import { useRef, useState, type ChangeEvent, type KeyboardEvent as RKE } from 'react';
import { SIDE, searchAccounts } from '../../domain/accounts';
import { ACC, nm } from '../../domain/content';
import { norm } from '../../domain/format';
import type { Side } from '../../domain/types';
import { IconPlus, IconX } from '../icons';

/** Eine Zeile: Konto (gewaehlt oder getippter Text) und Betrag. */
export interface Slot {
  k: string | null;
  text: string;
  amt: string;
}
export type Rows = Record<Side, Slot[]>;
export type Mark = 'ok' | 'warn' | 'bad';

export const emptySlot = (): Slot => ({ k: null, text: '', amt: '' });
export const emptyRows = (n: number): Rows => ({ S: Array.from({ length: n }, emptySlot), H: Array.from({ length: n }, emptySlot) });

/** Getippten Kontotext eindeutig aufloesen (Nummer, exakter Name oder einziger Treffer). */
export function resolveAccount(text: string): string | null {
  const v = text.trim();
  if (!v) return null;
  const d = /^(\d{4})\b/.exec(v);
  if (d && ACC[d[1]]) return d[1];
  for (const k of Object.keys(ACC)) if (norm(ACC[k].name) === norm(v) || norm(nm(k)) === norm(v)) return k;
  const m = searchAccounts(v, 2);
  return m.length === 1 ? m[0] : null;
}

/**
 * Betrag beim Tippen formatieren: 10000 -> 10.000, Komma fuer Cent (max. 2 Stellen).
 * Wie im alten Trainer.
 */
export function formatAmount(v: string): string {
  if (/^\s*[-−–]/.test(v)) return '-' + formatAmount(v.replace(/^\s*[-−–]+/, ''));
  v = v.replace(/[^\d,]/g, '');
  const i = v.indexOf(',');
  let a = i < 0 ? v : v.slice(0, i);
  const b = i < 0 ? null : v.slice(i + 1).replace(/,/g, '').slice(0, 2);
  a = a.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return b === null ? a : (a || '0') + ',' + b;
}

/** Betragsfeld mit Tausenderpunkten beim Tippen; "." wird zum Komma (wenn noch keins da ist). */
export function AmountInput({
  value,
  onChange,
  disabled,
  label,
  inputRef,
}: {
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  label: string;
  inputRef?: (el: HTMLInputElement | null) => void;
}) {
  const onInput = (e: ChangeEvent<HTMLInputElement>) => {
    const el = e.target;
    let v = el.value;
    let pos = el.selectionStart ?? v.length;
    const typed = (e.nativeEvent as InputEvent).data;
    if (typed === '.' || typed === '·') {
      const has = v.slice(0, pos - 1).includes(',') || v.slice(pos).includes(',');
      v = v.slice(0, pos - 1) + (has ? '' : ',') + v.slice(pos);
      pos = pos - (has ? 1 : 0);
    }
    // Cursor hinter derselben Anzahl Ziffern halten
    const keep = v.slice(0, pos).replace(/[^\d,]/g, '').length;
    const f = formatAmount(v);
    onChange(f);
    requestAnimationFrame(() => {
      let n = 0;
      let p = 0;
      while (p < f.length && n < keep) {
        if (/[\d,]/.test(f[p])) n++;
        p++;
      }
      try {
        el.setSelectionRange(p, p);
      } catch {
        /* einige Browser erlauben das nicht bei inputmode=decimal */
      }
    });
  };
  return (
    <label className="bk-amt">
      <input ref={inputRef} inputMode="decimal" autoComplete="off" placeholder="Betrag" value={value} disabled={disabled} onChange={onInput} aria-label={label} />
      <span>€</span>
    </label>
  );
}

/** Kontofeld: direkt tippen, darunter Vorschlaege (keine Fenster, kein Aufklappbereich). */
function AccountInput({
  slot,
  onText,
  onPick,
  disabled,
  label,
}: {
  slot: Slot;
  onText: (t: string) => void;
  onPick: (k: string) => void;
  disabled?: boolean;
  label: string;
}) {
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const value = slot.k ? nm(slot.k) : slot.text;
  const sug = open && !slot.k && slot.text.trim() ? searchAccounts(slot.text, 7) : [];

  const pick = (k: string) => {
    onPick(k);
    setOpen(false);
  };

  const onKey = (e: RKE<HTMLInputElement>) => {
    if (!sug.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setHi((h) => (h + (e.key === 'ArrowDown' ? 1 : -1) + sug.length) % sug.length);
    } else if (e.key === 'Enter' || e.key === 'Tab') {
      if (e.key === 'Enter') e.preventDefault();
      pick(sug[Math.min(hi, sug.length - 1)]);
    } else if (e.key === 'Escape') setOpen(false);
  };

  return (
    <div className="bk-accw">
      <input
        className={`bk-acc-in${slot.k ? ' is-set' : slot.text.trim() ? ' is-typed' : ''}`}
        value={value}
        disabled={disabled}
        placeholder="Konto (Nr. oder Name)"
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        enterKeyHint="next"
        data-own-enter="1"
        aria-label={label}
        aria-autocomplete="list"
        aria-expanded={sug.length > 0}
        onChange={(e) => {
          onText(e.target.value);
          setOpen(true);
          setHi(0);
        }}
        onFocus={(e) => {
          if (slot.k) e.target.select();
          else if (slot.text) setOpen(true);
        }}
        onKeyDown={onKey}
        onBlur={() => {
          setTimeout(() => setOpen(false), 150);
          if (!slot.k && slot.text.trim()) {
            const r = resolveAccount(slot.text);
            if (r) onPick(r);
          }
        }}
      />
      {sug.length > 0 && (
        <div className="bk-sug" role="listbox">
          {sug.map((k, i) => (
            <div
              key={k}
              role="option"
              aria-selected={i === hi}
              className={i === hi ? 'is-on' : ''}
              onPointerDown={(e) => {
                e.preventDefault();
                pick(k);
              }}
            >
              <b>{k}</b> {ACC[k].name}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Eingabe eines Buchungssatzes: Soll-Zeilen an Haben-Zeilen. */
export function BookingEditor({
  rows,
  onChange,
  marks = {},
  locked,
}: {
  rows: Rows;
  onChange: (r: Rows) => void;
  marks?: Record<string, Mark>;
  locked?: boolean;
}) {
  const amtRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const update = (side: Side, i: number, patch: Partial<Slot>) => onChange({ ...rows, [side]: rows[side].map((s, j) => (j === i ? { ...s, ...patch } : s)) });

  const clearRow = (side: Side, i: number) => {
    const list = rows[side].length > 1 && !rows[side][i].k && !rows[side][i].text && !rows[side][i].amt ? rows[side].filter((_, j) => j !== i) : rows[side].map((s, j) => (j === i ? emptySlot() : s));
    onChange({ ...rows, [side]: list });
  };

  const sideBlock = (side: Side) => (
    <div className="bk-side">
      <div className="bk-lbl">{SIDE[side]}</div>
      {rows[side].map((s, i) => {
        const key = `${side}${i}`;
        return (
          <div key={key} className={`bk-row${marks[key] ? ` m-${marks[key]}` : ''}`}>
            <AccountInput
              slot={s}
              disabled={locked}
              label={`Konto ${SIDE[side]}, Zeile ${i + 1}`}
              onText={(text) => update(side, i, { k: null, text })}
              onPick={(k) => {
                update(side, i, { k, text: '' });
                // gleich den Betrag eintippen
                requestAnimationFrame(() => amtRefs.current[key]?.focus());
              }}
            />
            <AmountInput
              value={s.amt}
              disabled={locked}
              label={`Betrag ${SIDE[side]}, Zeile ${i + 1}`}
              onChange={(amt) => update(side, i, { amt })}
              inputRef={(el) => {
                amtRefs.current[key] = el;
              }}
            />
            {!locked && (s.k || s.text || s.amt || rows[side].length > 1) && (
              <button type="button" className="bk-del" onClick={() => clearRow(side, i)} aria-label="Zeile leeren">
                <IconX size={16} />
              </button>
            )}
          </div>
        );
      })}
      {!locked && (
        <button type="button" className="bk-add" onClick={() => onChange({ ...rows, [side]: [...rows[side], emptySlot()] })}>
          <IconPlus size={16} /> Zeile
        </button>
      )}
    </div>
  );

  return (
    <div className="bk">
      {sideBlock('S')}
      <div className="bk-an">an</div>
      {sideBlock('H')}
    </div>
  );
}

/** Zeilen einer Seite pruefen: [Konto, Betrag] – oder Fehlermeldung. */
export function collectRows(slots: Slot[]): [string, number][] | string {
  const out: [string, number][] = [];
  for (const s of slots) {
    if (!s.k && !s.text.trim() && !s.amt.trim()) continue;
    if (!s.k && s.text.trim()) return `Konto „${s.text.trim()}“ ist nicht eindeutig – wähl es aus den Vorschlägen.`;
    const a = parseAmount(s.amt);
    if (!s.k || Number.isNaN(a)) return 'Jede Zeile braucht Konto und Betrag.';
    out.push([s.k, a]);
  }
  return out;
}

function parseAmount(s: string): number {
  const v = s.trim().replace(/\./g, '').replace(',', '.');
  if (!/^-?\d*\.?\d+$/.test(v)) return NaN;
  return parseFloat(v);
}
