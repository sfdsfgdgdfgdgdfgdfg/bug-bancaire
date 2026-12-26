import { rules } from '../config/balance';
import { activeBug, businessSpec, clock, cryptoSpec, HUMAN, ranking } from '../engine';
import { euros, percent, span } from './format';
import type { ReactNode } from 'react';
import type { Absence } from './useGame';

/** Ce qui a changé pendant que l'appli était fermée. */
export function AbsenceSummary({ before, after, offer }: Absence & { offer: ReactNode }) {
  const was = before.players[HUMAN]; const now = after.players[HUMAN];
  const place = (g: typeof after) => ranking(g).findIndex((p) => p.id === HUMAN) + 1;
  const done = was.works.filter((w) => w.endsAt <= after.t);
  const waiting = after.events.length;
  const moves = after.cryptos.map((c, i) => ({ id: c.id, d: c.price / before.cryptos[i].price - 1 })).sort((a, b) => Math.abs(b.d) - Math.abs(a.d));
  const news = after.feed.filter((f) => f.t > before.t && f.who === null).slice(-4).reverse();
  const from = place(before); const to = place(after);
  const nth = (n: number) => (n === 1 ? '1re' : `${n}e`);
  return (
    <>
      <p className="big">{euros(now.stats.income - was.stats.income)}<small> gagnés par tes affaires en {span((after.t - before.t) * rules(after).tickSeconds)}</small></p>
      {offer}
      <ul className="recap">
        {done.map((w, i) => <li key={i}><b>{businessSpec(after, w.id).name}</b> {w.site === null ? 'a ouvert' : 'est amélioré'}</li>)}
        {waiting > 0 && <li><b>{waiting > 1 ? `${waiting} événements` : 'Un événement'}</b> {waiting > 1 ? 'attendent' : 'attend'} ta réponse</li>}
        {activeBug(after) && <li><b>Un bug</b> est en cours</li>}
        <li>{to === from ? <>Tu gardes la <b>{nth(to)}</b> place</> : <>Tu passes de la {nth(from)} à la <b>{nth(to)}</b> place</>}</li>
        <li><b>{cryptoSpec(after, moves[0].id).name}</b> {percent(moves[0].d)}</li>
      </ul>
      {news.length > 0 && <ul className="recap news">{news.map((f) => <li key={f.id}><small>{clock(after, f.t).dayName} {clock(after, f.t).label}</small>{f.text}</li>)}</ul>}
    </>
  );
}
