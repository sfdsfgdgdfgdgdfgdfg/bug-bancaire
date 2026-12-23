import { useState } from 'react';
import { BALANCE } from '../config/balance';
import { businessPrice, businessSpec, clock, cryptoSpec, HUMAN, type Action, type Bug, type GameState } from '../engine';
import { euros, signed } from './format';

/**
 * Les vrais bugs tutoient, ont un ticket « BUG » et ne connaissent pas leur heure de fin.
 * Un piège se trahit par un seul de ces trois détails.
 */
export function bugText(game: GameState, bug: Bug) {
  const me = game.players[HUMAN];
  const vous = bug.trap && bug.hint === 'vous';
  const full = businessPrice(me, bug.business);
  const other = game.players[bug.swapWith[HUMAN]];
  const name = businessSpec(bug.business).name;
  const body = {
    prix: vous ? `${name} à ${euros(full * BALANCE.bugs.discount)} au lieu de ${euros(full)}. Profitez-en.` : `${name} à ${euros(full * BALANCE.bugs.discount)} au lieu de ${euros(full)}. Profites-en.`,
    double: vous ? 'Votre prochaine vente est payée deux fois. Choisissez une crypto.' : 'Ta prochaine vente est payée deux fois. Choisis une crypto.',
    echange: vous ? `Votre solde peut être échangé avec celui de ${other.name}.` : `Ton solde peut être échangé avec celui de ${other.name}.`,
  }[bug.kind];
  const title = { prix: 'Prix cassé', double: 'Vente payée double', echange: 'Soldes inversés' }[bug.kind];
  return {
    title, body,
    ticket: `${bug.trap && bug.hint === 'ticket' ? 'CTL' : 'BUG'}-${bug.ticket}`,
    end: bug.trap && bug.hint === 'horaire' ? `Fin prévue à ${clock(bug.endsAt).label}` : 'Fin inconnue',
  };
}

export function BugAlert({ game, bug, act }: { game: GameState; bug: Bug; act: (a: Action) => boolean }) {
  const [hidden, setHidden] = useState(false);
  const me = game.players[HUMAN];
  if (hidden || bug.exploitedBy.includes(HUMAN)) return null;
  const t = bugText(game, bug);
  const max = BALANCE.bugs;
  const other = game.players[bug.swapWith[HUMAN]];
  const gain = Math.max(-max.swapMaxGain, Math.min(max.swapMaxGain, other.cash - me.cash));
  const cost = businessPrice(me, bug.business) * max.discount;
  const owned = game.cryptos.filter((c) => me.crypto[c.id]);
  const go = (crypto?: string) => act({ type: 'exploitBug', crypto });
  return (
    <aside className="bug" role="alertdialog" aria-label="Bug en cours">
      <header><h2 data-text={t.title}>{t.title}</h2><button onClick={() => setHidden(true)}>Ignorer</button></header>
      <p>{t.body}</p>
      {bug.kind === 'echange' && <p className="swap">Toi {euros(me.cash)}, {other.name} {euros(other.cash)}. Effet : <b>{signed(gain)}</b></p>}
      <div className="choices">
        {bug.kind === 'double'
          ? owned.length ? owned.map((c) => <button key={c.id} onClick={() => go(c.id)}>{cryptoSpec(c.id).name}<small>bonus {euros(Math.min(max.doubleMaxBonus, me.crypto[c.id].qty * c.price))}</small></button>) : <p>Tu n’as aucune crypto à vendre.</p>
          : <button disabled={bug.kind === 'prix' && me.cash < cost} onClick={() => go()}>{bug.kind === 'prix' ? (me.cash < cost ? `Il faut ${euros(cost)}` : 'Acheter à ce prix') : 'Échanger'}</button>}
      </div>
      <footer><span>Ticket {t.ticket}</span><span>{t.end}</span><span>Suspicion +{BALANCE.suspicion.bug}</span></footer>
    </aside>
  );
}
