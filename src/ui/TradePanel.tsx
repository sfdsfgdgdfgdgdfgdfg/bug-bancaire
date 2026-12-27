import { useId, useState } from 'react';
import { euros, signed } from './format';

interface Props {
  cash: number;
  value: number;
  cost: number;
  disabled: boolean;
  /** Vente seulement : plus rien à acheter. */
  sellOnly?: boolean;
  /** Placement encore possible, quand il y a un plafond. */
  max?: number;
  capNote?: (max: string) => string;
  onBuy: (euros: number) => void;
  onSell: (fraction: number) => void;
  sellNote?: (fraction: number) => string | null;
}

const PARTS = [[0.25, '25 %'], [0.5, '50 %'], [1, 'Tout']] as const;

export function TradePanel({ cash, value, cost, disabled, sellOnly, max = Infinity, capNote, onBuy, onSell, sellNote }: Props) {
  const [text, setText] = useState('');
  const id = useId();
  const amount = Number(text.replace(',', '.'));
  const valid = amount > 0 && amount <= cash;
  const owns = value > 0.005;
  return (
    <div className="trade">
      {!sellOnly && <div className="row">
        <h3>Acheter</h3>
        {PARTS.map(([f, l]) => <button key={l} className="buy" disabled={disabled || cash < 1} onClick={() => onBuy(cash * f)} aria-label={`Acheter avec ${l} du solde`}>{l}</button>)}
      </div>}
      <div className="row">
        <h3>Vendre</h3>
        {PARTS.map(([f, l]) => {
          const note = owns ? sellNote?.(f) : null;
          return <button key={l} className={note ? 'sell risky' : 'sell'} disabled={disabled || !owns} onClick={() => onSell(f)} aria-label={`Vendre ${l}${note ? `, ${note}` : ''}`}>{l}{note && <small>{note}</small>}</button>;
        })}
      </div>
      {!sellOnly && <form className="exact" onSubmit={(e) => { e.preventDefault(); if (valid && !disabled) { onBuy(amount); setText(''); } }}>
        <label htmlFor={id}>Montant précis</label>
        <span><input id={id} inputMode="decimal" autoComplete="off" placeholder="0" value={text} onChange={(e) => setText(e.target.value.replace(/[^\d.,]/g, '').slice(0, 9))} />€</span>
        <button disabled={disabled || !valid}>Acheter</button>
      </form>}
      {!sellOnly && max < cash && <p className="quiet">{capNote ? capNote(euros(max)) : `Plafond par crypto : encore ${euros(max)}. Il monte avec tes revenus.`}</p>}
      <p className="held">{owns ? <>Tu en as pour <b>{euros(value)}</b>, soit <b className={value >= cost ? 'up' : 'down'}>{signed(value - cost)}</b> depuis l’achat.</> : 'Tu n’en possèdes pas encore.'}</p>
    </div>
  );
}
