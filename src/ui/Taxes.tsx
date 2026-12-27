import { useState } from 'react';
import { rules } from '../config/balance';
import { fraudRisk, HUMAN, taxDue, type Action, type GameState } from '../engine';
import { AdOffer } from './Ads';
import { euros, span } from './format';

export function Taxes({ game, act, frozen }: { game: GameState; act: (a: Action) => boolean; frozen: boolean }) {
  const [cheat, setCheat] = useState(false);
  const me = game.players[HUMAN];
  const R = rules(game);
  const T = R.tax;
  const { bill, debt, last, nextAt } = game.tax;
  const time = (t: number) => span(Math.max(0, t) * R.tickSeconds);
  const low = bill ? Math.round(bill.amount * T.fraudPart) : 0;
  return (
    <section className="taxes">
      <h2>{bill && <i className="dot" aria-hidden="true" />}Impôts{bill && ' à payer'}</h2>
      {bill ? <>
        <p className="big">{euros(bill.amount)}</p>
        <p>À payer dans {time(bill.due - game.t)}. Après, la banque se sert et ajoute {Math.round(T.late * 100)} %.</p>
        <button className="primary wide" disabled={frozen || me.cash < bill.amount} onClick={() => act({ type: 'tax', fraud: false })}>{me.cash < bill.amount ? `Il manque ${euros(Math.ceil(bill.amount - me.cash))} sur le compte` : 'Payer'}</button>
        <AdOffer place="impots" />
        {!cheat ? <button className="link" onClick={() => setCheat(true)}>Mentir sur ta déclaration</button> : <>
          <p>Tu paies {euros(low)} au lieu de {euros(bill.amount)}. {Math.round(fraudRisk(game, me) * 100)} % de risques d’être pris : {euros(bill.amount * T.fine)} d’amende et suspicion +{T.caughtSuspicion}.</p>
          <div className="duo"><button onClick={() => setCheat(false)}>Rester honnête</button><button className="danger" disabled={frozen || me.cash < low} onClick={() => { if (act({ type: 'tax', fraud: true })) setCheat(false); }}>Frauder</button></div></>}
      </> : <>
        <p>Prochain avis dans {time(nextAt - game.t)}, environ <b>{euros(taxDue(game, me) + debt)}</b> pour l’instant.</p>
        <p className="quiet">Un avis par vrai jour, sur ce que tu as gagné. Plus tu gagnes, plus le taux monte : {T.brackets.map(([, r]) => `${Math.round(r * 100)} %`).join(', ')}.{last && ` Dernier avis : ${last.text.toLowerCase()}, ${euros(last.paid)}.`}</p>
      </>}
    </section>
  );
}
