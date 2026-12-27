import { choiceCost, eventContent, HUMAN, missionProgress, type Action, type Effect, type GameState, type Mission } from '../engine';
import { euros, signed } from './format';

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
  return parts.join(', ') || 'sans effet';
}

const MISSIONS: Record<string, (n: number) => string> = {
  chantier: (n) => (n > 1 ? `Lance ${n} chantiers` : 'Lance un chantier'),
  ameliorer: () => 'Améliore une boutique',
  depot: (n) => `Mets ${euros(n)} au coffre`,
  gain: (n) => `Gagne ${euros(n)} en revendant`,
  trades: (n) => `Fais ${n} achats ou ventes de crypto`,
  diversifier: (n) => `Possède ${n} cryptos ou actions différentes`,
  coin: () => 'Lance ton coin',
  posts: (n) => `Publie ${n} posts pour ton coin`,
  choix: (n) => `Réponds à ${n} événements`,
  boulots: (n) => (n > 1 ? `Termine ${n} petits boulots` : 'Termine un petit boulot'),
  pourboires: (n) => `Récolte ${n} pourboires dans ta rue`,
  duel: () => 'Gagne un duel',
  niveau: () => 'Passe un niveau',
  objet: () => 'Trouve un nouvel objet',
  gerer: (n) => `Règle ${n} stocks ou pannes`,
  contrat: (n) => (n > 1 ? `Réussis ${n} opérations dans tes sociétés` : 'Réussis une opération dans une société'),
  sage: () => 'Aucune triche jusqu’à minuit',
};
const MONEY = new Set(['depot', 'gain']);
const prize = (m: Mission) => (m.reward.kind === 'cash' ? euros(m.reward.amount) : m.reward.kind === 'reputation' ? `Réputation +${m.reward.amount}` : `Suspicion −${-m.reward.amount}`);

/** Une décision à prendre, avec les effets de chaque choix. */
export function EventCard({ game, act, frozen, id, done }: Props & { id: number | string; done: () => void }) {
  const p = game.events.find((x) => x.key === id);
  const e = p && eventContent(p.id);
  if (!p || !e) return null;
  return (
    <div className="event">
      <p>{e.text}</p>
      {e.choices.map((o, i) => (
        <button key={o.label} disabled={frozen || choiceCost(o.outcomes, p.stake) > game.players[HUMAN].cash} onClick={() => { if (act({ type: 'choose', event: p.key, choice: i })) done(); }}>
          <b>{o.label}</b>
          {o.outcomes.map((x) => <small key={x.text}>{o.outcomes.length > 1 && `${Math.round((x.p ?? 1) * 100)} % : `}{describe(x, p.stake)}</small>)}
        </button>
      ))}
    </div>
  );
}

export const missionName = (m: Mission) => MISSIONS[m.id]?.(m.target) ?? m.id;
export { prize as missionPrize };

export function Missions({ game, act, frozen }: Props) {
  const me = game.players[HUMAN];
  return (
    <ul className="missions">
      {game.missions.map((m, i) => {
        const at = missionProgress(game, m);
        return (
          <li key={m.id} className={m.claimed ? 'claimed' : ''}>
            <div><b>{m.done && !m.claimed && <i className="dot" aria-hidden="true" />}{missionName(m)}</b>
              <small>{m.claimed ? 'Récompense reçue' : m.id === 'sage' ? (me.shadyToday ? 'Raté pour aujourd’hui' : 'En bonne voie') : `${MONEY.has(m.id) ? euros(at) : Math.floor(at)} sur ${MONEY.has(m.id) ? euros(m.target) : m.target}`}</small>
              <div className="gauge"><i style={{ width: `${(at / m.target) * 100}%` }} /></div></div>
            {m.done && !m.claimed ? <button className="primary" disabled={frozen} onClick={() => act({ type: 'claim', mission: i })}>Prendre {prize(m)}</button> : <em>{prize(m)}</em>}
          </li>
        );
      })}
    </ul>
  );
}
