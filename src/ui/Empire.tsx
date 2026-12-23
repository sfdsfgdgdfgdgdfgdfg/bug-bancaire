import { rules } from '../config/balance';
import {
  buildTicks, businessIncome, businessPrice, businessSpec, countOf, customerFactor, dailyIncome, HUMAN, levelFactor, nextUpgrade, upgradePrice, upgradeTicks,
  vaultCapacity, vaultRoom, workSlots, type Action, type GameState,
} from '../engine';
import { euros, percent, span } from './format';
import { BusinessArt } from './icons';

export function Empire({ game, act, frozen }: { game: GameState; act: (a: Action) => boolean; frozen: boolean }) {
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
        {R.realTime && cap > 0 && <label className="auto"><input type="checkbox" id="auto" checked={me.autoDeposit} disabled={frozen} onChange={(e) => act({ type: 'autoDeposit', on: e.target.checked })} /><span><b>Dépôt automatique</b><small>Tes revenus vont droit au coffre, même en ton absence.</small></span></label>}
        {game.control && me.vault >= 1 && <button className="out" disabled={frozen} onClick={() => act({ type: 'withdraw', euros: me.vault * 0.25 })}>Retirer {euros(me.vault * 0.25)}, moins {R.control.withdrawFee * 100} % de frais</button>}
        <p>{!cap ? 'Pas de business, pas de coffre. Commence par un distributeur.' : room < 1 ? 'Coffre plein. Un autre business ajoutera de la place.' : game.control ? 'Ce que tu déposes échappe aux contrôles et aux gels.' : 'Ce que tu déposes est sauvé, mais bloqué jusqu’à la fin.'}</p>
      </section>
      {R.realTime && (
        <section>
          <h2>Chantiers, {me.works.length} sur {slots}</h2>
          {me.works.length ? <ul className="works">
            {me.works.map((w, i) => <li key={i}><p><b>{businessSpec(game, w.id).name}{w.site !== null && ' : travaux'}</b><span>{last(w.endsAt - game.t)}</span></p>
              <div className="gauge"><i style={{ width: `${((game.t - w.startsAt) / (w.endsAt - w.startsAt)) * 100}%` }} /></div></li>)}
          </ul> : <p className="quiet">Aucun chantier. Ils avancent même quand l’appli est fermée, et plus vite si tu fais des petits boulots.</p>}
          {R.slots.more.some((n) => me.sites.length < n) && <p className="quiet">Un chantier de plus à {R.slots.more.find((n) => me.sites.length < n)} business ouverts.</p>}
        </section>
      )}
      <section>
        <h2>Business</h2>
        <p className="quiet">Tu gagnes <b>{euros(dailyIncome(game, me))}</b> par jour. Réputation {Math.round(me.reputation)} sur 100 : {Math.abs(effect) < 0.005 ? 'aucun effet sur tes revenus' : `${percent(effect)} de clients`}.</p>
        <ul className="shops">
          {R.businesses.map((b) => {
            const cost = businessPrice(game, me, b.id);
            const owned = me.sites.filter((x) => x.id === b.id);
            const up = R.upgrade.max ? nextUpgrade(game, me, b.id) : -1;
            const level = up >= 0 ? me.sites[up].level : 0;
            const upCost = up >= 0 ? upgradePrice(game, b.id, level) : 0;
            const unit = businessIncome(game, b.id) * customerFactor(game, me);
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
              </li>
            );
          })}
        </ul>
        <p className="quiet">Chaque exemplaire coûte {Math.round(R.businessPriceGrowth * 100)} % du prix de base de plus que le précédent.{R.upgrade.max > 0 && ` Une amélioration ajoute ${Math.round((levelFactor(game, 1) - 1) * 100)} % de revenu et de coffre, ${R.upgrade.max} fois au plus.`}</p>
      </section>
    </>
  );
}
