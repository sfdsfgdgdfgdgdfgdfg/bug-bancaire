import { useState } from 'react';
import { rules, type SectorId } from '../config/balance';
import {
  BANK_PERKS, bankDividend, bankNeeds, bankOpen, bankPrice, bankReadyAt, companiesProfit, firmDividend, firmTodo, foundPrice, growPrice, growTicks, HUMAN, listingPrice,
  profit, resale, sectorOf, sectorTrend, type Action, type Company, type GameState,
} from '../engine';
import { AdOffer } from './Ads';
import { firmAdvice } from './advice';
import type { Session } from './Arcade';
import { PANELS, PITCH } from './FirmPanels';
import { BankFruit } from './Sliced';
import { euros, signed, span } from './format';

type Base = { game: GameState; act: (a: Action) => boolean; frozen: boolean };

/** Nombre de sociétés qui attendent une décision. */
export const firmTasks = (game: GameState) => game.players[HUMAN].companies.filter((c) => firmTodo(game, c)).length;

/** Conjoncture dite avec des mots, et sa direction pour demain. */
function mood(game: GameState, id: SectorId): { text: string; tone: string } {
  const now = sectorTrend(game, id); const next = sectorTrend(game, id, game.t + rules(game).time.dayTicks / 2);
  const way = next > now + 0.02 ? ', en hausse' : next < now - 0.02 ? ', en baisse' : '';
  return { text: `${now > 1.15 ? 'Très demandé' : now > 1.03 ? 'Demandé' : now > 0.95 ? 'Normal' : now > 0.8 ? 'Calme' : 'En crise'}${way}`, tone: now > 1.03 ? 'up' : now < 0.95 && !way.includes('hausse') ? 'down' : '' };
}

export function Companies({ game, act, frozen, open }: Base & { open: (id: number) => void }) {
  const me = game.players[HUMAN];
  const R = rules(game);
  const [creating, setCreating] = useState(false);
  const full = me.companies.length >= R.companies.max;
  return (
    <>
      <section>
        <h2>{me.companies.length ? `${signed(companiesProfit(game, me))} par jour` : 'Tes sociétés'}</h2>
        {me.companies.length > 0 ? (
          <ul className="firms">{[...me.companies].sort((a, b) => Number(!!firmTodo(game, b)) - Number(!!firmTodo(game, a))).map((c) => { const todo = firmAdvice(game, c); const net = profit(game, c); return (
            <li key={c.id}><button className="firm" onClick={() => open(c.id)}>
              <span><b>{todo && <i className="dot" aria-hidden="true" />}{c.name}</b><small>{sectorOf(game, c.sector).name}, niveau {c.level}</small>{todo && <small className="todo">À faire : {todo.text}</small>}</span>
              <em className={net < 0 ? 'down' : ''}>{signed(net)}</em>
            </button></li>); })}</ul>
        ) : <p className="quiet">Chaque secteur se joue différemment. Une société rapporte un peu toute seule, et beaucoup plus si tu t’en occupes.</p>}
        {creating ? <Create game={game} act={act} frozen={frozen} done={() => setCreating(false)} />
          : <button className="primary wide" disabled={full} onClick={() => setCreating(true)}>{full ? `${R.companies.max} sociétés, c’est le maximum` : 'Créer une société'}</button>}
      </section>
      {R.bank.on && <Bank game={game} act={act} frozen={frozen} />}
    </>
  );
}

/** La page d'une société : son métier d'abord, sa gestion ensuite. */
export function FirmPage({ game, act, frozen, play, c, back }: Base & { play: (s: Session) => void; c: Company; back: () => void }) {
  const me = game.players[HUMAN];
  const R = rules(game);
  const [sure, setSure] = useState(false);
  const Panel = PANELS[c.sector];
  const m = mood(game, c.sector);
  const advice = firmAdvice(game, c);
  const grow = growPrice(game, c);
  const max = c.level >= R.companies.maxLevel;
  const lasts = (t: number) => span(t * R.tickSeconds);
  const go = (type: 'grow' | 'list' | 'sellCompany') => act({ type, company: c.id });
  return (
    <>
      <button className="back" onClick={back}>‹ Sociétés</button>
      <div className="firmtitle"><div><h1>{c.name}</h1><p>{sectorOf(game, c.sector).name}, niveau {c.level}</p></div><p><b className={profit(game, c) < 0 ? 'down' : ''}>{signed(profit(game, c))}</b><small>par jour</small></p></div>
      {c.news && <p className={`news ${c.news.good ? 'up' : 'down'}`}>{c.news.text}</p>}
      {advice && <p className="advice" role="status"><i className="dot" aria-hidden="true" /><span><b>À faire</b>{advice.text}</span></p>}
      <section className="panel"><Panel marks={advice?.marks ?? []} game={game} c={c} frozen={frozen} play={play} go={(what, a, b) => act({ type: 'firm', company: c.id, act: what, a, b })} /></section>
      <section>
        <h2>Développer la société</h2>
        <p className="quiet">Secteur : <span className={m.tone}>{m.text.toLowerCase()}</span>. Un niveau ajoute 15 % à tout ce qu’elle rapporte.</p>
        {c.growth ? <><div className="gauge"><i style={{ width: `${((game.t - c.growth.startsAt) / (c.growth.endsAt - c.growth.startsAt)) * 100}%` }} /></div><p>Niveau {c.level + 1} dans {lasts(c.growth.endsAt - game.t)}</p><AdOffer place="societe" company={c.id} /></>
          : <button className="wide" disabled={frozen || max || me.cash < grow} onClick={() => go('grow')}>{max ? 'Niveau maximum' : <>Passer au niveau {c.level + 1} pour {euros(grow)}<small>{lasts(growTicks(game, c))}</small></>}</button>}
        <details className="more"><summary>Bourse et vente</summary>
          {!c.listed ? <button className="wide" disabled={frozen || c.level < R.companies.listing.level} onClick={() => go('list')}>Entrer en bourse<small>{c.level < R.companies.listing.level ? `Au niveau ${R.companies.listing.level}` : `+${euros(listingPrice(game, c))}, puis ${R.companies.listing.share * 100} % des bénéfices en moins et ${euros(firmDividend(game, c))} de dividende par jour`}</small></button> : <p className="quiet">En bourse : {R.companies.listing.share * 100} % des bénéfices vont aux actionnaires. Tes propres parts te versent <b>{euros(firmDividend(game, c))}</b> de dividende par jour.</p>}
          <button className={`wide ${sure ? 'danger' : ''}`} disabled={frozen} onClick={() => { if (!sure) setSure(true); else if (go('sellCompany')) back(); }}>{sure ? 'Confirmer la vente' : 'Vendre la société'}<small>+{euros(resale(game, c))}, avec tout ce qu’elle contient</small></button>
        </details>
      </section>
    </>
  );
}

function Create({ game, act, frozen, done }: Base & { done: () => void }) {
  const me = game.players[HUMAN];
  const { sectors, priceGrowth } = rules(game).companies;
  const [sector, setSector] = useState<SectorId>(() => [...sectors].reverse().find((x) => foundPrice(game, me, x.id) <= me.cash)?.id ?? sectors[0].id);
  const [name, setName] = useState('');
  const price = foundPrice(game, me, sector);
  return (
    <form className="create found" onSubmit={(e) => { e.preventDefault(); if (act({ type: 'found', sector, name })) done(); }}>
      <label htmlFor="firm-name">Nom de la société</label>
      <input id="firm-name" maxLength={22} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
      <fieldset><legend>Secteur</legend>
        {sectors.map((x) => { const m = mood(game, x.id); const cost = foundPrice(game, me, x.id); return (
          <label key={x.id} className={cost > me.cash ? 'far' : ''}><input type="radio" name="sector" checked={sector === x.id} onChange={() => setSector(x.id)} /><span><b>{x.name}</b><small>{PITCH[x.id]}</small><small className={m.tone}>{m.text}</small></span><em>{euros(cost)}</em></label>); })}
      </fieldset>
      <button className="primary" disabled={frozen || me.cash < price || !name.trim()}>{me.cash < price ? `Il manque ${euros(Math.ceil(price - me.cash))}` : `Créer pour ${euros(price)}`}</button>
      <button type="button" onClick={done}>Annuler</button>
      {me.companies.length > 0 && <p className="quiet">Chaque société possédée augmente le prix de la suivante de {Math.round((priceGrowth - 1) * 100)} %.</p>}
    </form>
  );
}

function Bank({ game, act, frozen }: Base) {
  const me = game.players[HUMAN];
  const price = bankPrice(game);
  const need = bankNeeds(game);
  const ready = bankOpen(game, me);
  const wait = Math.max(0, bankReadyAt(game) - game.t);
  const got = me.companies.filter((c) => c.level >= need.level).length;
  return (
    <section className="bank">
      <h2>Racheter la banque</h2>
      <div className="bankrow"><BankFruit percent={game.bank.percent} /><p><b className="big">{game.bank.percent} %</b><br />à toi</p></div>
      {game.bank.percent === 0 && <p>C’est le but de la partie. La banque se vend 1 % à la fois, de plus en plus cher.</p>}
      <p>{game.bank.percent > 0 && <>Elle te verse <b>{euros(bankDividend(game, me))}</b> par jour. </>}Le prochain 1 % ajoute {euros(bankDividend(game, me, price))} par jour.</p>
      <ul className="ops">{BANK_PERKS.map((x) => { const on = game.bank.percent >= x.at; return <li key={x.at}><span><b>À {x.at} %</b><small className={on ? 'up' : ''}>{x.text}</small></span>{on && <em>Débloqué</em>}</li>; })}</ul>
      <p className={ready ? 'up' : ''}>{ready ? 'La banque accepte de vendre.' : `Elle exige ${need.count} société${need.count > 1 ? 's' : ''} de niveau ${need.level}. Tu en as ${got}.`}</p>
      <button className="primary wide" disabled={frozen || !ready || wait > 0 || me.cash < price} onClick={() => act({ type: 'buyBank' })}>{wait > 0 ? `Prochain achat dans ${span(wait * rules(game).tickSeconds)}` : `Acheter 1 % pour ${euros(price)}`}</button>
    </section>
  );
}
