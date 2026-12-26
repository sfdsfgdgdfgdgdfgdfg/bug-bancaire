import { useState } from 'react';
import { rules } from '../config/balance';
import { fortune, HUMAN, isFrozen, ranking, worth, type Action, type GameState, type Player } from '../engine';
import type { Friend } from '../net/rooms';
import { euros, span } from './format';
import { Face } from './Face';
import { FeedList } from './Feed';

export function Ranking({ game, act, frozen, heist, friends }: { /** Amis du salon, classés avec les bots. */ friends?: Friend[]; game: GameState; act: (a: Action) => boolean; frozen: boolean; /** Modes longs : le braquage se joue en trois manches. */ heist?: (target: number) => void }) {
  const R = rules(game).rob;
  const [target, setTarget] = useState<number | null>(null);
  const me = game.players[HUMAN];
  const score = (p: Player) => (game.total === null ? worth(game, p) : p.vault);
  type Row = { bot: Player; friend?: undefined; score: number } | { friend: Friend; bot?: undefined; score: number };
  const rows: Row[] = [...ranking(game).map((p): Row => ({ bot: p, score: score(p) })), ...(friends ?? []).map((f): Row => ({ friend: f, score: f.score }))].sort((a, b) => b.score - a.score);
  const wait = Math.max(0, me.lastRob + R.cooldown - game.t);
  return (
    <>
      <section>
        <h2>Classement</h2>
        <p className="quiet">{game.total === null ? 'Classement selon le patrimoine : argent, placements et business. À droite, l’argent au coffre.' : 'Seul l’argent à l’abri compte à la fin.'}</p>
        <ol className="ranks">
          {rows.map(({ bot: p, friend }, i) => (friend ? (
            <li key={friend.id} className="friend">
              <span className="pos">{i + 1}</span><span className="initial" aria-hidden="true">{friend.name[0].toUpperCase()}</span>
              <span className="who"><b>{friend.name}</b><small>Ami. {game.total === null ? `Patrimoine ${euros(friend.score)}` : friend.status}</small></span>
              {game.total !== null && <b className="safe">{euros(friend.score)}</b>}
            </li>
          ) : (
            <li key={p.id} className={p.id === HUMAN ? 'me' : ''}>
              <span className="pos">{i + 1}</span><Face id={p.id} />
              <span className="who"><b>{p.id === HUMAN ? 'Toi' : p.name}</b><small>{p.id === HUMAN && `${p.name}. `}{isFrozen(game, p) ? 'Compte gelé' : game.total === null ? `Patrimoine ${euros(worth(game, p))}` : `Fortune ${euros(fortune(game, p))}`}</small></span>
              {p.bot && p.vault >= R.minVault && target !== p.id && <button className="rob" disabled={frozen || wait > 0} onClick={() => (heist ? heist(p.id) : setTarget(p.id))}>{wait ? span(wait * rules(game).tickSeconds) : heist ? 'Gros coup' : 'Braquer'}</button>}
              <b className="safe">{euros(p.vault)}</b>
              {target === p.id && (
                <div className="confirm">
                  <p>{Math.round(R.success * 100)} % de chances d’emporter {euros(Math.min(R.lootMax, p.vault * R.lootRatio))}. Raté, tu paies {euros(me.cash * R.fineRatio)}. Dans tous les cas, suspicion +{rules(game).suspicion.rob}.</p>
                  <button className="danger" disabled={frozen || wait > 0 || p.vault < R.minVault} onClick={() => { act({ type: 'rob', target: p.id }); setTarget(null); }}>Braquer</button>
                  <button onClick={() => setTarget(null)}>Annuler</button>
                </div>
              )}
            </li>
          )))}
        </ol>
        {friends?.length === 0 && <p className="quiet">Aucun ami ici pour l’instant. Il doit rejoindre avec ton code.</p>}
      </section>
      <section><h2>Fil d’actualité</h2><FeedList game={game} limit={12} /></section>
    </>
  );
}
