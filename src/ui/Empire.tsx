import { useEffect, useRef, useState } from 'react';
import { rules } from '../config/balance';
import {
  buildTicks, BREAKDOWNS, businessIncome, businessPrice, businessSpec, countOf, customerFactor, HUMAN, levelFactor, nextUpgrade, shopIncome, upgradePrice, upgradeTicks, demandOf, priceFactor, repairPrice, restockPrice, shopFactor, shopOf,
  vaultCapacity, vaultComing, vaultRoom, workSlots, type Action, type BusinessId, type GameState,
  hasBankPerk,
} from '../engine';
import { AdOffer } from './Ads';
import { randomJob, type Session } from './Arcade';
import { euros, percent, span } from './format';
import { BusinessArt } from './icons';

const PRICES = ['Bas', 'Normal', 'Haut'] as const;
const DEMAND = ['faible', 'normale', 'forte'] as const;

/** Ce qui réclame une décision dans les boutiques. */
export function shopTasks(game: GameState): { id: BusinessId; kind: 'panne' | 'stock' | 'prix' }[] {
  const me = game.players[HUMAN];
  return rules(game).businesses.filter((b) => me.sites.some((x) => x.id === b.id)).flatMap((b) => {
    const shop = shopOf(me, b.id);
    return [
      ...(shop.broken ? [{ id: b.id, kind: 'panne' as const }] : []),
      ...(shop.stock <= 15 ? [{ id: b.id, kind: 'stock' as const }] : []),
      ...(priceFactor(game, me, b.id) < 1 ? [{ id: b.id, kind: 'prix' as const }] : []),
    ];
  });
}

type Props = { game: GameState; act: (a: Action) => boolean; frozen: boolean };

export function Coffre({ game, act, frozen }: Props) {
  const me = game.players[HUMAN];
  const R = rules(game);
  const cap = vaultCapacity(game, me);
  const room = vaultRoom(game, me);
  const max = Math.min(room, me.cash);
  const c = game.control;
  const coming = vaultComing(game, me);
  const sites = me.works.length;
  return (
    <>
      <section className="vault">
        <h2>Coffre</h2>
        <p className="big">{euros(me.vault)}<small> sur {euros(cap)}</small></p>
        <div className="gauge"><i style={{ width: `${cap ? (me.vault / cap) * 100 : 0}%` }} /></div>
        {cap > 0 && <div className="row">{[0.25, 0.5, 1].map((f) => <button key={f} className={f === 1 ? 'primary' : ''} disabled={frozen || max < 1} onClick={() => act({ type: 'deposit', euros: Math.min(room, me.cash * f) })}>{f === 1 ? 'Tout déposer' : `${f * 100} %`}</button>)}</div>}
        <p className="quiet">{coming > 0 && (!cap || room < 1) ? `${cap ? 'Plein. ' : ''}+${euros(coming)} de place quand ${sites > 1 ? `tes ${sites} chantiers seront finis` : 'ton chantier sera fini'}.` : !cap ? 'Ouvre une boutique pour avoir un coffre.' : room < 1 ? 'Plein. Construis ou améliore une boutique pour l’agrandir.' : c ? 'À l’abri des contrôles et des gels.' : 'L’argent déposé reste bloqué jusqu’à la fin.'}</p>
        {R.realTime && cap > 0 && <label className="auto"><input type="checkbox" id="auto" checked={me.autoDeposit} disabled={frozen} onChange={(e) => act({ type: 'autoDeposit', on: e.target.checked })} /><span><b>Dépôt automatique</b><small>Tes revenus vont directement au coffre</small></span></label>}
        {c && me.vault >= 1 && <button className="out" disabled={frozen} onClick={() => act({ type: 'withdraw', euros: me.vault * 0.25 })}>Retirer {euros(me.vault * 0.25)}, moins {R.control.withdrawFee * 100} % de frais</button>}
      </section>
      {c && (
        <section className="stage-goal">
          <h2>Contrôle dans {span((c.nextAt - game.t) * R.tickSeconds)}</h2>
          <p>La banque prendra {R.control.seizure * (hasBankPerk(game, me, 25) ? 50 : 100)} % de ce qui n’est pas au coffre.</p>
          <div className="gauge"><i style={{ width: `${Math.min(100, (me.vault / c.goal) * 100)}%` }} /></div>
          <p>Palier {c.stage} : {me.vault >= c.goal ? `objectif de ${euros(c.goal)} atteint` : `il manque ${euros(Math.ceil(c.goal - me.vault))} au coffre`}. Le passer ajoute {Math.round(R.control.bonus * 100)} % à tes revenus.</p>
        </section>
      )}
    </>
  );
}

export function Shops({ game, act, frozen, play, start = '' }: Props & { play: (s: Session) => void; start?: string }) {
  const [open, setOpen] = useState(start);
  const me = game.players[HUMAN];
  const R = rules(game);
  const slots = workSlots(game, me);
  const busy = me.works.length >= slots;
  const effect = customerFactor(game, me) - 1;
  // Les trois derniers jours, on montre ce qu'un achat peut encore rapporter.
  const soon = R.realTime && game.total !== null && game.total - game.t < 3 * R.time.dayTicks;
  const refill = R.manage.on && me.sites.length ? R.businesses.reduce((n, b) => n + (shopOf(me, b.id).stock < 95 ? restockPrice(game, me, b.id) : 0), 0) : 0;
  const last = (ticks: number) => span(ticks * R.tickSeconds);
  const tasks = shopTasks(game);
  /** Ce qui ne va pas, dit pour que l'on sache quoi toucher. */
  const why = (t: (typeof tasks)[number]) => (t.kind === 'panne' ? 'En panne' : t.kind === 'stock' ? 'Stock presque vide' : `Prix à changer, la demande est ${DEMAND[demandOf(game, t.id).level]}`);
  const rows = useRef<Record<string, HTMLLIElement | null>>({});
  const show = (id: string) => { setOpen(id); requestAnimationFrame(() => rows.current[id]?.scrollIntoView({ block: 'start' })); };
  // Arrivé depuis « À faire » : la boutique concernée est déjà ouverte, on l'amène à l'écran.
  useEffect(() => { if (start) requestAnimationFrame(() => rows.current[start]?.scrollIntoView({ block: 'start' })); }, [start]);
  // Un seul bouton bleu : la boutique la plus vite remboursée parmi celles que l'on peut payer.
  const payback = (b: { id: Parameters<typeof businessPrice>[2]; income: number }) => b.income / businessPrice(game, me, b.id);
  const best = R.businesses.filter((b) => me.cash >= businessPrice(game, me, b.id)).sort((x, y) => payback(y) - payback(x))[0]?.id;
  return (
    <>
      <section>
        <h2>{euros(shopIncome(game, me))} par jour</h2>
        {Math.abs(effect) >= 0.005 && <p className="quiet">Ta réputation change tes revenus de {percent(effect)}.</p>}
        {me.works.length > 0 && <ul className="works">
          {me.works.map((w, i) => <li key={i}><p><b>{businessSpec(game, w.id).name}{w.site !== null && ' : travaux'}</b><span>{last(w.endsAt - game.t)}</span></p>
            <div className="gauge"><i style={{ width: `${((game.t - w.startsAt) / (w.endsAt - w.startsAt)) * 100}%` }} /></div></li>)}
        </ul>}
        <AdOffer place="chantiers" />
        {R.realTime && busy && <p className="quiet">{slots > 1 ? `Tes ${slots} équipes de chantier sont prises.` : 'Ton équipe de chantier est prise.'}{R.slots.more.some((n) => me.sites.length < n) && ` Une de plus à ${R.slots.more.find((n) => me.sites.length < n)} boutiques.`}</p>}
        {refill > 0 && <button className="refill" disabled={frozen || me.cash < refill} onClick={() => act({ type: 'restock' })}>Remplir tous les stocks, {euros(refill)}</button>}
      </section>
      {tasks.length > 0 && <section><h2>À régler ici</h2>
        <ul className="now-list">{tasks.slice(0, 4).map((t) => <li key={t.id + t.kind}><span><b><i className="dot" aria-hidden="true" />{businessSpec(game, t.id).name}</b><small>{why(t)}</small></span>{t.kind === 'stock' ? <button disabled={frozen || me.cash < restockPrice(game, me, t.id)} onClick={() => act({ type: 'restock', business: t.id })}>Remplir {euros(restockPrice(game, me, t.id))}</button> : <button onClick={() => show(t.id)}>{t.kind === 'panne' ? 'Réparer' : 'Changer'}</button>}</li>)}</ul>
        {tasks.length > 4 && <p className="quiet">Et {tasks.length - 4} de plus, marqués d’un point rouge dans la liste.</p>}</section>}
      <ul className="shops">
        {R.businesses.map((b) => {
          const cost = businessPrice(game, me, b.id);
          const owned = me.sites.filter((x) => x.id === b.id);
          const up = R.upgrade.max ? nextUpgrade(game, me, b.id) : -1;
          const level = up >= 0 ? me.sites[up].level : 0;
          const upCost = up >= 0 ? upgradePrice(game, b.id, level) : 0;
          const unit = businessIncome(game, b.id) * customerFactor(game, me);
          const shop = shopOf(me, b.id);
          const demand = demandOf(game, b.id);
          const factor = shopFactor(game, me, b.id);
          const mine = tasks.filter((x) => x.id === b.id);
          const isOpen = open === b.id;
          return (
            <li key={b.id} ref={(el) => { rows.current[b.id] = el; }}>
              <div className="shoprow">
                <button className="shophead" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? '' : b.id)}>
                  <BusinessArt id={b.id} />
                  <span><b>{mine.length > 0 && <i className="dot" aria-hidden="true" />}{b.name}{countOf(me, b.id) > 0 && `\u00a0×\u00a0${countOf(me, b.id)}`}</b><small>{euros(unit)} par jour</small>{mine.map((t) => <small key={t.kind} className="down">{why(t)}</small>)}</span>
                </button>
                <button className={`buyshop ${b.id === best ? 'primary' : ''}`} disabled={frozen || busy || me.cash < cost} onClick={() => act({ type: 'buyBusiness', business: b.id })} aria-label={`${R.realTime ? 'Construire' : 'Acheter'} ${b.name} pour ${euros(cost)}`}><small>{R.realTime ? 'Construire' : 'Acheter'}</small>{euros(cost)}</button>
              </div>
              {isOpen && (
                <div className="shopbody">
                  {shop.broken && owned.length > 0 && <div className="fault"><p><b>{BREAKDOWNS[b.id]}</b> Revenus −{Math.round((1 - R.manage.broken) * 100)} %</p>
                    <div><button disabled={frozen || me.cash < repairPrice(game, me, b.id)} onClick={() => act({ type: 'repair', business: b.id })}>Payer {euros(repairPrice(game, me, b.id))}</button>
                      <button className="primary" disabled={frozen} onClick={() => play({ kind: 'task', job: randomJob(game), title: `Réparer : ${b.name}`, send: (score) => ({ type: 'repair', business: b.id, score }) })}>Le faire toi-même</button></div></div>}
                  {R.manage.on && owned.length > 0 && <>
                    <div className="stock"><span>Stock</span><div className="gauge"><i className={shop.stock <= 15 ? 'low' : ''} style={{ width: `${shop.stock}%` }} /></div>
                      <button disabled={frozen || shop.stock >= 95 || me.cash < restockPrice(game, me, b.id)} onClick={() => act({ type: 'restock', business: b.id })}>{shop.stock >= 95 ? 'Plein' : euros(restockPrice(game, me, b.id))}</button></div>
                    <div className="pricing"><span>Prix<small>Demande {DEMAND[demand.level]}, encore {last(demand.until - game.t)}</small></span>
                      <div role="group" aria-label={`Prix, ${b.name}`}>{PRICES.map((n, k) => <button key={n} aria-pressed={shop.price === k} disabled={frozen} onClick={() => act({ type: 'setPrice', business: b.id, price: k as 0 | 1 | 2 })}>{n}</button>)}</div></div>
                    <p className={factor >= 1 ? 'up' : 'down'}>Ta gestion : revenus {percent(factor - 1)}</p>
                  </>}
                  {up >= 0 && <button className="wide" disabled={frozen || busy || me.cash < upCost} onClick={() => act({ type: 'upgrade', site: up })}>Améliorer au niveau {level + 1} pour {euros(upCost)}<small>Revenu et coffre +{Math.round((levelFactor(game, 1) - 1) * 100)} %, {last(buildTicks(me, upgradeTicks(game, b.id, level)))} de travaux</small></button>}
                  {R.upgrade.max > 0 && owned.length > 0 && <p className="levels" aria-label={`Niveaux : ${owned.map((x) => x.level).join(', ')}`}>{owned.map((x, i) => <span key={i}>{[1, 2, 3].map((n) => <i key={n} className={x.level >= n ? 'on' : ''} />)}</span>)}</p>}
                  <p className="quiet">Une de plus : coffre +{euros(b.capacity)}{R.realTime && `, ${last(buildTicks(me, b.build))} de chantier`}.{b.marketLinked && ' Revenu lié au marché.'}{soon && ` ${b.build >= game.total! - game.t ? 'Trop tard pour construire.' : `${euros((unit * (game.total! - game.t - b.build)) / R.time.dayTicks)} d’ici la fin.`}`}</p>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
