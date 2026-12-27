import { rules } from '../config/balance';
import { cryptoSpec, eventContent, fullSets, HUMAN, ITEMS, jobTired, JOBS, levelInfo, nextGoal, nextProperty, PERKS, rulesOf, SETS, topTier, type Action, type GameState, type Outcome } from '../engine';
import { firmAdvice } from './advice';
import { TIERS, type Session } from './Arcade';
import { AdOffer } from './Ads';
import { shopTasks } from './Empire';
import { Face } from './Face';
import { Sliced } from './Sliced';
import { euros, percent, span } from './format';
import { JobIcon } from './icons';
import { bestScore } from './storage';
import { Street } from './Street';
import { missionName, missionPrize } from './Todo';

/** Où mène une ligne de la liste « À faire ». */
export interface Go { shop: (id: string) => void; firm: (id: number) => void; friends: () => void; homes: () => void; vault: () => void; market: (crypto: string) => void; event: (key: number | string) => void; jobs: () => void; calm: () => void }
interface Item { key: string; text: string; sub?: string; label: string; run: () => void; off?: boolean; /** Compté dans le nombre rouge de la Rue. */ mark?: boolean }

/** Tout ce qui attend une décision, du plus pressé au moins pressé. */
export function todoList(game: GameState, act: (a: Action) => boolean, go: Go, incoming = 0): Item[] {
  const me = game.players[HUMAN];
  const R = rules(game);
  const time = (t: number) => span(t * R.tickSeconds);
  const items: Item[] = [];
  if (incoming) items.push({ key: 'amis', text: incoming > 1 ? `${incoming} amis te défient` : 'Un ami te défie', label: 'Voir', run: go.friends });
  const c = game.control;
  if (c && me.sites.length && me.cash > 100 && c.nextAt - game.t < 360) items.push({ key: 'controle', text: `Contrôle dans ${time(c.nextAt - game.t)}`, sub: `${euros(me.cash)} hors du coffre`, label: 'Coffre', run: go.vault });
  if (me.suspicion >= 65) items.push({ key: 'suspicion', text: `Suspicion à ${Math.round(me.suspicion)}`, sub: 'À 100, ton compte gèle', label: 'La baisser', run: go.calm });
  const { bill } = game.tax;
  if (bill) items.push({ key: 'impots', text: `Impôts : ${euros(bill.amount)}`, sub: `À payer dans ${time(bill.due - game.t)}`, label: 'Voir', run: go.vault });
  for (const e of game.events) items.push({ key: `e${e.key}`, text: eventContent(e.id)?.title ?? 'Événement', label: 'Décider', mark: true, run: () => go.event(e.key) });
  game.missions.forEach((m, i) => { if (m.done && !m.claimed) items.push({ key: `m${m.id}`, text: 'Mission réussie', sub: missionName(m), label: missionPrize(m), run: () => act({ type: 'claim', mission: i }) }); });
  const tasks = shopTasks(game);
  const name = (id: string) => R.businesses.find((b) => b.id === id)!.name;
  for (const t of tasks) if (t.kind === 'panne') items.push({ key: `p${t.id}`, text: `${name(t.id)} en panne`, label: 'Réparer', run: () => go.shop(t.id) });
  const low = tasks.filter((t) => t.kind === 'stock');
  if (low.length) items.push({ key: 'stock', text: low.length > 1 ? `${low.length} stocks presque vides` : `Stock presque vide : ${name(low[0].id).toLowerCase()}`, label: 'Remplir', run: () => act({ type: 'restock' }) });
  for (const f of me.companies) { const todo = firmAdvice(game, f); if (todo) items.push({ key: `f${f.id}`, text: f.name, sub: todo.text, label: 'Voir', run: () => go.firm(f.id) }); }
  const wrong = tasks.filter((t) => t.kind === 'prix');
  if (wrong.length) items.push({ key: 'prix', text: wrong.length > 1 ? `${wrong.length} prix à revoir` : `Prix à revoir : ${name(wrong[0].id).toLowerCase()}`, label: 'Voir', run: () => go.shop(wrong[0].id) });
  if (game.flash && game.open.includes('marche')) items.push({ key: 'flash', text: `${cryptoSpec(game, game.flash.crypto).name} devrait ${game.flash.up ? 'grimper' : 'chuter'}`, sub: `Vrai deux fois sur trois, encore ${time(game.flash.until - game.t)}`, label: 'Voir', run: () => go.market(game.flash!.crypto) });
  const home = game.open.includes('biens') ? nextProperty(me) : null;
  if (home && me.cash >= home.price) items.push({ key: 'bien', text: `Tu peux acheter : ${home.name.toLowerCase()}`, sub: `${euros(home.price)}, une seule fois`, label: 'Voir', run: go.homes });
  if (!me.sites.length && !me.works.length) items.push({ key: 'debut', text: 'Ouvre ta première boutique', sub: 'Elle rapporte chaque jour et te donne un coffre', label: 'Voir', run: () => go.shop('') });
  return items;
}

interface Props { game: GameState; act: (a: Action) => boolean; quiet: (a: Action) => Outcome | null; say: (t: string) => void; frozen: boolean; paused: boolean; play: (s: Session) => void; go: Go; incoming: number; all: boolean; showAll: () => void }

export function Quarter({ game, act, quiet, say, frozen, paused, play, go, incoming, all, showAll }: Props) {
  const me = game.players[HUMAN];
  const { level } = levelInfo(game, me);
  const duel = game.duel;
  const items = todoList(game, act, go, incoming);
  const goal = nextGoal(game);
  // Ce que compte le nombre rouge n'est jamais caché derrière « Voir les autres ».
  const shown = all ? items : items.slice(0, Math.max(4, items.map((x) => !!x.mark).lastIndexOf(true) + 1));
  return (
    <>
      <Street game={game} quiet={quiet} say={say} paused={paused || frozen} casino={() => play({ kind: 'casino' })} />
      {goal && (
        <section className="goal">
          <small>Prochain objectif</small>
          <h2>{goal.title}</h2>
          <div className="gauge"><i style={{ width: `${Math.min(100, (goal.have / goal.need) * 100)}%` }} /></div>
          <p className="quiet">{goal.money ? `${euros(goal.have)} sur ${euros(goal.need)}` : `${goal.have} sur ${goal.need}`}</p>
        </section>
      )}
      {game.offer.length > 0 && (
        <section className="perks">
          <div className="perkhead"><Sliced size={56} /><h2><i className="dot" aria-hidden="true" />Niveau {level}, choisis un atout</h2></div>
          {game.offer.map((id) => { const p = PERKS.find((x) => x.id === id)!; return <button key={id} disabled={frozen} onClick={() => act({ type: 'perk', id })}><b>{p.name}</b><small>{p.text}{me.perks[id] ? `, déjà pris ${me.perks[id]} fois` : ''}</small></button>; })}
        </section>
      )}
      {duel && (
        <section className="duel">
          <Face id={duel.bot} size={56} />
          <div><h2><i className="dot" aria-hidden="true" />{game.players[duel.bot].name} te défie</h2><p>{JOBS.find((j) => j.id === duel.job)!.name} : {duel.score} ou plus en {TIERS[duel.tier].toLowerCase()}. Mise {euros(duel.bet)}.</p></div>
          <div className="duo"><button onClick={() => act({ type: 'dodgeDuel' })} disabled={frozen}>Refuser</button><button className="primary" disabled={frozen || me.cash < duel.bet} onClick={() => play({ kind: 'duel' })}>{me.cash < duel.bet ? 'Solde trop bas' : 'Accepter'}</button></div>
        </section>
      )}
      <section>
        <h2>À faire maintenant</h2>
        {items.length ? <ul className="now-list">{shown.map((x) => <li key={x.key}><span><b>{x.mark && <i className="dot" aria-hidden="true" />}{x.text}</b>{x.sub && <small>{x.sub}</small>}</span><button disabled={frozen} onClick={x.run}>{x.label}</button></li>)}</ul>
          : <p className="quiet">Tout est en ordre. C’est le moment de jouer un peu.</p>}
        {items.length > shown.length && <button className="link" onClick={showAll}>Voir les {items.length - shown.length} autres</button>}
      </section>
      <section>
        <h2>Jouer</h2>
        <div className="duo"><button className="primary" disabled={frozen} onClick={go.jobs}>Petits boulots<small>{JOBS.filter((j) => j.level <= level).length} ouverts sur {JOBS.length}</small></button><button className="primary" disabled={frozen} onClick={() => play({ kind: 'casino' })}>Casino<small>7 jeux</small></button></div>
        <AdOffer place="revenus" />
      </section>
    </>
  );
}

const KINDS = [['adresse', 'Adresse'], ['reflexe', 'Réflexes'], ['tete', 'Mémoire et logique']] as const;

export function Jobs({ game, frozen, play }: { game: GameState; frozen: boolean; play: (s: Session) => void }) {
  const me = game.players[HUMAN];
  const { level } = levelInfo(game, me);
  return (
    <>
      <p className="quiet">{jobTired(game) ? 'Paie réduite jusqu’à minuit.' : `Encore ${rulesOf(game).life.fullJobs - game.today.jobs} payés plein tarif aujourd’hui.`} Chaque réussite avance tes chantiers.</p>
      <AdOffer place="boulots" />
      {KINDS.map(([kind, title]) => (
        <section key={kind} className="metier">
          <h3>{title}</h3>
          <ul className="jobs">
            {JOBS.filter((j) => j.kind === kind).map((j) => {
              const locked = level < j.level;
              const best = [3, 2, 1, 0].find((t) => bestScore(j.id, t) > 0);
              const top = topTier(me, j.id);
              return <li key={j.id}><button disabled={frozen || locked} onClick={() => play({ kind: 'job', job: j.id })}><JobIcon id={j.id} /><span><b>{j.name}</b><small>{locked ? `Niveau ${j.level}` : best === undefined ? 'Jamais joué' : `Record ${bestScore(j.id, best)} en ${TIERS[best].toLowerCase()}`}</small></span>{!locked && <em>{TIERS[top]}<i className="crans" aria-hidden="true">{TIERS.map((t, n) => <i key={t} className={n <= top ? 'on' : ''} />)}</i></em>}</button></li>;
            })}
          </ul>
        </section>))}
    </>
  );
}

export function Level({ game }: { game: GameState }) {
  const me = game.players[HUMAN];
  const { level, have, need } = levelInfo(game, me);
  const perks = PERKS.filter((p) => me.perks[p.id]);
  return (
    <section>
      <h2>Niveau {level}</h2>
      <div className="gauge"><i style={{ width: `${(have / need) * 100}%` }} /></div>
      <p className="quiet">{Math.floor(have)} points sur {need}{perks.length > 0 && `. Atouts : ${perks.map((p) => `${p.name}${me.perks[p.id] > 1 ? ` ×${me.perks[p.id]}` : ''}`).join(', ')}`}</p>
    </section>
  );
}

export const collection = (game: GameState) => { const me = game.players[HUMAN]; return `${Object.keys(me.items).length} sur ${ITEMS.length}${fullSets(me) > 0 ? `, revenus ${percent(fullSets(me) * rulesOf(game).life.setBonus)}` : ''}`; };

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
