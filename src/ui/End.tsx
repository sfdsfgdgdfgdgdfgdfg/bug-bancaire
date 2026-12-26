import type { ReactNode } from 'react';
import { clock, endTitle, HUMAN, ranking, worth, type GameState, type Move, type Player } from '../engine';
import { Face } from './Face';
import { euros, signed } from './format';

const when = (game: GameState, m: Move) => { const c = clock(game, m.t); return `${c.dayName}, ${c.label}`; };

export function End({ game, friends, onReplay, onHome }: { game: GameState; /** Classement entre amis, s'il y a lieu. */ friends?: ReactNode; onReplay: (seed?: string) => void; onHome: () => void }) {
  const me = game.players[HUMAN];
  const order = ranking(game);
  const rank = order.findIndex((p) => p.id === HUMAN) + 1;
  // Une partie infinie arrêtée se juge sur le patrimoine, les autres sur le coffre.
  const score = (p: Player) => (game.total === null ? worth(game, p) : p.vault);
  const top = Math.max(1, score(order[0]));
  return (
    <div className="end">
      <header>
        <p>{game.bank.percent >= 100 ? `Jour ${clock(game, game.t).day + 1}. La banque est à toi.` : game.total === null ? `Jour ${clock(game, game.t).day + 1}, ${game.bank.percent} % de la banque. Partie arrêtée.` : `${clock(game, game.t).dayName}, 20 h. Le bug est corrigé.`}</p>
        <h1>{euros(score(me))}</h1>
        <p>{game.total === null ? 'de patrimoine' : 'à l’abri'}, {rank === 1 ? '1re' : `${rank}e`} place sur 8</p>
        <h2>{endTitle(game, me)}</h2>
      </header>
      {friends && <section><h2>Entre amis</h2>{friends}</section>}
      <dl>
        <div><dt>Meilleur coup</dt>{me.best ? <dd><b className="up">{signed(me.best.gain)}</b>{me.best.label}<small>{when(game, me.best)}</small></dd> : <dd>Aucun</dd>}</div>
        <div><dt>Pire coup</dt>{me.worst ? <dd><b className="down">{signed(me.worst.gain)}</b>{me.worst.label}<small>{when(game, me.worst)}</small></dd> : <dd>Aucun</dd>}</div>
      </dl>
      <ol>
        {order.map((p, i) => <li key={p.id} className={p.id === HUMAN ? 'me' : ''}><span>{i + 1}</span><span><Face id={p.id} /> {p.id === HUMAN ? 'Toi' : p.name}</span><b>{euros(score(p))}</b><i style={{ width: `${(score(p) / top) * 100}%` }} /></li>)}
      </ol>
      {!friends && <><button className="primary" onClick={() => onReplay()}>Rejouer</button><button onClick={() => onReplay(game.seed)}>Rejouer dans la même ville</button></>}
      <button className="link" onClick={onHome}>Accueil</button>
    </div>
  );
}
