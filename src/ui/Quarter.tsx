import { fullSets, HUMAN, ITEMS, jobTired, JOBS, levelInfo, PERKS, rulesOf, SETS, type Action, type GameState, type Outcome } from '../engine';
import type { Session } from './Arcade';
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
      <Street game={game} quiet={quiet} say={say} paused={paused || frozen} />
      <div className="level"><b>Niveau {level}</b><div className="gauge"><i style={{ width: `${(have / need) * 100}%` }} /></div><span>{Math.floor(have)} sur {need}</span></div>

      {game.offer.length > 0 && (
        <section className="perks">
          <h2>Nouveau niveau, choisis un atout</h2>
          {game.offer.map((id) => { const p = PERKS.find((x) => x.id === id)!; return <button key={id} disabled={frozen} onClick={() => act({ type: 'perk', id })}><b>{p.name}</b><small>{p.text}{me.perks[id] ? `, déjà pris ${me.perks[id]} fois` : ''}</small></button>; })}
        </section>
      )}
      {duel && (
        <section className="duel">
          <span className="big-face" aria-hidden="true">{game.players[duel.bot].avatar}</span>
          <div><h2>{game.players[duel.bot].name} te défie</h2><p>{JOBS.find((j) => j.id === duel.job)!.name} : fais {duel.score} ou plus. Mise {euros(duel.bet)}.</p></div>
          <div className="duo"><button onClick={() => act({ type: 'dodgeDuel' })} disabled={frozen}>Esquiver</button><button className="primary" disabled={frozen || me.cash < duel.bet} onClick={() => play({ kind: 'duel' })}>{me.cash < duel.bet ? 'Solde trop bas' : 'Relever'}</button></div>
        </section>
      )}
      <section>
        <h2>Petits boulots</h2>
        <p className="quiet">Autant de parties que tu veux. {jobTired(game) ? 'Paie réduite jusqu’à minuit, expérience entière.' : `Encore ${R.life.fullJobs - game.today.jobs} payés plein tarif aujourd’hui.`}</p>
        <ul className="jobs">
          {JOBS.map((j) => {
            const locked = level < j.level;
            return <li key={j.id}><button disabled={frozen || locked} onClick={() => play({ kind: 'job', job: j.id })}><JobIcon id={j.id} /><b>{j.name}</b><small>{locked ? `Au niveau ${j.level}` : bestScore(j.id) ? `Record ${bestScore(j.id)}` : 'Nouveau'}</small></button></li>;
          })}
        </ul>
      </section>
      {flash && <section><button className="flash" onClick={() => goMarket(flash.crypto)}><b>Flash info : {name} devrait {flash.up ? 'grimper' : 'chuter'}</b><small>Encore {span((flash.until - game.t) * R.tickSeconds)}. Vrai environ deux fois sur trois. Voir la courbe</small></button></section>}
      <section>
        <button className="albumlink" onClick={album}><span aria-hidden="true">{ITEMS.filter((x) => me.items[x.id]).slice(-4).map((x) => x.emoji).join(' ') || '📦'}</span><span><b>Collection : {Object.keys(me.items).length} objets sur {ITEMS.length}</b><small>{fullSets(me) ? `Revenus ${percent(fullSets(me) * R.life.setBonus)}` : 'Les clients couronnés et les bons boulots en font trouver.'}</small></span></button>
        {Object.keys(me.perks).length > 0 && <p className="quiet">Tes atouts : {PERKS.filter((p) => me.perks[p.id]).map((p) => `${p.name}${me.perks[p.id] > 1 ? ` ×${me.perks[p.id]}` : ''}`).join(', ')}.</p>}
      </section>
    </>
  );
}

export function Album({ game }: { game: GameState }) {
  const me = game.players[HUMAN];
  return (
    <>
      <p className="quiet">Une collection complète augmente tous tes revenus de {rulesOf(game).life.setBonus * 100} %. Un doublon est revendu aussitôt.</p>
      {SETS.map((x) => {
        const n = x.items.filter(([id]) => me.items[id]).length;
        return <section key={x.id} className="set"><h3>{x.name} <small>{n === 6 ? 'complète' : `${n} sur 6`}</small></h3>
          <ul>{x.items.map(([id, emoji, name]) => <li key={id} className={me.items[id] ? 'on' : ''}><span aria-hidden="true">{me.items[id] ? emoji : '?'}</span><small>{me.items[id] ? name : 'À trouver'}</small></li>)}</ul></section>;
      })}
    </>
  );
}
