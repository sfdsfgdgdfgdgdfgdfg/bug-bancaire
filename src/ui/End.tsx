import { clock, endTitle, HUMAN, ranking, type GameState, type Move } from '../engine';
import { euros, signed } from './format';

const when = (m: Move) => { const c = clock(m.t); return `${c.dayName}, ${c.label}`; };

export function End({ game, onReplay, onHome }: { game: GameState; onReplay: (seed?: string) => void; onHome: () => void }) {
  const me = game.players[HUMAN];
  const order = ranking(game);
  const rank = order.findIndex((p) => p.id === HUMAN) + 1;
  const top = Math.max(1, order[0].vault);
  return (
    <div className="end">
      <header>
        <p>Dimanche, 20 h. Le bug est corrigé.</p>
        <h1>{euros(me.vault)}</h1>
        <p>à l’abri, {rank === 1 ? '1re' : `${rank}e`} place sur 8</p>
        <h2>« {endTitle(game, me)} »</h2>
      </header>
      <dl>
        <div><dt>Meilleur coup</dt>{me.best ? <dd><b className="up">{signed(me.best.gain)}</b>{me.best.label}<small>{when(me.best)}</small></dd> : <dd>Aucun. Ça arrive aux meilleurs.</dd>}</div>
        <div><dt>Pire coup</dt>{me.worst ? <dd><b className="down">{signed(me.worst.gain)}</b>{me.worst.label}<small>{when(me.worst)}</small></dd> : <dd>Aucun. Suspect, mais bravo.</dd>}</div>
      </dl>
      <ol>
        {order.map((p, i) => <li key={p.id} className={p.id === HUMAN ? 'me' : ''}><span>{i + 1}</span><span>{p.avatar} {p.id === HUMAN ? 'Toi' : p.name}</span><b>{euros(p.vault)}</b><i style={{ width: `${(p.vault / top) * 100}%` }} /></li>)}
      </ol>
      <button className="primary" onClick={() => onReplay()}>Rejouer</button>
      <button onClick={() => onReplay(game.seed)}>Rejouer la même semaine ({game.seed})</button>
      <button className="link" onClick={onHome}>Accueil</button>
    </div>
  );
}
