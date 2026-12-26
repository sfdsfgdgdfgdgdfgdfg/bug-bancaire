import { useState } from 'react';
import { estateCount, estateIncome, HUMAN, nextProperty, PROPERTIES, propertyIncome, propertyUpgradeIncome, propertyUpgradePrice, type Action, type GameState } from '../engine';
import { euros, signed } from './format';
import { PropertyArt } from './PropertyArt';

type Props = { game: GameState; act: (a: Action) => boolean; frozen: boolean };
/** Barre d'argent : combien il manque avant de pouvoir acheter. */
const Missing = ({ cash, price }: { cash: number; price: number }) => <><div className="gauge"><i style={{ width: `${Math.min(100, (cash / price) * 100)}%` }} /></div><p className="quiet">{cash >= price ? 'Tu as assez.' : `Il te manque ${euros(Math.ceil(price - cash))}`}</p></>;

export function Estate({ game, act, frozen, open }: Props & { open: (id: string) => void }) {
  const me = game.players[HUMAN];
  const next = nextProperty(me);
  return (
    <>
      <section className="estate-top">
        <p className="big">{euros(estateIncome(game, me))}<small> par jour</small></p>
        <p>{estateCount(me)} bien{estateCount(me) > 1 && 's'} sur {PROPERTIES.length}</p>
      </section>
      {next && (
        <section className="next-home">
          <h2>Ton prochain bien : {next.name.toLowerCase()}</h2>
          <Missing cash={me.cash} price={next.price} />
          <button className="primary wide" disabled={frozen || me.cash < next.price} onClick={() => act({ type: 'property', id: next.id })}>Acheter pour {euros(next.price)}<small>{signed(propertyIncome(game, next))} par jour</small></button>
        </section>
      )}
      <ul className="firms homes">
        {PROPERTIES.map((x) => {
          const mine = me.estate[x.id];
          const far = !mine && me.cash < x.price;
          return (
            <li key={x.id} className={far ? 'far' : ''}><button className="firm" onClick={() => open(x.id)}>
              <PropertyArt id={x.id} upgrades={mine} />
              <span><b>{x.name}</b><small>{signed(propertyIncome(game, x, mine))} par jour</small></span>
              <em>{mine ? <small className="owned">{mine.length === x.upgrades.length ? 'Complet' : `${mine.length} sur ${x.upgrades.length}`}</small> : euros(x.price)}</em>
            </button></li>
          );
        })}
      </ul>
    </>
  );
}

export function PropertyPage({ game, act, frozen, id, back }: Props & { id: string; back: () => void }) {
  const me = game.players[HUMAN];
  const x = PROPERTIES.find((y) => y.id === id)!;
  const mine = me.estate[id];
  // La dernière amélioration posée rebondit une fois sur le dessin.
  const [fresh, setFresh] = useState(0);
  const buy = (upgrade?: string) => { if (act({ type: 'property', id, upgrade })) setFresh((n) => n + 1); };
  return (
    <>
      <button className="back" onClick={back}>‹ Immobilier</button>
      <div className="homehero" key={fresh} data-fresh={fresh > 0}><PropertyArt id={id} upgrades={mine} /></div>
      <div className="firmtitle"><div><h1>{x.name}</h1><p>{mine ? 'À toi' : euros(x.price)}</p></div><p><b>{signed(propertyIncome(game, x, mine))}</b><small>par jour</small></p></div>
      {!mine && <section><Missing cash={me.cash} price={x.price} /><button className="primary wide" disabled={frozen || me.cash < x.price} onClick={() => buy()}>Acheter pour {euros(x.price)}</button></section>}
      <section>
        <h2>Améliorations</h2>
        <ul className="ops">{x.upgrades.map(([u, name]) => { const price = propertyUpgradePrice(x, u); const done = mine?.includes(u); return (
          <li key={u}><span><b>{name}</b><small className={done ? 'up' : ''}>{signed(propertyUpgradeIncome(game, x, u))} par jour</small></span>
            {done ? <em>Installé</em> : <button className="primary" disabled={frozen || !mine || me.cash < price} aria-label={`${name} pour ${euros(price)}`} onClick={() => buy(u)}>{euros(price)}</button>}</li>); })}</ul>
        {!mine && <p className="quiet">Achète le bien pour pouvoir l’améliorer.</p>}
      </section>
    </>
  );
}
