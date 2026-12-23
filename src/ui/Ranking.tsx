import { useState } from 'react';
import { BALANCE } from '../config/balance';
import { fortune, HUMAN, isFrozen, ranking, type Action, type GameState } from '../engine';
import { euros } from './format';
import { FeedList } from './Feed';

const R = BALANCE.rob;

export function Ranking({ game, act, frozen }: { game: GameState; act: (a: Action) => boolean; frozen: boolean }) {
  const [target, setTarget] = useState<number | null>(null);
  const me = game.players[HUMAN];
  const wait = Math.max(0, me.lastRob + R.cooldown - game.t);
  return (
    <>
      <section>
        <h2>Classement</h2>
        <p className="quiet">Seul l’argent à l’abri compte dimanche à 20 h.</p>
        <ol className="ranks">
          {ranking(game).map((p, i) => (
            <li key={p.id} className={p.id === HUMAN ? 'me' : ''}>
              <span className="pos">{i + 1}</span><span className="face">{p.avatar}</span>
              <span className="who"><b>{p.id === HUMAN ? 'Toi' : p.name}</b><small>{p.id === HUMAN && `${p.name}. `}{isFrozen(game, p) ? 'Compte gelé' : `Fortune ${euros(fortune(game, p))}`}</small></span>
              {p.bot && p.vault >= R.minVault && target !== p.id && <button className="rob" disabled={frozen || wait > 0} onClick={() => setTarget(p.id)}>{wait ? `${wait} s` : 'Braquer'}</button>}
              <b className="safe">{euros(p.vault)}</b>
              {target === p.id && (
                <div className="confirm">
                  <p>{Math.round(R.success * 100)} % de chances d’emporter {euros(Math.min(R.lootMax, p.vault * R.lootRatio))}. Raté, tu paies {euros(me.cash * R.fineRatio)}. Dans tous les cas, suspicion +{BALANCE.suspicion.rob}.</p>
                  <button className="danger" disabled={frozen || wait > 0 || p.vault < R.minVault} onClick={() => { act({ type: 'rob', target: p.id }); setTarget(null); }}>Braquer</button>
                  <button onClick={() => setTarget(null)}>Annuler</button>
                </div>
              )}
            </li>
          ))}
        </ol>
      </section>
      <section><h2>Fil d’actualité</h2><FeedList game={game} limit={12} /></section>
    </>
  );
}
