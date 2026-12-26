import { useState } from 'react';
import { rules } from '../config/balance';
import {
  HOME_UPGRADES, homeIncome, homeKind, homeMarket, homeRent, homeRepairPrice, homeSale, homesIncome, homeUpgradePrice, homeUpgrades, homeWorkTicks, HUMAN, offerPrice, type Action, type GameState, type Home,
} from '../engine';
import { randomJob, type Session } from './Arcade';
import { euros, signed, span } from './format';
import { HomeArt } from './HomeArt';

type Props = { game: GameState; act: (a: Action) => boolean; frozen: boolean };

/** Ce qui attend une décision dans un bien. */
export const homeTodo = (h: Home): string | null => (h.work ? null : !h.tenant ? 'À louer' : h.cond < 40 ? 'En mauvais état' : null);
const state = (n: number) => (n >= 80 ? 'Très bon état' : n >= 60 ? 'Bon état' : n >= 40 ? 'Usé' : 'En mauvais état');
const trend = (game: GameState, kind: string) => { const now = homeMarket(game, kind); return `${now > 1.06 ? 'Prix hauts' : now < 0.94 ? 'Prix bas' : 'Prix moyens'}, ${homeMarket(game, kind, game.t + 60) > now ? 'en hausse' : 'en baisse'}`; };

export function Estate({ game, act, frozen, open }: Props & { open: (id: number) => void }) {
  const me = game.players[HUMAN];
  const R = rules(game).homes;
  const full = me.homes.length >= R.max;
  return (
    <>
      <section>
        <h2>{me.homes.length ? `${euros(homesIncome(game, me))} de loyers par jour` : 'Tes biens'}</h2>
        {me.homes.length ? (
          <ul className="firms homes">{me.homes.map((h) => { const todo = homeTodo(h); return (
            <li key={h.id}><button className="firm" onClick={() => open(h.id)}>
              <HomeArt kind={h.kind} cond={h.cond} up={h.up} lit={!!h.tenant} busy={!!h.work} />
              <span><b>{homeKind(h.kind).name}</b><small>{h.street}</small>{todo ? <small className="todo">{todo}</small> : h.work && <small>Travaux, {span((h.work.endsAt - game.t) * rules(game).tickSeconds)}</small>}</span>
              <em>{signed(homeIncome(game, me, h))}</em>
            </button></li>); })}</ul>
        ) : <p className="quiet">Achète un bien, améliore-le, loue-le. Tu peux le revendre quand les prix montent, et la banque n’y touche pas pendant ses contrôles.</p>}
        {me.homes.length > 0 && <label className="auto"><input type="checkbox" checked={me.agent} disabled={frozen} onChange={() => act({ type: 'home', act: 'agent', id: 0 })} /><span><b>Prendre un gérant</b><small>Il reloue tout seul, et garde {Math.round(R.agent * 100)} % des loyers</small></span></label>}
      </section>
      <section>
        <h2>À vendre en ce moment</h2>
        <p className="quiet">Nouvelles annonces dans {span(Math.max(0, game.agency.until - game.t) * rules(game).tickSeconds)}. {me.homes.length} biens sur {R.max}.</p>
        <ul className="offers">{game.agency.offers.map((o, i) => { const price = offerPrice(game, o); return (
          <li key={`${o.kind}${o.street}`}>
            <HomeArt kind={o.kind} cond={o.cond} up={o.up} />
            <div><p><b>{homeKind(o.kind).name}</b><small>{o.street}</small><small className={o.cond < 40 ? 'down' : ''}>{state(o.cond)}</small><small>{trend(game, o.kind)}</small></p>
              <button className="primary" disabled={frozen || full || me.cash < price} onClick={() => act({ type: 'home', act: 'buy', id: i })}><small>{full ? 'Complet' : 'Acheter'}</small>{euros(price)}</button></div>
          </li>); })}</ul>
      </section>
    </>
  );
}

export function HomePage({ game, act, frozen, play, h, back }: Props & { play: (s: Session) => void; h: Home; back: () => void }) {
  const me = game.players[HUMAN];
  const R = rules(game);
  const [sure, setSure] = useState(false);
  const time = (t: number) => span(Math.max(0, t) * R.tickSeconds);
  const sale = homeSale(game, h);
  const gain = sale - h.paid;
  const rent = homeRent(game, h);
  const list = homeUpgrades(h);
  const fixWait = h.fixedAt + R.homes.fixWait - game.t;
  const name = h.work?.what === 'etat' ? 'Remise en état' : HOME_UPGRADES.find((u) => u.id === h.work?.what)?.name;
  return (
    <>
      <button className="back" onClick={back}>‹ Immobilier</button>
      <div className="homehero"><HomeArt kind={h.kind} cond={h.cond} up={h.up} lit={!!h.tenant} busy={!!h.work} /></div>
      <div className="firmtitle"><div><h1>{homeKind(h.kind).name}</h1><p>{h.street}</p></div><p><b>{signed(homeIncome(game, me, h))}</b><small>par jour</small></p></div>
      <section>
        {h.tenant ? <><h2>{h.tenant.name}</h2><p className="quiet">Encore {time(h.tenant.until - game.t)} de bail, {h.tenant.wear > 1 ? 'use vite le logement' : 'soigneux'}.</p></>
          : <><h2>Choisis un locataire</h2><div className="picks">{h.candidates.map((x, i) => <button key={x.name} disabled={frozen} onClick={() => act({ type: 'home', act: 'rent', id: h.id, what: String(i) })}><span><b>{x.name}</b><small>{x.wear > 1 ? 'Use vite le logement' : 'Soigneux'}, reste {time(x.length)}</small></span><em>{euros(rent * x.pay)}<small>par jour</small></em></button>)}</div></>}
      </section>
      <section>
        <h2>{state(h.cond)}</h2>
        <div className="gauge"><i className={h.cond < 40 ? 'low' : ''} style={{ width: `${h.cond}%` }} /></div>
        {h.cond < 95 && <div className="duo"><button disabled={frozen || !!h.work || me.cash < homeRepairPrice(h)} onClick={() => act({ type: 'home', act: 'work', id: h.id, what: 'etat' })}>Tout refaire<small>{euros(homeRepairPrice(h))}, {time(homeWorkTicks(h, 'etat'))}</small></button>
          <button disabled={frozen || fixWait > 0} onClick={() => play({ kind: 'task', job: randomJob(game), title: `Bricoler : ${homeKind(h.kind).name}`, send: (score) => ({ type: 'home', act: 'fix', id: h.id, what: String(score) }) })}>Bricoler toi-même<small>{fixWait > 0 ? `Dans ${time(fixWait)}` : 'Gratuit, jusqu’à +25'}</small></button></div>}
      </section>
      <section>
        <h2>Améliorations</h2>
        {h.work && <div className="works"><p><b>{name}</b><span>{time(h.work.endsAt - game.t)}</span></p><div className="gauge"><i style={{ width: `${((game.t - h.work.startsAt) / (h.work.endsAt - h.work.startsAt)) * 100}%` }} /></div><small>Loyer réduit de moitié pendant les travaux.</small></div>}
        <ul className="ops">{list.map((u) => { const level = h.up[u.id] ?? 0; const price = homeUpgradePrice(h, u.id); return (
          <li key={u.id}><span><b>{u.name}</b><small>{u.text}</small><i className="levels" aria-label={`Niveau ${level} sur ${u.max}`}><span>{Array.from({ length: u.max }, (_, k) => <i key={k} className={k < level ? 'on' : ''} />)}</span></i></span>
            {level >= u.max ? <em>Terminé</em> : <button className="primary" disabled={frozen || !!h.work || me.cash < price} aria-label={`Améliorer ${u.name} pour ${euros(price)}`} onClick={() => act({ type: 'home', act: 'work', id: h.id, what: u.id })}>{euros(price)}<small>{time(homeWorkTicks(h, u.id))}</small></button>}</li>); })}</ul>
      </section>
      <section>
        <h2>Vendre</h2>
        <p>Tu en tirerais <b>{euros(sale)}</b>. Tu y as mis {euros(h.paid)}, soit <b className={gain >= 0 ? 'up' : 'down'}>{signed(gain)}</b> sans compter les loyers.</p>
        <p className="quiet">{trend(game, h.kind)}. Frais de vente compris.</p>
        <button className={`wide ${sure ? 'danger' : ''}`} disabled={frozen || !!h.work} onClick={() => { if (!sure) setSure(true); else if (act({ type: 'home', act: 'sell', id: h.id })) back(); }}>{sure ? 'Confirmer la vente' : 'Vendre ce bien'}</button>
      </section>
    </>
  );
}
