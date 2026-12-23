import { useState } from 'react';
import { rules, type SectorId } from '../config/balance';
import {
  bankNeeds, bankOpen, bankPrice, bankReadyAt, bonusPrice, clock, companiesProfit, foundPrice, growPrice, growTicks, hirePrice, HUMAN, listingPrice, potential,
  profit, resale, sales, sectorOf, sectorTrend, staffNeeded, wages, type Action, type Company, type GameState,
} from '../engine';
import { euros, signed, span } from './format';

type Props = { game: GameState; act: (a: Action) => boolean; frozen: boolean };

/** Conjoncture dite avec des mots, et sa direction pour demain. */
function mood(game: GameState, id: SectorId): { text: string; tone: string } {
  const now = sectorTrend(game, id); const next = sectorTrend(game, id, game.t + rules(game).time.dayTicks / 2);
  const way = next > now + 0.02 ? ', en hausse' : next < now - 0.02 ? ', en baisse' : '';
  return { text: `${now > 1.15 ? 'Très demandé' : now > 1.03 ? 'Demandé' : now > 0.95 ? 'Normal' : now > 0.8 ? 'Calme' : 'En crise'}${way}`, tone: now > 1.03 ? 'up' : now < 0.95 ? 'down' : '' };
}

export function Companies({ game, act, frozen }: Props) {
  const me = game.players[HUMAN];
  const R = rules(game);
  const [open, setOpen] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);
  const total = companiesProfit(game, me);
  return (
    <>
      <section>
        <h2>Tes sociétés, {me.companies.length} sur {R.companies.max}</h2>
        {me.companies.length > 0 ? <>
          <p className="firmtotal"><b className={total >= 0 ? 'up' : 'down'}>{signed(total)}</b> par jour</p>
          <ul className="firms">{me.companies.map((c) => <Firm key={c.id} c={c} game={game} act={act} frozen={frozen} open={open === c.id} toggle={() => setOpen(open === c.id ? null : c.id)} />)}</ul>
        </> : <p className="quiet">Une société rapporte plus qu’une boutique, mais il faut payer des salaires, garder l’équipe motivée et surveiller son secteur. Elle peut perdre de l’argent.</p>}
        {!creating && <button className="primary wide" disabled={me.companies.length >= R.companies.max} onClick={() => setCreating(true)}>{me.companies.length >= R.companies.max ? 'Maximum atteint' : 'Créer une société'}</button>}
        {creating && <Create game={game} act={act} frozen={frozen} done={() => setCreating(false)} />}
      </section>
      {R.bank.on && <Bank game={game} act={act} frozen={frozen} />}
    </>
  );
}

function Create({ game, act, frozen, done }: Props & { done: () => void }) {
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
          <label key={x.id} className={cost > me.cash ? 'far' : ''}><input type="radio" name="sector" checked={sector === x.id} onChange={() => setSector(x.id)} /><span><b>{x.name}</b><small className={m.tone}>{m.text}</small></span><em>{euros(cost)}</em></label>); })}
      </fieldset>
      <button className="primary" disabled={frozen || me.cash < price || !name.trim()}>{me.cash < price ? `Il manque ${euros(Math.ceil(price - me.cash))}` : `Créer pour ${euros(price)}`}</button>
      <button type="button" onClick={done}>Annuler</button>
      {me.companies.length > 0 && <p className="quiet">Chaque société possédée augmente le prix de la suivante de {Math.round((priceGrowth - 1) * 100)} %.</p>}
    </form>
  );
}

function Firm({ c, game, act, frozen, open, toggle }: Props & { c: Company; open: boolean; toggle: () => void }) {
  const me = game.players[HUMAN];
  const R = rules(game);
  const [sure, setSure] = useState(false);
  const net = profit(game, c);
  const need = staffNeeded(c);
  const m = mood(game, c.sector);
  const missing = need - c.staff;
  const grow = growPrice(game, c);
  const go = (type: 'fire' | 'bonus' | 'grow' | 'list' | 'sellCompany') => act({ type, company: c.id });
  const lasts = (t: number) => span(t * R.tickSeconds);
  const alert = c.morale < 40 ? 'Moral bas' : missing > 0 ? `${missing} poste${missing > 1 ? 's' : ''} vide${missing > 1 ? 's' : ''}` : c.growth ? `Niveau ${c.level + 1} dans ${lasts(c.growth.endsAt - game.t)}` : '';
  return (
    <li>
      <button className="firm" aria-expanded={open} onClick={toggle}>
        <span><b>{c.name}</b><small>{sectorOf(game, c.sector).name}, niveau {c.level}{c.listed && ', en bourse'}</small>{alert && <small className={c.growth && c.morale >= 40 && missing <= 0 ? '' : 'down'}>{alert}</small>}</span>
        <em className={net >= 0 ? 'up' : 'down'}>{signed(net)}<small>par jour</small></em>
      </button>
      {open && (
        <div className="firmbody">
          <dl>
            <div><dt>Ventes</dt><dd>{euros(sales(game, c))}</dd></div>
            <div><dt>Salaires</dt><dd>{euros(wages(game, c))}</dd></div>
            <div><dt>Secteur</dt><dd className={m.tone}>{m.text}</dd></div>
            <div><dt>Équipe</dt><dd>{c.staff} sur {need}</dd></div>
            <div><dt>Moral</dt><dd className={c.morale < 40 ? 'down' : ''}>{Math.round(c.morale)} sur 100</dd></div>
          </dl>
          <div className="firmacts">
            <button disabled={frozen || missing <= 0 || me.cash < hirePrice(game, c)} onClick={() => act({ type: 'hire', company: c.id, count: Math.max(1, Math.min(missing, Math.floor(me.cash / hirePrice(game, c)))) })}>Embaucher<small>{missing > 0 ? `${euros(hirePrice(game, c))} par poste` : 'Au complet'}</small></button>
            <button disabled={frozen || c.staff <= 1} onClick={() => go('fire')}>Licencier<small>Moral −12</small></button>
            <button disabled={frozen || c.morale >= 95 || me.cash < bonusPrice(game, c)} onClick={() => go('bonus')}>Prime<small>{euros(bonusPrice(game, c))}, moral +30</small></button>
            <button className="primary" disabled={frozen || !!c.growth || c.level >= R.companies.maxLevel || me.cash < grow} onClick={() => go('grow')}>{c.level >= R.companies.maxLevel ? 'Niveau maximum' : 'Développer'}<small>{c.growth ? `Fini dans ${lasts(c.growth.endsAt - game.t)}` : c.level >= R.companies.maxLevel ? '' : `${euros(grow)}, ${lasts(growTicks(game, c))}`}</small></button>
            {!c.listed && <button disabled={frozen || c.level < R.companies.listing.level} onClick={() => go('list')}>Entrer en bourse<small>{c.level < R.companies.listing.level ? `Au niveau ${R.companies.listing.level}` : `+${euros(listingPrice(game, c))}, puis ${R.companies.listing.share * 100} % des bénéfices en moins`}</small></button>}
            <button className={sure ? 'danger' : ''} disabled={frozen} onClick={() => (sure ? go('sellCompany') : setSure(true))}>{sure ? 'Confirmer la vente' : 'Vendre'}<small>+{euros(resale(game, c))}</small></button>
          </div>
          <p className="quiet">Équipe complète et marché normal : {euros(potential(game, c))} de ventes par jour. Créée {clock(game, c.foundedAt).dayName.toLowerCase()}, jour {clock(game, c.foundedAt).day + 1}.</p>
        </div>
      )}
    </li>
  );
}

function Bank({ game, act, frozen }: Props) {
  const me = game.players[HUMAN];
  const price = bankPrice(game);
  const need = bankNeeds(game);
  const ready = bankOpen(game, me);
  const wait = Math.max(0, bankReadyAt(game) - game.t);
  const got = me.companies.filter((c) => c.level >= need.level).length;
  return (
    <section className="bank">
      <h2>Racheter la banque</h2>
      <p className="big">{game.bank.percent} %</p>
      <div className="gauge"><i style={{ width: `${game.bank.percent}%` }} /></div>
      {game.bank.percent === 0 && <p>C’est le but de la partie. La banque se vend 1 % à la fois, de plus en plus cher.</p>}
      <p className={ready ? 'up' : ''}>{ready ? 'La banque accepte de vendre.' : `Elle exige ${need.count} société${need.count > 1 ? 's' : ''} de niveau ${need.level}. Tu en as ${got}.`}</p>
      <button className="primary wide" disabled={frozen || !ready || wait > 0 || me.cash < price} onClick={() => act({ type: 'buyBank' })}>{wait > 0 ? `Prochain achat dans ${span(wait * rules(game).tickSeconds)}` : `Acheter 1 % pour ${euros(price)}`}</button>
    </section>
  );
}
