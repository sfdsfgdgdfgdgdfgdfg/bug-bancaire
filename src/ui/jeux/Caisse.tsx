import { useRef, useState } from 'react';
import { Bar, cap, useCountdown, type GameProps } from './outils';
import { CAISSE, MONEY, newClient } from './regles';

const money = (c: number) => `${(c / 100).toLocaleString('fr-FR', { minimumFractionDigits: c % 100 ? 2 : 0 })} €`;

/** Rendre la monnaie juste, avec les pièces et les billets de la caisse. */
export function Caisse({ tier, onEnd }: GameProps) {
  const L = CAISSE[tier];
  const [client, setClient] = useState(() => newClient(tier));
  const [given, setGiven] = useState<number[]>([]);
  const [last, setLast] = useState<{ ok: boolean; text: string } | null>(null);
  const served = useRef(0);
  const { left, add } = useCountdown(45, () => onEnd(cap((served.current / L.goal) * 100)));
  const sum = given.reduce((a, b) => a + b, 0);
  const put = (n: number) => {
    if (left <= 0) return;
    const now = sum + n;
    if (now < client.due) { setGiven([...given, n]); return; }
    setGiven([]);
    if (now > client.due) { add(-2); setLast({ ok: false, text: 'Trop rendu, recommence.' }); return; }
    served.current++;
    setLast({ ok: true, text: 'Le compte est bon.' });
    setClient(newClient(tier));
  };
  return (
    <>
      <Bar left={left} total={45} score={`${served.current} servi${served.current > 1 ? 's' : ''}`} />
      <div className="ticket" data-due={client.due}>
        {client.prices.map((p, i) => <p key={i}><span>Article</span><b>{money(p)}</b></p>)}
        <p><span>Le client donne</span><b>{money(client.gives)}</b></p>
        {L.shown && <p><span>À rendre</span><b>{money(client.due)}</b></p>}
      </div>
      <p className="rendu"><small>Tu rends</small><b>{money(sum)}</b></p>
      <p className={`verdict ${last ? (last.ok ? 'up' : 'down') : ''}`} aria-live="polite">{last?.text ?? 'Touche les pièces et les billets.'}</p>
      <div className="tiroir">{MONEY.filter((n) => n >= L.step).map((n) => <button key={n} className={n >= 500 ? 'papier' : n >= 100 ? 'grosse' : 'petite'} onClick={() => put(n)}>{n >= 100 ? `${n / 100} €` : `${n} c`}</button>)}</div>
      <button disabled={!given.length} onClick={() => setGiven([])}>Tout reprendre</button>
    </>
  );
}
