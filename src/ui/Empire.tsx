import { rules } from '../config/balance';
import {
  buildTicks, BREAKDOWNS, businessIncome, businessPrice, businessSpec, countOf, customerFactor, HUMAN, levelFactor, nextUpgrade, shopIncome, upgradePrice, upgradeTicks, demandOf, priceFactor, repairPrice, restockPrice, shopFactor, shopOf,
  vaultCapacity, vaultRoom, workSlots, type Action, type BusinessId, type GameState,
} from '../engine';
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

export function Empire({ game, act, frozen, play }: { game: GameState; act: (a: Action) => boolean; frozen: boolean; play: (s: Session) => void }) {
  const me = game.players[HUMAN];
  const R = rules(game);
  const cap = vaultCapacity(game, me);
  const room = vaultRoom(game, me);
  const max = Math.min(room, me.cash);
  const effect = customerFactor(game, me) - 1;
  const slots = workSlots(game, me);
  const busy = me.works.length >= slots;
  // Les trois derniers jours, on montre ce qu'un achat peut encore rapporter.
  const soon = R.realTime && game.total !== null && game.total - game.t < 3 * R.time.dayTicks;
  const manage = R.manage.on && me.sites.length > 0;
  const refill = R.businesses.reduce((n, b) => n + (shopOf(me, b.id).stock < 95 ? restockPrice(game, me, b.id) : 0), 0);
  const last = (ticks: number) => span(ticks * R.tickSeconds);
  return (
    <>
      <section className="vault">
        <h2>Coffre</h2>
        <p className="big">{euros(me.vault)}<small> sur {euros(cap)}</small></p>
        <div className="gauge"><i style={{ width: `${cap ? (me.vault / cap) * 100 : 0}%` }} /></div>
        {cap ? (
          <div className="row">
            {[0.25, 0.5, 1].map((f) => <button key={f} disabled={frozen || max < 1} onClick={() => act({ type: 'deposit', euros: Math.min(room, me.cash * f) })}>{f === 1 ? 'Tout déposer' : `${f * 100} %`}</button>)}
          </div>
        ) : null}
        {R.realTime && cap > 0 && <label className="auto"><input type="checkbox" id="auto" checked={me.autoDeposit} disabled={frozen} onChange={(e) => act({ type: 'autoDeposit', on: e.target.checked })} /><span><b>Dépôt automatique</b><small>Les revenus vont directement au coffre</small></span></label>}
        {game.control && me.vault >= 1 && <button className="out" disabled={frozen} onClick={() => act({ type: 'withdraw', euros: me.vault * 0.25 })}>Retirer {euros(me.vault * 0.25)}, moins {R.control.withdrawFee * 100} % de frais</button>}
        <p>{!cap ? 'Il te faut un business pour avoir un coffre.' : room < 1 ? 'Plein. Un autre business agrandit le coffre.' : game.control ? 'À l’abri des contrôles et des gels.' : 'L’argent déposé reste bloqué jusqu’à la fin.'}</p>
      </section>
      {R.realTime && (
        <section>
          <h2>Chantiers, {me.works.length} sur {slots}</h2>
          {me.works.length ? <ul className="works">
            {me.works.map((w, i) => <li key={i}><p><b>{businessSpec(game, w.id).name}{w.site !== null && ' : travaux'}</b><span>{last(w.endsAt - game.t)}</span></p>
              <div className="gauge"><i style={{ width: `${((game.t - w.startsAt) / (w.endsAt - w.startsAt)) * 100}%` }} /></div></li>)}
          </ul> : <p className="quiet">Aucun chantier. Les petits boulots les font avancer plus vite.</p>}
          {R.slots.more.some((n) => me.sites.length < n) && <p className="quiet">Un chantier de plus à {R.slots.more.find((n) => me.sites.length < n)} business ouverts.</p>}
        </section>
      )}
      <section>
        <h2>Boutiques</h2>
        <p className="quiet">Tu gagnes <b>{euros(shopIncome(game, me))}</b> par jour. Réputation {Math.round(me.reputation)} sur 100 : {Math.abs(effect) < 0.005 ? 'aucun effet sur tes revenus' : `${percent(effect)} de clients`}.</p>
        {manage && refill > 0 && <button className="refill" disabled={frozen || me.cash < refill} onClick={() => act({ type: 'restock' })}>Refaire tous les stocks pour {euros(refill)}</button>}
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
            return (
              <li key={b.id}>
                <BusinessArt id={b.id} />
                <div>
                  <h3>{b.name}{countOf(me, b.id) > 0 && <span>× {countOf(me, b.id)}</span>}</h3>
                  <p>{euros(unit)} par jour{b.marketLinked ? ', selon le marché' : ''}</p>
                  <p>Coffre +{euros(b.capacity)}</p>
                  {soon && <p className="soon">{b.build >= game.total! - game.t ? 'Trop tard pour construire' : `${euros((unit * (game.total! - game.t - b.build)) / R.time.dayTicks)} d’ici la fin`}</p>}
                  {R.upgrade.max > 0 && owned.length > 0 && <p className="levels" aria-label={`Niveaux : ${owned.map((x) => x.level).join(', ')}`}>{owned.map((x, i) => <span key={i}>{[1, 2, 3].map((n) => <i key={n} className={x.level >= n ? 'on' : ''} />)}</span>)}</p>}
                </div>
                <div className="buttons">
                  <button className="primary" disabled={frozen || busy || me.cash < cost} onClick={() => act({ type: 'buyBusiness', business: b.id })} aria-label={`${R.realTime ? 'Construire' : 'Acheter'} ${b.name} pour ${euros(cost)}`}>{R.realTime && <small>Construire</small>}{euros(cost)}{R.realTime && <small>{last(buildTicks(me, b.build))}</small>}</button>
                  {up >= 0 && <button disabled={frozen || busy || me.cash < upCost} onClick={() => act({ type: 'upgrade', site: up })} aria-label={`Améliorer ${b.name} au niveau ${level + 1} pour ${euros(upCost)}`}><small>Améliorer</small>{euros(upCost)}<small>{last(buildTicks(me, upgradeTicks(game, b.id, level)))}</small></button>}
                </div>
                {R.manage.on && owned.length > 0 && (
                  <div className="shopmanage">
                    {shop.broken && <div className="fault"><p><b>{BREAKDOWNS[b.id]}</b> Revenus −{Math.round((1 - R.manage.broken) * 100)} %</p>
                      <div><button disabled={frozen || me.cash < repairPrice(game, me, b.id)} onClick={() => act({ type: 'repair', business: b.id })}>Payer {euros(repairPrice(game, me, b.id))}</button>
                        <button className="primary" disabled={frozen} onClick={() => play({ kind: 'task', job: randomJob(game), title: `Réparer : ${b.name}`, send: (score) => ({ type: 'repair', business: b.id, score }) })}>Le faire toi-même</button></div></div>}
                    <div className="stock"><span>Stock</span><div className="gauge"><i className={shop.stock <= 15 ? 'low' : ''} style={{ width: `${shop.stock}%` }} /></div>
                      <button disabled={frozen || shop.stock >= 95 || me.cash < restockPrice(game, me, b.id)} onClick={() => act({ type: 'restock', business: b.id })}>{shop.stock >= 95 ? 'Plein' : euros(restockPrice(game, me, b.id))}</button></div>
                    <div className="pricing"><span>Prix<small>Demande {DEMAND[demand.level]}, encore {last(demand.until - game.t)}</small></span>
                      <div role="group" aria-label={`Prix, ${b.name}`}>{PRICES.map((n, k) => <button key={n} aria-pressed={shop.price === k} disabled={frozen} onClick={() => act({ type: 'setPrice', business: b.id, price: k as 0 | 1 | 2 })}>{n}</button>)}</div></div>
                    <p className={factor >= 1 ? 'up' : 'down'}>Ta gestion : revenus {percent(factor - 1)}</p>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        <p className="quiet">Chaque exemplaire coûte {Math.round(R.businessPriceGrowth * 100)} % du prix de base de plus que le précédent.{R.upgrade.max > 0 && ` Une amélioration ajoute ${Math.round((levelFactor(game, 1) - 1) * 100)} % de revenu et de coffre, ${R.upgrade.max} fois au plus.`}</p>
      </section>
    </>
  );
}
