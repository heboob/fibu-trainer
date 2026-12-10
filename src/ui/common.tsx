import { useEffect, useRef, type ComponentPropsWithRef, type ReactNode } from 'react';
import { ACC, nm } from '../domain/content';
import { eur } from '../domain/format';
import type { Row } from '../domain/types';
import { IconCheck, IconInfo, IconX } from './icons';

type Variant = 'primary' | 'ok' | 'bad' | 'warn' | 'ghost' | 'plain' | 'inverse';

export function Btn({
  variant = 'primary',
  block,
  small,
  className = '',
  ...rest
}: ComponentPropsWithRef<'button'> & { variant?: Variant; block?: boolean; small?: boolean }) {
  return (
    <button
      type="button"
      className={`btn btn-${variant}${block ? ' btn-block' : ''}${small ? ' btn-small' : ''} ${className}`}
      {...rest}
    />
  );
}

/** Vertrauenswuerdiges HTML aus den Lerninhalten (Fett, Listen, Tabellen). */
export function Html({ html, className, as: Tag = 'div' }: { html: string; className?: string; as?: 'div' | 'span' | 'p' | 'li' }) {
  return <Tag className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}

export function ProgressBar({ value, label }: { value: number; label?: string }) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <div className="pbar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} aria-label={label}>
      {/* kleiner Mindestbalken, sobald es losgeht – leer bleibt leer */}
      <div className="pbar-fill" style={{ width: pct > 0 ? `max(16px, ${pct}%)` : 0 }} />
    </div>
  );
}

/** Buchungssatz als Tabelle: Soll | an | Haben. */
export function SolutionTable({ S, H, none }: { S: Row[]; H: Row[]; none?: boolean }) {
  if (none) return <div className="sol sol-none">Keine Buchung</div>;
  const n = Math.max(S.length, H.length, 1);
  return (
    <table className="sol">
      <thead>
        <tr>
          <th>Soll</th>
          <th aria-hidden="true" />
          <th>Haben</th>
        </tr>
      </thead>
      <tbody>
        {Array.from({ length: n }, (_, i) => (
          <tr key={i}>
            <td>{S[i] && <Cell r={S[i]} />}</td>
            <td className="sol-an">{i === 0 ? 'an' : ''}</td>
            <td>{H[i] && <Cell r={H[i]} />}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Cell({ r }: { r: Row }) {
  return (
    <>
      <span className="sol-k" title={ACC[r[0]] ? undefined : r[0]}>{nm(r[0])}</span>
      <span className="sol-a">{Number.isNaN(r[1]) ? '–' : `${eur(r[1])} €`}</span>
    </>
  );
}

// Betraege wie "8.925 €", "100,- €", "19%" oder "4.000EUR" im Aufgabentext.
const AMOUNT = /(\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:,\d+)?)(,-)?(\s?)(€|EUR\b|Euro\b|%)/g;

/** Aufgabentext mit hervorgehobenen Betraegen – so findet das Auge die Zahlen schneller. */
export function TaskText({ text, className }: { text: string; className?: string }) {
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(AMOUNT)) {
    const i = m.index ?? 0;
    if (i > last) out.push(text.slice(last, i));
    const unit = m[4] === 'EUR' || m[4] === 'Euro' ? '€' : m[4];
    out.push(
      <span key={i} className="amt-hl">
        {m[1]}
        {m[2] ?? ''}
        {' '}
        {unit}
      </span>,
    );
    last = i + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <p className={className}>{out}</p>;
}

export interface CheckItem {
  st: 'ok' | 'warn' | 'bad';
  /** statt "Stimmt/Fast/Falsch" */
  label?: string;
  title: string;
  side?: string;
  amount?: ReactNode;
  text: string;
}

const STATUS = { ok: 'Stimmt', warn: 'Fast', bad: 'Falsch' } as const;

/** Liste "Zeile fuer Zeile": jede Zeile ein eigener Kasten – gruen richtig, gelb fast, rot falsch. */
export function CheckList({ items }: { items: CheckItem[] }) {
  return (
    <ul className="lines">
      {items.map((x, i) => (
        <li key={i} className={`line line-${x.st}`}>
          <div className="line-h">
            <span className="line-st">
              {x.st === 'ok' ? <IconCheck size={16} /> : x.st === 'bad' ? <IconX size={15} /> : <IconInfo size={16} />}
              {x.label ?? STATUS[x.st]}
            </span>
            {x.side && <span className="pill">{x.side}</span>}
            {x.amount != null && <span className="line-a">{x.amount}</span>}
          </div>
          <div className="line-k">{x.title}</div>
          {x.text && <p className="line-c">{x.text}</p>}
        </li>
      ))}
    </ul>
  );
}

/** Farbiger Inhaltskasten fuer Rueckmeldungen: gruen = richtig, rot = Fehler. */
export function ResultBox({ tone, children }: { tone: 'ok' | 'bad' | 'warn'; children: ReactNode }) {
  return <div className={`rbox rbox-${tone}`}>{children}</div>;
}

/** Block, der beim Erscheinen sanft in den sichtbaren Bereich scrollt (ueber die Ergebnis-Leiste). */
export function Reveal({ children, className, role }: { children: ReactNode; className?: string; role?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const t = setTimeout(() => ref.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 60);
    return () => clearTimeout(t);
  }, []);
  return (
    <div ref={ref} className={className} role={role}>
      {children}
    </div>
  );
}

export function Note({ title, children, tone = 'plain' }: { title: string; children: ReactNode; tone?: 'plain' | 'accent' }) {
  return (
    <div className={`note note-${tone}`}>
      <div className="note-t">{title}</div>
      <div className="note-b">{children}</div>
    </div>
  );
}

export type FootStatus = 'idle' | 'ok' | 'okTip' | 'bad' | 'skip';

export interface FootAction {
  label: string;
  onClick: () => void;
  disabled?: boolean;
}

/**
 * Leiste unten in der Lektion. Im Ergebnis-Zustand faerbt sie sich
 * (gruen/rot) und zeigt die Rueckmeldung – wie bei Lern-Apps ueblich.
 */
export function Footer({
  status,
  title,
  sub,
  primary,
  secondary = [],
}: {
  status: FootStatus;
  title?: string;
  sub?: string;
  primary: FootAction;
  secondary?: FootAction[];
}) {
  const btnRef = useRef<HTMLButtonElement>(null);
  const tone = status === 'ok' || status === 'okTip' ? 'ok' : status === 'bad' ? 'bad' : status === 'skip' ? 'warn' : 'idle';

  // Enter loest die Hauptaktion aus (ausser in mehrzeiligen Feldern).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
      const t = e.target as HTMLElement | null;
      // Textfelder mit eigener Enter-Logik und Buttons (die klicken selbst) auslassen.
      if (t?.tagName === 'TEXTAREA' || t?.tagName === 'BUTTON' || t?.dataset.ownEnter) return;
      if (primary.disabled) return;
      e.preventDefault();
      primary.onClick();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [primary]);

  useEffect(() => {
    if (tone !== 'idle') btnRef.current?.focus({ preventScroll: true });
  }, [tone]);

  return (
    <footer className={`foot foot-${tone}`}>
      <div className="foot-in">
        {tone !== 'idle' && (
          <div className="foot-msg" role="status" aria-live="polite">
            <span className="foot-ico">{tone === 'ok' ? <IconCheck size={26} /> : tone === 'bad' ? <IconX size={24} /> : <IconInfo size={26} />}</span>
            <div>
              <div className="foot-t">{title}</div>
              {sub && <div className="foot-s">{sub}</div>}
            </div>
          </div>
        )}
        {tone === 'idle' && secondary.length > 0 && (
          <div className="foot-sec">
            {secondary.map((a) => (
              <Btn key={a.label} variant="ghost" onClick={a.onClick} disabled={a.disabled}>
                {a.label}
              </Btn>
            ))}
          </div>
        )}
        <Btn
          ref={btnRef}
          className="foot-main"
          variant={tone === 'ok' ? 'ok' : tone === 'bad' ? 'bad' : tone === 'warn' ? 'warn' : 'primary'}
          onClick={primary.onClick}
          disabled={primary.disabled}
        >
          {primary.label}
        </Btn>
      </div>
    </footer>
  );
}

export function Modal({ children, onClose, wide }: { children: ReactNode; onClose: () => void; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);
  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal${wide ? ' modal-wide' : ''}`} role="dialog" aria-modal="true">
        {children}
      </div>
    </div>
  );
}
