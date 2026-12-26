import { rules } from '../config/balance';
import { dailyIncome } from './selectors';
import { introDone } from './intro';
import type { GameState, Outcome, Player } from './types';

/** Honoraires de l'avocat : ils suivent les revenus, pour rester un vrai choix à tout moment. */
export const lawyerFee = (s: GameState, p: Player) => {
  const { lawyer } = rules(s).suspicion;
  return Math.round(Math.max(lawyer.min, dailyIncome(s, p) * lawyer.share) / 10) * 10;
};
/** Battements avant que l'avocat soit de nouveau libre. */
export const lawyerWait = (s: GameState) => Math.max(0, (s.lawyerAt ?? -1e9) + rules(s).suspicion.lawyer.wait - s.t);

export function lawyerAction(s: GameState, p: Player): Outcome {
  const fee = lawyerFee(s, p);
  if (p.suspicion < 1) return { ok: false, message: 'La banque n’a rien contre toi.' };
  if (lawyerWait(s)) return { ok: false, message: 'Ton avocat est encore occupé.' };
  if (p.cash + 1e-6 < fee) return { ok: false, message: `Il te faut ${fee.toLocaleString('fr-FR')} € sur le compte.` };
  p.cash = Math.max(0, p.cash - fee);
  s.lawyerAt = s.t;
  introDone(s, 'avocat');
  const before = p.suspicion;
  p.suspicion = Math.max(0, p.suspicion - rules(s).suspicion.lawyer.drop);
  return { ok: true, tone: 'good', message: `Dossier classé. Suspicion −${Math.round(before - p.suspicion)}.` };
}
