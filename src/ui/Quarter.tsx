import { fullSets, HUMAN, ITEMS, jobTired, JOBS, levelInfo, PERKS, rulesOf, SETS, topTier, type Action, type GameState, type Outcome } from '../engine';
import { TIERS, type Session } from './Arcade';
import { Face } from './Face';
import { euros, percent, span } from './format';
import { bestScore } from './storage';
import { Street } from './Street';
import { JobIcon } from './icons';

interface Props { game: GameState; act: (a: Action) => boolean; quiet: (a: Action) => Outcome | null; say: (t: string) => void; frozen: boolean; paused: boolean; play: (s: Session) => void; album: () => void; goMarket: (crypto: string) => void }

export function Quarter({ game, act, quiet, say, frozen, paused, play, album, goMarket }: Props) {
  const me = game.players[HUMAN];
  const R = rulesOf(game);
  const { level, have, need } = levelInfo(game, me);
  const duel = game.duel;
  const flash = game.flash;
  const name = flash && R.cryptos.find((c) => c.id === flash.crypto)!.name;
  return (
    <>
      <Street game={game} quiet={quiet} say={say} paused={paused || frozen} casino={() => play({ kind: 'casino' })} />
      <div className="level"><b>Niveau {level}</b><div className="gauge"><i style={{ width: `${(have / need) * 100}%` }} /></div><span>{Math.floor(have)} sur {need}</span></div>

      {game.offer.length > 0 && (
        <section className="perks">
          <h2>Niveau {level}, choisis un atout</h2>
          {game.offer.map((id) => { const p = PERKS.find((x) => x.id === id)!; return <button key={id} disabled={frozen} onClick={() => act({ type: 'perk', id })}><b>{p.name}</b><small>{p.text}{me.perks[id] ? `, déjà pris ${me.perks[id]} fois` : ''}</small></button>; })}
        </section>
      )}
      {duel && (
        <section className="duel">
          <Face id={duel.bot} size={56} />
          <div><h2>{game.players[duel.bot].name} te défie</h2><p>{JOBS.find((j) => j.id === duel.job)!.name} : {duel.score} ou plus en {TIERS[duel.tier].toLowerCase()}. Mise {euros(duel.bet)}.</p></div>
          <div className="duo"><button onClick={() => act({ type: 'dodgeDuel' })} disabled={frozen}>Refuser</button><button className="primary" disabled={frozen || me.cash < duel.bet} onClick={() => play({ kind: 'duel' })}>{me.cash < duel.bet ? 'Solde trop bas' : 'Accepter'}</button></div>
        </section>
      )}
      <section>
        <button className="casinolink" disabled={frozen} onClick={() => play({ kind: 'casino' })}><b>Casino</b><span>Machine à sous, roulette, blackjack</span></button>
        <h2>Petits boulots</h2>
        <ul className="jobs">
          {JOBS.map((j) => {
            const locked = level < j.level;
            const top = topTier(me, j.id);
            const best = [3, 2, 1, 0].find((t) => bestScore(j.id, t) > 0);
            return <li key={j.id}><button disabled={frozen || locked} onClick={() => play({ kind: 'job', job: j.id })}><JobIcon id={j.id} /><span><b>{j.name}</b><small>{locked ? `Niveau ${j.level}` : best === undefined ? 'Jamais joué' : `${TIERS[best]} ${bestScore(j.id, best)}`}</small></span>{!locked && <em>{TIERS[top]}</em>}</button></li>;
          })}
        </ul>
        <p className="quiet">{jobTired(game) ? 'Paie réduite jusqu’à minuit.' : `Encore ${R.life.fullJobs - game.today.jobs} boulots payés plein tarif aujourd’hui.`}</p>
      </section>
      {flash && <section><button className="flash" onClick={() => goMarket(flash.crypto)}><b>Flash info : {name} devrait {flash.up ? 'grimper' : 'chuter'}</b><small>{span((flash.until - game.t) * R.tickSeconds)} restantes. Vrai deux fois sur trois.</small></button></section>}
      <section>
        <button className="albumlink" onClick={album}><b>Collection</b><span>{Object.keys(me.items).length} sur {ITEMS.length}{fullSets(me) > 0 && `, revenus ${percent(fullSets(me) * R.life.setBonus)}`}</span></button>
        {Object.keys(me.perks).length > 0 && <p className="quiet">Atouts : {PERKS.filter((p) => me.perks[p.id]).map((p) => `${p.name}${me.perks[p.id] > 1 ? ` ×${me.perks[p.id]}` : ''}`).join(', ')}.</p>}
      </section>
    </>
  );
}

export function Album({ game }: { game: GameState }) {
  const me = game.players[HUMAN];
  return (
    <>
      <p className="quiet">Chaque série complète ajoute {rulesOf(game).life.setBonus * 100} % à tes revenus. Les doublons sont revendus.</p>
      {SETS.map((x) => {
        const n = x.items.filter(([id]) => me.items[id]).length;
        return <section key={x.id} className="set"><h3>{x.name} <small>{n === 6 ? 'complète' : `${n} sur 6`}</small></h3>
          <ul>{x.items.map(([id, name]) => <li key={id} className={me.items[id] ? 'on' : ''}>{me.items[id] ? name : '?'}</li>)}</ul></section>;
      })}
    </>
  );
}
