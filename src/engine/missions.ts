import { rules } from '../config/balance';
import { changeReputation, recordMove } from './actions';
import { stakeFor } from './events';
import { rand } from './rng';
import { coinOf, vaultRoom } from './selectors';
import { HUMAN } from './state';
import type { GameState, Mission, Outcome, Player } from './types';

interface Spec {
  id: string;
  /** Compteur qui ne fait que monter. La progression est l'écart depuis l'arrivée de la mission. */
  metric: (s: GameState, p: Player) => number;
  target: (s: GameState, p: Player) => number;
  /** Vrai : on lit la valeur du moment au lieu de l'écart. */
  absolute?: boolean;
  when?: (s: GameState, p: Player) => boolean;
}

const SPECS: Spec[] = [
  { id: 'chantier', metric: (_, p) => p.stats.built + p.stats.upgraded + p.works.length, target: (_, p) => (p.sites.length > 2 ? 2 : 1) },
  { id: 'ameliorer', metric: (_, p) => p.stats.upgraded + p.works.filter((w) => w.site !== null).length, target: () => 1, when: (_, p) => p.sites.length > 1 },
  { id: 'depot', metric: (_, p) => p.stats.deposited, target: (s, p) => stakeFor(s, p) * 3, when: (s, p) => vaultRoom(s, p) >= stakeFor(s, p) * 4 },
  { id: 'gain', metric: (_, p) => p.stats.tradeGain, target: (s, p) => stakeFor(s, p) },
  { id: 'trades', metric: (_, p) => p.stats.trades, target: () => 6 },
  { id: 'diversifier', metric: (_, p) => Object.keys(p.crypto).length, target: () => 3, absolute: true, when: (_, p) => Object.keys(p.crypto).length < 3 },
  { id: 'coin', metric: (s) => (coinOf(s, HUMAN) ? 1 : 0), target: () => 1, absolute: true, when: (s, p) => !coinOf(s, HUMAN) && p.cash > 400 },
  { id: 'posts', metric: (_, p) => p.stats.posts, target: () => 2, when: (s) => !!coinOf(s, HUMAN) },
  { id: 'choix', metric: (_, p) => p.stats.choices, target: () => 2 },
  { id: 'sage', metric: () => 0, target: () => 1 },
];

const specOf = (id: string) => SPECS.find((x) => x.id === id)!;

export function missionProgress(s: GameState, m: Mission): number {
  if (m.done) return m.target;
  const spec = specOf(m.id);
  const value = spec.metric(s, s.players[HUMAN]);
  return Math.max(0, Math.min(m.target, spec.absolute ? value : value - m.base));
}

function deal(s: GameState): void {
  const p = s.players[HUMAN];
  const M = rules(s).missions;
  const pool = SPECS.filter((x) => (x.when?.(s, p) ?? true) && !s.missions.some((m) => m.id === x.id));
  const list: Mission[] = [];
  for (let i = 0; i < M.perDay && pool.length; i++) {
    const [spec] = pool.splice(Math.floor(rand(s.rng, 'actions') * pool.length), 1);
    // Deux récompenses en argent et une en image, pour que chaque journée serve tous les styles.
    const kind = i < 2 ? 'cash' : p.suspicion >= 15 ? 'suspicion' : 'reputation';
    const amount = kind === 'cash' ? Math.round((stakeFor(s, p) * M.reward) / 10) * 10 : kind === 'suspicion' ? M.suspicion : M.reputation;
    list.push({ id: spec.id, target: spec.target(s, p), base: spec.metric(s, p), reward: { kind, amount }, done: false, claimed: false });
  }
  s.missions = list;
}

export function missionsTick(s: GameState): void {
  if (!s.missions.length) deal(s);
  for (const m of s.missions) if (!m.done && missionProgress(s, m) >= m.target - 1e-6) m.done = true;
}

function reward(s: GameState, p: Player, m: Mission): void {
  m.claimed = true;
  p.stats.missions++;
  if (m.reward.kind === 'cash') { p.cash += m.reward.amount; recordMove(s, p, 'Récompense de mission', m.reward.amount); }
  else if (m.reward.kind === 'reputation') changeReputation(p, m.reward.amount);
  else p.suspicion = Math.max(0, p.suspicion + m.reward.amount);
}

/** À minuit : la mission « journée sage » est jugée, les récompenses oubliées sont versées, trois missions arrivent. */
export function missionsMidnight(s: GameState): void {
  const p = s.players[HUMAN];
  if (p.bot) return;
  for (const m of s.missions) {
    if (m.id === 'sage' && !p.shadyToday) m.done = true;
    if (m.done && !m.claimed) reward(s, p, m);
  }
  deal(s);
}

export function claimMission(s: GameState, p: Player, index: number): Outcome {
  const m = s.missions[index];
  if (!m?.done || m.claimed) return { ok: false, message: 'Mission pas encore terminée.' };
  reward(s, p, m);
  const { kind, amount } = m.reward;
  return { ok: true, tone: 'good', message: kind === 'cash' ? `Mission réussie : +${amount.toLocaleString('fr-FR')} €.` : kind === 'reputation' ? `Mission réussie : réputation +${amount}.` : `Mission réussie : suspicion ${amount}.` };
}
