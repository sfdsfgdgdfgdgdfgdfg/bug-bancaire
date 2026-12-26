import { useId, useState } from 'react';
import type { Action, GameState, Outcome } from '../engine';
import { euros } from './format';

export interface Props { game: GameState; quiet: (a: Action) => Outcome | null; onClose: () => void; frozen: boolean }
/** `hold` fige le solde affiché pendant un tirage, pour ne pas dévoiler le résultat. */
export type TableProps = Props & { hold: (on: boolean) => void };

/** Mises toutes prêtes, en part du solde. */
const QUICK: [number, string][] = [[0.1, '10 %'], [0.25, '25 %'], [0.5, '50 %'], [1, 'Tout']];
export const part = (max: number, share: number) => Math.max(1, Math.floor(max * share));

/** La mise : on tape la somme voulue, ou on choisit un montant tout prêt. Toujours entre 1 € et la mise maximale. */
export function Bet({ bet, max, set, disabled }: { bet: number; max: number; set: (n: number) => void; disabled?: boolean }) {
  const id = useId();
  // Texte en cours de frappe : la case peut être vide un instant sans changer la mise.
  const [text, setText] = useState<string | null>(null);
  const type = (raw: string) => {
    const digits = raw.replace(/\D/g, '').replace(/^0+/, '').slice(0, 15);
    const n = Math.min(max, Number(digits));
    setText(digits && String(n));
    if (n >= 1) set(n);
  };
  return (
    <div className="stake">
      <div className="stake-row">
        <label htmlFor={id}>Ta mise<small>Jusqu’à {euros(max)}, tout ton solde</small></label>
        <span><input id={id} inputMode="numeric" autoComplete="off" disabled={disabled} value={text ?? String(bet)} onFocus={(e) => e.target.select()} onChange={(e) => type(e.target.value)} onBlur={() => setText(null)} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />€</span>
      </div>
      <div className="bet" role="group" aria-label="Mises rapides">{QUICK.map(([share, name]) => <button key={name} aria-pressed={bet === part(max, share)} disabled={disabled || max < 1} onClick={() => { setText(null); set(part(max, share)); }}>{name}</button>)}</div>
    </div>
  );
}

