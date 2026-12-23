import { rules } from '../config/balance';
import { choiceCost, eventContent, HUMAN, missionProgress, type Action, type Effect, type GameState, type Mission } from '../engine';
import { euros, signed, span } from './format';

type Props = { game: GameState; act: (a: Action) => boolean; frozen: boolean };

function describe(e: Effect, stake: number): string {
  const sign = (n: number) => (n > 0 ? `+${n}` : `−${-n}`);
  const parts = [
    e.cash && signed(e.cash * stake),
    e.suspicion && `suspicion ${sign(e.suspicion)}`,
    e.reputation && `réputation ${sign(e.reputation)}`,
    e.hype && `hype ${sign(e.hype)}`,
    e.boost && `revenus ${sign(Math.round((e.boost[0] - 1) * 100))} % pendant ${e.boost[1]} h`,
    e.rush && 'chantier terminé',
  ].filter(Boolean);
  return parts.join(', ') || 'rien';
}

const MISSIONS: Record<string, (n: number) => string> = {
  chantier: (n) => (n > 1 ? `Lance ${n} chantiers` : 'Lance un chantier'),
  ameliorer: () => 'Améliore un business',
  depot: (n) => `Mets ${euros(n)} au coffre`,
  gain: (n) => `Gagne ${euros(n)} en revendant`,
  trades: (n) => `Fais ${n} achats ou ventes de crypto`,
  diversifier: (n) => `Possède ${n} cryptos différentes`,
  coin: () => 'Lance ton coin',
  posts: (n) => `Publie ${n} posts pour ton coin`,
  choix: (n) => `Réponds à ${n} événements`,
  boulots: (n) => (n > 1 ? `Termine ${n} petits boulots` : 'Termine un petit boulot'),
  pourboires: (n) => `Récolte ${n} pourboires dans ta rue`,
  duel: () => 'Gagne un duel',
  niveau: () => 'Passe un niveau',
  objet: () => 'Trouve un nouvel objet',
  sage: () => 'Reste sage jusqu’à minuit',
};
const MONEY = new Set(['depot', 'gain']);
const prize = (m: Mission) => (m.reward.kind === 'cash' ? euros(m.reward.amount) : m.reward.kind === 'reputation' ? `Réputation +${m.reward.amount}` : `Suspicion −${-m.reward.amount}`);

export function Todo({ game, act, frozen }: Props) {
  const me = game.players[HUMAN];
  const R = rules(game);
  const c = game.control;
  return (
    <>
      {c && (
        <section className="vault">
          <h2>Palier {c.stage}</h2>
          <p className="big">{euros(c.goal)}</p>
          <div className="gauge"><i style={{ width: `${Math.min(100, (me.vault / c.goal) * 100)}%` }} /></div>
          <p>{me.vault >= c.goal ? 'Objectif atteint. ' : `Il manque ${euros(Math.ceil(c.goal - me.vault))} au coffre. `}Contrôle dans {span((c.nextAt - game.t) * R.tickSeconds)} : la banque prendra {R.control.seizure * 100} % de ce qui n’est pas à l’abri. Chaque palier passé ajoute {Math.round(R.control.bonus * 100)} % à tes revenus.</p>
        </section>
      )}
      <section>
        <h2>Événements</h2>
        {game.events.length ? (
          <ul className="events">
            {game.events.map((p) => {
              const e = eventContent(p.id);
              if (!e) return null;
              return (
                <li key={p.key}>
                  <header><span aria-hidden="true">{e.from}</span><h3>{e.title}</h3></header>
                  <p>{e.text}</p>
                  {e.choices.map((o, i) => {
                    const poor = choiceCost(o.outcomes, p.stake) > me.cash;
                    return (
                      <button key={o.label} disabled={frozen || poor} onClick={() => act({ type: 'choose', event: p.key, choice: i })}>
                        <b>{o.label}</b>
                        {o.outcomes.map((x) => <small key={x.text}>{o.outcomes.length > 1 && `${Math.round((x.p ?? 1) * 100)} % : `}{describe(x, p.stake)}</small>)}
                      </button>
                    );
                  })}
                </li>
              );
            })}
          </ul>
        ) : <p className="quiet">Rien pour l’instant. Le prochain événement arrive dans moins d’une heure.</p>}
      </section>
      <section>
        <h2>Missions</h2>
        <ul className="missions">
          {game.missions.map((m, i) => {
            const at = missionProgress(game, m);
            return (
              <li key={m.id} className={m.claimed ? 'claimed' : ''}>
                <div><b>{MISSIONS[m.id]?.(m.target) ?? m.id}</b>
                  <small>{m.claimed ? 'Récompense reçue' : m.id === 'sage' ? (me.shadyToday ? 'Raté pour aujourd’hui' : 'En bonne voie') : `${MONEY.has(m.id) ? euros(at) : Math.floor(at)} sur ${MONEY.has(m.id) ? euros(m.target) : m.target}`}</small>
                  <div className="gauge"><i style={{ width: `${(at / m.target) * 100}%` }} /></div></div>
                {m.done && !m.claimed ? <button className="primary" disabled={frozen} onClick={() => act({ type: 'claim', mission: i })}>Prendre {prize(m)}</button> : <em>{prize(m)}</em>}
              </li>
            );
          })}
        </ul>
        <p className="quiet">Une mission réussie est aussitôt remplacée. Les trois premières du jour paient plein tarif.</p>
      </section>
    </>
  );
}
