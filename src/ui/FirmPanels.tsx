import { useState, type ReactNode } from 'react';
import type { SectorId } from '../config/balance';
import {
  audience, CHECKS, costOf, crews, crewsFree, crowding, data, DEV_MINUTES, drugWorth, energyPrice, fleet, FULL_MINUTES, GENRES, HOME_UNITS, homeSlots, homeValue, hotGenre, HUMAN, launchOdds, LINE_COST, lineSlots,
  PHASE, poll, RISKS, rival, ROUTES, rulesOf, SHOWS, SIZES, skyOf, SLOTS, slotLeft, STYLES, styleHeat, WEATHER,
  type Company, type Energie, type GameState, type Immo, type Jeux, type Livraison, type Media, type Menage, type Pharma, type Spatial, type Transport, type Vetements,
} from '../engine';
import type { Session } from './Arcade';
import { euros, span } from './format';

export interface PanelProps { game: GameState; c: Company; /** Lignes à marquer d'un point rouge. */ marks: number[]; frozen: boolean; go: (act: string, a?: number, b?: number) => boolean; play: (s: Session) => void }

/** Ce que l'on fait dans chaque secteur, en une phrase. */
export const PITCH: Record<SectorId, string> = {
  menage: 'Répartis tes équipes entre les clients, leurs besoins changent.',
  livraison: 'Envoie tes camions, sur des trajets sûrs ou risqués.',
  immo: 'Achète bas, rénove, loue, puis revends haut.',
  jeux: 'Crée un jeu, corrige ses bugs, choisis quand le sortir.',
  mode: 'Devine la prochaine mode et lance la bonne collection.',
  transport: 'Ouvre des lignes et trouve le bon prix du billet.',
  energie: 'Stocke l’électricité et vends quand le prix grimpe.',
  pharma: 'Finance des recherches qui peuvent échouer ou rapporter gros.',
  spatial: 'Prépare tes fusées : vite et risqué, ou lentement et sûr.',
  media: 'Compose ta grille pour battre la chaîne d’en face.',
};

/** Petite courbe pour un prix ou une tendance. */
function Curve({ values, min, max, label }: { values: number[]; min: number; max: number; label: string }) {
  const at = (v: number, i: number) => `${((i / (values.length - 1)) * 300).toFixed(1)} ${(62 - ((v - min) / (max - min)) * 56).toFixed(1)}`;
  return <svg className="curve" viewBox="0 0 306 68" role="img" aria-label={label}><path d={`M${values.map(at).join('L')}`} /><circle cx={300} cy={at(values[values.length - 1], 0).split(' ')[1]} r="5" /></svg>;
}
const Bar = ({ from, until, t }: { from: number; until: number; t: number }) => <div className="gauge"><i style={{ width: `${Math.min(100, Math.max(0, ((t - from) / (until - from)) * 100))}%` }} /></div>;
const Dot = () => <i className="dot" aria-hidden="true" />;
const Row = ({ title, sub, tone = '', mark, children }: { mark?: boolean; title: ReactNode; sub?: ReactNode; tone?: string; children?: ReactNode }) => <li><span><b>{mark && <Dot />}{title}</b>{sub && <small className={tone}>{sub}</small>}</span>{children}</li>;
const past = (f: (t: number) => number, t: number, ticks: number) => Array.from({ length: 41 }, (_, i) => f(t - ticks + (i * ticks) / 40));
const useTime = (game: GameState) => (ticks: number) => span(Math.max(0, ticks) * rulesOf(game).tickSeconds);

function MenagePanel({ marks, c, frozen, go }: PanelProps) {
  const { clients } = data<Menage>(c);
  const free = crewsFree(c);
  return <>
    <h2>{free > 0 ? `${free} équipe${free > 1 ? 's' : ''} libre${free > 1 ? 's' : ''}` : 'Toutes tes équipes travaillent'}</h2>
    <p className="quiet">{crews(c)} équipes en tout. Un client mal servi s’énerve, puis s’en va.</p>
    <ul className="ops">{clients.map((x, i) => (
      <Row key={i} mark={marks.includes(i)} title={x.name} sub={x.mood < 35 ? 'Prêt à partir' : x.crew < x.need ? `Il en faut ${x.need}` : x.crew > x.need ? `${x.need} suffi${x.need > 1 ? 'sent' : 't'}` : 'Satisfait'} tone={x.mood < 35 || x.crew < x.need ? 'down' : ''}>
        <div className="stepper"><button aria-label={`Retirer une équipe, ${x.name}`} disabled={frozen || x.crew < 1} onClick={() => go('crew', i, -1)}>−</button><b>{x.crew} / {x.need}</b><button aria-label={`Ajouter une équipe, ${x.name}`} disabled={frozen || free < 1} onClick={() => go('crew', i, 1)}>+</button></div>
      </Row>))}</ul>
  </>;
}

function LivraisonPanel({ marks, game, c, frozen, go }: PanelProps) {
  const time = useTime(game);
  const { trucks } = data<Livraison>(c);
  const free = trucks.filter((x) => x.route < 0).length;
  return <>
    <h2>{free > 0 ? `${free} camion${free > 1 ? 's' : ''} prêt${free > 1 ? 's' : ''} à partir` : 'Tous tes camions roulent'}</h2>
    <ul className="works">{trucks.map((x, i) => <li key={i}><p><b>{marks.includes(i) && <Dot />}Camion {i + 1}</b><span className={x.broken ? 'down' : ''}>{x.route < 0 ? 'À l’arrêt' : x.broken ? `En panne, ${time(x.until - game.t)}` : `${ROUTES[x.route].name}, ${time(x.until - game.t)}`}</span></p>{x.route >= 0 && <Bar from={x.from} until={x.until} t={game.t} />}</li>)}</ul>
    <div className="picks">{ROUTES.map((r, i) => <button key={r.name} disabled={frozen || !free} onClick={() => go('send', i)}><span><b>{r.name}</b><small>{r.minutes} min, panne {Math.round(r.risk * 100)} %</small></span><em>{euros(costOf(game, c, (r.minutes * 6 * r.gain) / trucks.length))}</em></button>)}</div>
    {fleet(c) < 5 && <p className="quiet">Un camion de plus tous les 6 niveaux.</p>}
  </>;
}

function ImmoPanel({ marks, game, c, frozen, go }: PanelProps) {
  const time = useTime(game);
  const d = data<Immo>(c);
  const level = (t: number) => homeValue(game, c, { size: 1 }, t) / HOME_UNITS;
  const now = level(game.t);
  const full = d.homes.length >= homeSlots(c);
  return <>
    <h2>Le marché est {now > 1.12 ? 'haut' : now < 0.88 ? 'bas' : 'moyen'}</h2>
    <Curve values={past(level, game.t, 1440)} min={0.65} max={1.35} label="Prix de l’immobilier sur 4 heures" />
    <h3>Tes biens, {d.homes.length} sur {homeSlots(c)}</h3>
    {!d.homes.length && <p className="quiet">Aucun bien pour l’instant.</p>}
    <ul className="ops tall">{d.homes.map((h, i) => { const worth = homeValue(game, c, h); const gain = Math.round((worth / h.paid - 1) * 100); return (
      <Row key={i} mark={marks.includes(i)} title={h.name} tone={gain >= 0 ? 'up' : 'down'} sub={h.worksUntil ? `Travaux, encore ${time(h.worksUntil - game.t)}` : `Vaut ${euros(costOf(game, c, worth))}, ${gain >= 0 ? '+' : '−'}${Math.abs(gain)} %`}>
        {!h.worksUntil && <div className="acts"><button disabled={frozen} aria-pressed={h.rented} onClick={() => go('rent', i)}>{h.rented ? 'Loué' : 'Louer'}</button>{!h.fresh && <button disabled={frozen} onClick={() => go('works', i)}>Rénover {euros(costOf(game, c, HOME_UNITS * h.size * 0.12))}</button>}<button disabled={frozen || h.rented} onClick={() => go('sell', i)}>Vendre</button></div>}
      </Row>); })}</ul>
    <h3>À vendre</h3>
    <div className="picks">{d.offers.map((o, i) => <button key={i} disabled={frozen || full} onClick={() => go('buy', i)}><span><b>{o.name}</b><small className={o.rate < 0.95 ? 'up' : ''}>{o.rate < 0.92 ? 'Bonne affaire' : o.rate > 1.02 ? 'Un peu cher' : 'Prix correct'}</small></span><em>{euros(costOf(game, c, homeValue(game, c, o) * o.rate))}</em></button>)}</div>
    <p className="quiet">Nouvelles offres dans {time(d.offersAt - game.t)}. Un bien loué doit être libéré avant la vente.</p>
  </>;
}

function JeuxPanel({ game, c, frozen, go, play }: PanelProps) {
  const time = useTime(game);
  const d = data<Jeux>(c);
  const g = d.game;
  const hot = hotGenre(game);
  return <>
    {g ? <>
      <h2>{g.name}</h2>
      <div className="gauge"><i style={{ width: `${g.done}%` }} /></div>
      <p className="quiet">{g.done >= 100 ? 'Développement terminé.' : `Développement ${Math.floor(g.done)} %, fini dans ${time(((100 - g.done) / 100) * DEV_MINUTES * 6)}`}</p>
      <dl className="trio"><div><dt>Genre</dt><dd>{GENRES[g.genre]}</dd></div><div><dt>Attente</dt><dd>{g.hype}</dd></div><div><dt>Bugs</dt><dd className={g.bugs > 2 ? 'down' : ''}>{g.bugs}</dd></div></dl>
      <button className="primary wide" disabled={frozen || !g.bugs} onClick={() => play({ kind: 'task', job: 'chasse', title: `Corriger ${g.name}`, send: (score) => ({ type: 'firm', company: c.id, act: 'fix', a: score }) })}>{g.bugs ? 'Corriger les bugs' : 'Aucun bug à corriger'}</button>
      <div className="duo"><button disabled={frozen || g.hype >= 100} onClick={() => go('trailer')}>Bande-annonce<small>{euros(costOf(game, c, 22))}, attente +22</small></button><button disabled={frozen || g.done < 50} onClick={() => go('release')}>Sortir le jeu<small>{g.done < 50 ? 'À partir de 50 %' : g.done < 100 ? 'Avant la fin, note plus basse' : 'Il est prêt'}</small></button></div>
    </> : <>
      <h2>Quel jeu créer ?</h2>
      <p className="quiet">Les joueurs veulent : <b>{GENRES[hot].toLowerCase()}</b>, encore {time(slotLeft(game, 90))}.</p>
      <div className="grid2">{GENRES.map((n, i) => <button key={n} className={i === hot ? 'primary' : ''} disabled={frozen} onClick={() => go('start', i)}>{n}</button>)}</div>
    </>}
    {d.shelf.length > 0 && <><h3>Déjà sortis</h3><ul className="ops">{d.shelf.map((x, i) => <Row key={i} title={x.name} sub={`Noté ${x.score} sur 100${x.left > 0 ? `, en vente encore ${time(x.left)}` : ''}`}><em>{euros(x.earned)}</em></Row>)}</ul></>}
  </>;
}

function ModePanel({ game, c, frozen, go }: PanelProps) {
  const time = useTime(game);
  const d = data<Vetements>(c);
  const [style, setStyle] = useState(0);
  const word = (v: number) => (v > 0.7 ? 'Très demandé' : v > 0.45 ? 'Demandé' : v > 0.25 ? 'Peu demandé' : 'Démodé');
  return <>
    <h2>{d.run ? `Couture : ${STYLES[d.run.style].toLowerCase()}` : 'Choisis un style'}</h2>
    {d.run && <><Bar from={d.run.readyAt - 90} until={d.run.readyAt} t={game.t} /><p className="quiet">En vente dans {time(d.run.readyAt - game.t)}, pendant 30 min.</p></>}
    <div className="styles" role="group" aria-label="Style">{STYLES.map((n, i) => { const f = (t: number) => styleHeat(game, i, t); const v = f(game.t); const up = v > f(game.t - 30); return (
      <button key={n} aria-pressed={style === i} onClick={() => setStyle(i)}><b>{n}</b><Curve values={past(f, game.t, 360)} min={0} max={1} label={`${n}, dernière heure`} /><small>{word(v)}, {up ? 'monte' : 'baisse'}</small></button>); })}</div>
    <div className="trio">{SIZES.map((x, i) => <button key={x.name} disabled={frozen || !!d.run} className={i === 1 ? 'primary' : ''} onClick={() => go('launch', style, i)}>{x.name}<small>{euros(costOf(game, c, x.cost * 270))}</small></button>)}</div>
    <p className="quiet">La couture prend 15 min : vise un style qui monte.</p>
    {d.sales.length > 0 && <><h3>En vente</h3><ul className="ops">{d.sales.map((x, i) => <Row key={i} title={STYLES[x.style]} sub={`${word(styleHeat(game, x.style))}, encore ${time(x.left)}`} />)}</ul></>}
  </>;
}

const TICKETS = ['1 €', '2 €', '3 €', '4 €', '5 €'];
function TransportPanel({ marks, game, c, frozen, go }: PanelProps) {
  const { lines } = data<Transport>(c);
  return <>
    <h2>Tes lignes, {lines.length} sur {lineSlots(c)}</h2>
    <p className="quiet">Vise un remplissage proche de 90 %. Au-dessus, tu pourrais vendre plus cher.</p>
    <ul className="ops">{lines.map((l, i) => { const f = crowding(game, c, i); return (
      <Row key={l.name} mark={marks.includes(i)} title={l.name} tone={f >= 80 && f < 94 ? 'up' : 'down'} sub={`Rempli à ${f} %${f >= 94 ? ', trop donné' : f < 80 ? ', trop cher' : ''}`}>
        <div className="stepper"><button aria-label={`Baisser le prix, ${l.name}`} disabled={frozen || l.price < 1} onClick={() => go('price', i, -1)}>−</button><b>{TICKETS[l.price]}</b><button aria-label={`Monter le prix, ${l.name}`} disabled={frozen || l.price > 3} onClick={() => go('price', i, 1)}>+</button></div>
      </Row>); })}</ul>
    {lines.length < lineSlots(c) ? <button className="primary wide" disabled={frozen || game.players[HUMAN].cash < costOf(game, c, LINE_COST)} onClick={() => go('open')}>Ouvrir une ligne pour {euros(costOf(game, c, LINE_COST))}</button> : lines.length < 5 && <p className="quiet">Une ligne de plus tous les 5 niveaux.</p>}
  </>;
}

function EnergiePanel({ game, c, frozen, go }: PanelProps) {
  const d = data<Energie>(c);
  const now = energyPrice(game, c);
  const up = now > energyPrice(game, c, game.t - 3);
  return <>
    <h2>Prix {now > 1.25 ? 'très haut' : now > 1 ? 'haut' : now > 0.7 ? 'moyen' : 'bas'}, il {up ? 'monte' : 'baisse'}</h2>
    <Curve values={past((t) => energyPrice(game, c, t), game.t, 240)} min={0.3} max={1.65} label="Prix de l’électricité sur 40 minutes" />
    <div className="battery"><div className="gauge"><i style={{ width: `${d.charge}%` }} /></div><b>{Math.round(d.charge)} %</b></div>
    <button className={`wide ${d.selling ? '' : 'primary'}`} disabled={frozen || (!d.selling && d.charge < 5)} onClick={() => go('toggle')}>{d.selling ? 'Arrêter de vendre' : 'Vendre maintenant'}</button>
    <p className="quiet">{d.selling ? 'Les batteries se vident en 5 min environ.' : d.charge >= 100 ? 'Batteries pleines : le surplus part à bas prix.' : `Elles se remplissent en ${FULL_MINUTES} min.`}</p>
  </>;
}

function PharmaPanel({ marks, game, c, frozen, go }: PanelProps) {
  const time = useTime(game);
  const { labs } = data<Pharma>(c);
  const fee = euros(costOf(game, c, (PHASE * 6 * 0.28) / labs.length));
  return <>
    <h2>Tes laboratoires</h2>
    <p className="quiet">Trois phases de {PHASE} min. Chaque phase coûte {fee}, et peut tout arrêter.</p>
    {labs.map((x, i) => (
      <div key={i} className="lab">
        {x ? <>
          <h3>{marks.includes(i) && <Dot />}{x.name}<small>{RISKS[x.risk].name}, phase {Math.min(3, x.phase + 1)} sur 3</small></h3>
          {x.until ? <><Bar from={x.until - PHASE * 6} until={x.until} t={game.t} /><p className="quiet">Résultat dans {time(x.until - game.t)}. {Math.round(RISKS[x.risk].odds * 100)} % de chances de réussir la phase.</p></>
            : <div className="duo"><button disabled={frozen} onClick={() => go('license', i)}>Vendre la licence<small>{euros(costOf(game, c, drugWorth(x, labs.length)))} tout de suite</small></button><button className="primary" disabled={frozen} onClick={() => go('next', i)}>Phase {x.phase + 1}<small>{fee}, jusqu’à {euros(costOf(game, c, drugWorth({ ...x, phase: 3 }, labs.length)))}</small></button></div>}
        </> : <>
          <h3>{marks.includes(i) && <Dot />}Laboratoire libre</h3>
          <div className="trio">{RISKS.map((r, k) => <button key={r.name} disabled={frozen} onClick={() => go('fund', i, k)}>{r.name}<small>{Math.round(r.odds ** 3 * 100)} % au bout</small><small>{euros(costOf(game, c, drugWorth({ risk: k, phase: 3 }, labs.length)))}</small></button>)}</div>
        </>}
      </div>
    ))}
  </>;
}

function SpatialPanel({ marks, game, c, frozen, go }: PanelProps) {
  const time = useTime(game);
  const d = data<Spatial>(c);
  const building = game.t < d.builtAt;
  const odds = Math.round(launchOdds(game, c) * 100);
  const sky = skyOf(game, c);
  if (building) return <><h2>Montage de la prochaine fusée</h2><Bar from={d.builtAt - 96} until={d.builtAt} t={game.t} /><p className="quiet">Prête dans {time(d.builtAt - game.t)}. {d.flights} lancements réussis, {d.lost} explosions.</p></>;
  return <>
    <h2>{odds} % de chances de réussir</h2>
    <p className={sky === 2 ? 'down' : sky === 0 ? 'up' : ''}>{WEATHER[sky].name}, encore {time(slotLeft(game, 9))}</p>
    <div className="grid2">{CHECKS.map((n, i) => { const ok = d.checks.includes(i); const on = d.busy?.i === i; return <button key={n} className={ok ? 'done' : ''} disabled={frozen || ok || !!d.busy} onClick={() => go('check', i)}>{marks.includes(i) && <Dot />}{n}<small>{ok ? 'Vérifié' : on ? `Encore ${time(d.busy!.until - game.t)}` : '6 min, +13 %'}</small></button>; })}</div>
    <div className="plans" role="group" aria-label="Satellite"><button aria-pressed={!d.heavy} disabled={frozen} onClick={() => d.heavy && go('payload')}>Petit satellite</button><button aria-pressed={d.heavy} disabled={frozen} onClick={() => !d.heavy && go('payload')}>Gros, −12 %</button></div>
    <button className="primary wide" disabled={frozen} onClick={() => go('launch')}>Lancer, {euros(costOf(game, c, 192 * (d.heavy ? 2.75 : 1.9)))} si ça marche</button>
    <p className="quiet">{d.flights} lancements réussis, {d.lost} explosions. Après une explosion, la suivante est deux fois plus longue à monter.</p>
  </>;
}

function MediaPanel({ marks, game, c, frozen, go }: PanelProps) {
  const { grid } = data<Media>(c);
  return <>
    <h2>Ta grille</h2>
    <p className="quiet">Un programme lasse après une demi-heure. Tu en changes toutes les 3 min au plus.</p>
    {grid.map((g, i) => { const mine = audience(game, c, i, g.show, g.since); const foe = rival(game, c, i); const top = poll(game, c, i); return (
      <div key={i} className="lab"><h3>{marks.includes(i) && <Dot />}{SLOTS[i]}<small className={mine > foe.score ? 'up' : 'down'}>Toi {mine} %, en face {foe.score} % avec {SHOWS[foe.show].toLowerCase()}</small></h3>
        <div className="plans" role="group" aria-label={`Programme, ${SLOTS[i]}`}>{SHOWS.map((n, k) => <button key={n} aria-pressed={g.show === k} disabled={frozen || (g.show !== k && game.t - g.since < 18)} onClick={() => g.show !== k && go('show', i, k)}>{n}</button>)}</div>
        <p className="quiet">Le public réclame : {top.map((k) => SHOWS[k].toLowerCase()).join(' ou ')}.</p></div>); })}
  </>;
}

export const PANELS: Record<SectorId, (p: PanelProps) => ReactNode> = {
  menage: MenagePanel, livraison: LivraisonPanel, immo: ImmoPanel, jeux: JeuxPanel, mode: ModePanel, transport: TransportPanel, energie: EnergiePanel, pharma: PharmaPanel, spatial: SpatialPanel, media: MediaPanel,
};
