import { BALANCE } from '../config/balance';
import { businessIncome, businessPrice, customerFactor, dailyIncome, HUMAN, vaultCapacity, vaultRoom, type Action, type GameState } from '../engine';
import { euros, percent } from './format';
import { BusinessArt } from './icons';

export function Empire({ game, act, frozen }: { game: GameState; act: (a: Action) => boolean; frozen: boolean }) {
  const me = game.players[HUMAN];
  const cap = vaultCapacity(me);
  const room = vaultRoom(me);
  const max = Math.min(room, me.cash);
  const effect = customerFactor(me) - 1;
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
        <p>{!cap ? 'Pas de business, pas de coffre. Achète ton premier distributeur.' : room < 1 ? 'Coffre plein. Un autre business ajoutera de la place.' : 'Ce que tu déposes est sauvé, mais bloqué jusqu’à dimanche.'}</p>
      </section>
      <section>
        <h2>Business</h2>
        <p className="quiet">Tu gagnes <b>{euros(dailyIncome(game, me))}</b> par jour. Réputation {Math.round(me.reputation)} sur 100 : {Math.abs(effect) < 0.005 ? 'aucun effet sur' : percent(effect)} {Math.abs(effect) < 0.005 ? 'tes revenus' : 'de clients'}.</p>
        <ul className="shops">
          {BALANCE.businesses.map((b) => {
            const cost = businessPrice(me, b.id);
            return (
              <li key={b.id}>
                <BusinessArt id={b.id} />
                <div>
                  <h3>{b.name}{me.businesses[b.id] > 0 && <span>× {me.businesses[b.id]}</span>}</h3>
                  <p>{euros(businessIncome(game, b.id) * customerFactor(me))} par jour{b.marketLinked ? ', selon le marché' : ''}</p>
                  <p>Coffre +{euros(b.capacity)}</p>
                </div>
                <button className="primary" disabled={frozen || me.cash < cost} onClick={() => act({ type: 'buyBusiness', business: b.id })} aria-label={`Acheter ${b.name} pour ${euros(cost)}`}>{euros(cost)}</button>
              </li>
            );
          })}
        </ul>
        <p className="quiet">Chaque exemplaire coûte {Math.round(BALANCE.businessPriceGrowth * 100)} % du prix de base de plus que le précédent.</p>
      </section>
    </>
  );
}
