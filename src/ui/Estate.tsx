import { useState } from 'react';
import { rules } from '../config/balance';
import {
  bonusOf, estateCount, estateIncome, FAMILIES, familyOf, familyOwned, HUMAN, nextProperty, ownedIncome, PROPERTIES, propertyIncome, propertyUpgradeIncome, propertyUpgradePrice, REQUESTS, requestPay, workKey,
  type Action, type GameState, type Outcome, type PropertySpec,
} from '../engine';
import { randomJob, type Session } from './Arcade';
import { euros, signed, span } from './format';
import { PropertyArt } from './PropertyArt';

type Props = { game: GameState; act: (a: Action) => boolean; quiet: (a: Action) => Outcome | null; frozen: boolean };
/** Barre d'argent : combien il manque avant de pouvoir acheter. */
const Missing = ({ cash, price }: { cash: number; price: number }) => cash >= price ? null : <><div className="gauge"><i style={{ width: `${Math.min(100, (cash / price) * 100)}%` }} /></div><p className="quiet">Il te manque {euros(Math.ceil(price - cash))}</p></>;

/** La prime à ramasser sur un bien : elle se remplit toute seule, un appui l'encaisse. */
function Bonus({ game, quiet, frozen, x }: Omit<Props, 'act'> & { x: PropertySpec }) {
  const { now, max } = bonusOf(game, game.players[HUMAN], x);
  const [pop, setPop] = useState<{ id: number; text: string } | null>(null);
  const full = now >= max * 0.99;
  const take = () => { const r = quiet({ type: 'collect', id: x.id }); if (r?.ok) setPop({ id: Date.now(), text: r.message }); };
  return (
    <div className="bonus">
      <button className={full ? 'full' : ''} disabled={frozen || now < Math.max(1, max * 0.1)} onClick={take} aria-label={`Ramasser la prime, ${x.name}`}><i style={{ width: `${max ? (now / max) * 100 : 0}%` }} /><span>{now < Math.max(1, max * 0.1) ? 'Ça se remplit' : `Ramasser ${euros(now)}`}</span></button>
      {pop && <b key={pop.id} className="popup" aria-hidden="true">{pop.text}</b>}
    </div>
  );
}

export function Estate({ game, act, quiet, frozen, open }: Props & { open: (id: string) => void }) {
  const me = game.players[HUMAN];
  const R = rules(game);
  const next = nextProperty(me);
  const mine = PROPERTIES.filter((x) => me.estate[x.id]);
  const wanted = game.request && PROPERTIES.find((x) => x.id === game.request!.id);
  return (
    <>
      <section className="estate-top">
        <p className="big">{euros(estateIncome(game, me))}<small> par jour</small></p>
        <p>{estateCount(me)} bien{estateCount(me) > 1 && 's'} sur {PROPERTIES.length}</p>
      </section>
      {wanted && me.estate[wanted.id] && (
        <section className="request">
          <PropertyArt id={wanted.id} upgrades={me.estate[wanted.id]} />
          <div><small>On demande ton bien : {wanted.name.toLowerCase()}</small><h2>{REQUESTS[wanted.id]}</h2></div>
          <div className="duo">
            <button disabled={frozen} onClick={() => act({ type: 'request', choice: 'safe' })}>Accepter<small>+{euros(requestPay(game, me, wanted, false))}</small></button>
            <button className="primary" disabled={frozen} onClick={() => act({ type: 'request', choice: 'bold' })}>Négocier<small>+{euros(requestPay(game, me, wanted, true))}, une chance sur deux</small></button>
          </div>
          <p className="quiet">Encore {span((game.request!.until - game.t) * R.tickSeconds)}. Sans réponse, tu ne perds rien.</p>
        </section>
      )}
      {mine.length > 0 && (
        <section>
          <h2>Tes biens</h2>
          <p className="quiet">Les loyers tombent tout seuls. Passe ramasser les primes en plus.</p>
          <ul className="mine">{[...mine].reverse().map((x) => (
            <li key={x.id}>
              <button className="tile" onClick={() => open(x.id)}><PropertyArt id={x.id} upgrades={me.estate[x.id]} /><b>{x.name}</b><small>{signed(ownedIncome(game, me, x))} par jour</small></button>
              <Bonus game={game} quiet={quiet} frozen={frozen} x={x} />
            </li>))}</ul>
        </section>
      )}
      {next && (
        <section className="next-home">
          <h2>Ton prochain bien : {next.name.toLowerCase()}</h2>
          <Missing cash={me.cash} price={next.price} />
          <button className="primary wide" disabled={frozen || me.cash < next.price} onClick={() => act({ type: 'property', id: next.id })}>Acheter pour {euros(next.price)}<small>{signed(propertyIncome(game, next))} par jour</small></button>
        </section>
      )}
      {FAMILIES.map((name, f) => { const n = familyOwned(me, f); return (
        <section key={name} className="family">
          <h2>{name}</h2>
          <p className={n === 4 ? 'up' : 'quiet'}>{n === 4 ? `Complet : revenus +${Math.round(R.homes.family * 100)} %` : `${n} sur 4. Au complet, leurs revenus font +${Math.round(R.homes.family * 100)} %.`}</p>
          <ul className="firms homes">{PROPERTIES.slice(f * 4, f * 4 + 4).map((x) => { const own = me.estate[x.id]; return (
            <li key={x.id} className={!own && me.cash < x.price ? 'far' : ''}><button className="firm" onClick={() => open(x.id)}>
              <PropertyArt id={x.id} upgrades={own} />
              <span><b>{x.name}</b><small>{signed(own ? ownedIncome(game, me, x) : propertyIncome(game, x))} par jour</small></span>
              <em>{own ? <small className="owned">{own.length === x.upgrades.length ? 'Complet' : `${own.length} sur ${x.upgrades.length}`}</small> : euros(x.price)}</em>
            </button></li>); })}</ul>
        </section>); })}
    </>
  );
}

export function PropertyPage({ game, act, quiet, frozen, play, id, back }: Props & { play: (s: Session) => void; id: string; back: () => void }) {
  const me = game.players[HUMAN];
  const R = rules(game).homes;
  const x = PROPERTIES.find((y) => y.id === id)!;
  const mine = me.estate[id];
  // La dernière amélioration posée rebondit une fois sur le dessin.
  const [fresh, setFresh] = useState(0);
  // Un seul bouton jaune : la première amélioration que l'on peut payer.
  const first = mine && x.upgrades.find(([u]) => !mine.includes(u) && me.cash >= propertyUpgradePrice(x, u, me.handwork[workKey(id, u)] ?? 0))?.[0];
  const buy = (upgrade?: string) => { if (act({ type: 'property', id, upgrade })) setFresh((n) => n + 1); };
  return (
    <>
      <button className="back" onClick={back}>‹ Immobilier</button>
      <div className="homehero" key={fresh} data-fresh={fresh > 0}><PropertyArt id={id} upgrades={mine} /></div>
      <div className="firmtitle"><div><h1>{x.name}</h1><p>{mine ? 'À toi' : euros(x.price)}</p></div><p><b>{signed(mine ? ownedIncome(game, me, x) : propertyIncome(game, x))}</b><small>par jour</small></p></div>
      {mine ? <Bonus game={game} quiet={quiet} frozen={frozen} x={x} /> : <section><Missing cash={me.cash} price={x.price} /><button className="primary wide" disabled={frozen || me.cash < x.price} onClick={() => buy()}>Acheter pour {euros(x.price)}</button></section>}
      <section>
        <h2>Améliorations</h2>
        <p className="quiet">{mine ? `Fais les travaux toi-même : jusqu’à −${Math.round(R.handwork * 100)} % sur le prix, un seul essai par amélioration.` : 'Achète le bien pour pouvoir l’améliorer.'}</p>
        <ul className="ops">{x.upgrades.map(([u, name]) => {
          const off = me.handwork[workKey(id, u)]; const price = propertyUpgradePrice(x, u, off ?? 0); const done = mine?.includes(u);
          return (
            <li key={u}><span><b>{name}</b><small className={done ? 'up' : ''}>{signed(propertyUpgradeIncome(game, x, u))} par jour{!done && !!off && `, −${Math.round(off * 100)} %`}</small></span>
              {done ? <em>Installé</em> : <div className="build">
                {mine && off === undefined && <button disabled={frozen} aria-label={`Faire les travaux : ${name}`} onClick={() => play({ kind: 'task', job: randomJob(game), title: `Travaux : ${name}`, once: true, send: (score) => ({ type: 'handwork', id, upgrade: u, score }) })}>Bricoler</button>}
                <button className={u === first ? 'primary' : ''} disabled={frozen || !mine || me.cash < price} aria-label={`${name} pour ${euros(price)}`} onClick={() => buy(u)}>{euros(price)}</button></div>}
            </li>);
        })}</ul>
      </section>
      <p className="quiet">Famille : {FAMILIES[familyOf(id)]}, {familyOwned(me, familyOf(id))} sur 4.</p>
    </>
  );
}
