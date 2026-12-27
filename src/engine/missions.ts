import { rules } from '../config/balance';
import { changeReputation, recordMove } from './actions';
import { stakeFor } from './events';
import { rand } from './rng';
import { levelOf } from './levels';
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
  /** Mission de crypto ou de coin : il faut que le marché soit ouvert. */
  market?: boolean;
}

const SPECS: Spec[] = [
  { id: 'chantier', metric: (_, p) => p.stats.built + p.stats.upgraded + p.works.length, target: (_, p) => (p.sites.length > 2 ? 2 : 1) },
  { id: 'ameliorer', metric: (_, p) => p.stats.upgraded + p.works.filter((w) => w.site !== null).length, target: () => 1, when: (_, p) => p.sites.length > 1 },
  { id: 'depot', metric: (_, p) => p.stats.deposited, target: (s, p) => stakeFor(s, p) * 3, when: (s, p) => vaultRoom(s, p) >= stakeFor(s, p) * 4 },
  { id: 'gain', market: true, metric: (_, p) => p.stats.tradeGain, target: (s, p) => stakeFor(s, p) },
  { id: 'trades', market: true, metric: (_, p) => p.stats.trades, target: () => 6 },
  { id: 'diversifier', market: true, metric: (_, p) => Object.keys(p.crypto).length, target: () => 3, absolute: true, when: (_, p) => Object.keys(p.crypto).length < 3 },
  { id: 'coin', market: true, metric: (s) => (coinOf(s, HUMAN) ? 1 : 0), target: () => 1, absolute: true, when: (s, p) => !coinOf(s, HUMAN) && p.cash > 400 },
  { id: 'posts', market: true, metric: (_, p) => p.stats.posts, target: () => 2, when: (s) => coinOf(s, HUMAN)?.dumped === false },
  { id: 'choix', metric: (_, p) => p.stats.choices, target: () => 2 },
  { id: 'boulots', metric: (_, p) => p.stats.jobs, target: (_, p) => (p.stats.jobs > 5 ? 3 : 1) },
  { id: 'pourboires', metric: (_, p) => p.stats.tips, target: (_, p) => (p.stats.tips > 60 ? 60 : 20) },
  { id: 'duel', metric: (_, p) => p.stats.duels, target: () => 1 },
  { id: 'niveau', metric: (s, p) => levelOf(s, p), target: () => 1 },
  { id: 'objet', metric: (_, p) => Object.keys(p.items).length, target: () => 1, when: (_, p) => Object.keys(p.items).length < 30 },
  { id: 'gerer', metric: (_, p) => p.stats.managed ?? 0, target: () => 2, when: (_, p) => p.sites.length > 1 },
  { id: 'contrat', metric: (_, p) => p.stats.contracts ?? 0, target: () => 3, when: (_, p) => p.companies.length > 0 },
  { id: 'sage', metric: () => 0, target: () => 1 },
];

const specOf = (id: string) => SPECS.find((x) => x.id === id)!;

export function missionProgress(s: GameState, m: Mission): number {
  if (m.done) return m.target;
  const spec = specOf(m.id);
  const value = spec.metric(s, s.players[HUMAN]);
  return Math.max(0, Math.min(m.target, spec.absolute ? value : value - m.base));
}

function draw(s: GameState, slot: number): Mission | null {
  const p = s.players[HUMAN];
  const M = rules(s).missions;
  const pool = SPECS.filter((x) => (x.when?.(s, p) ?? true) && (!x.market || s.open.includes('marche')) && !s.missions.some((m) => m.id === x.id));
  if (!pool.length) return null;
  const spec = pool[Math.floor(rand(s.rng, 'actions') * pool.length)];
  // Deux récompenses en argent et une en image, pour servir tous les styles.
  const kind = slot < 2 ? 'cash' : p.suspicion >= 15 ? 'suspicion' : 'reputation';
  const full = s.today.missions < M.fullPerDay;
  const amount = kind === 'cash' ? Math.max(10, Math.round((stakeFor(s, p) * M.reward * (full ? 1 : rules(s).life.tiredRate)) / 10) * 10) : kind === 'suspicion' ? M.suspicion : M.reputation;
  return { id: spec.id, target: spec.target(s, p), base: spec.metric(s, p), reward: { kind, amount }, done: false, claimed: false };
}

export function missionsTick(s: GameState): void {
  while (s.missions.length < rules(s).missions.perDay) {
    const m = draw(s, s.missions.length);
    if (!m) break;
    s.missions.push(m);
  }
  for (const m of s.missions) if (!m.done && missionProgress(s, m) >= m.target - 1e-6) m.done = true;
}

function reward(s: GameState, p: Player, m: Mission): void {
  m.claimed = true;
  p.stats.missions++;
  p.xp += rules(s).life.xp.mission;
  s.today.missions++;
  if (m.reward.kind === 'cash') { p.cash += m.reward.amount; recordMove(s, p, 'Récompense de mission', m.reward.amount); }
  else if (m.reward.kind === 'reputation') changeReputation(p, m.reward.amount);
  else p.suspicion = Math.max(0, p.suspicion + m.reward.amount);
}

/** À minuit : la mission « journée sage » est jugée, les récompenses oubliées sont versées et leurs places libérées. */
export function missionsMidnight(s: GameState): void {
  const p = s.players[HUMAN];
  if (p.bot) return;
  for (const m of s.missions) {
    if (m.id === 'sage' && !p.shadyToday) m.done = true;
    if (m.done && !m.claimed) reward(s, p, m);
  }
  s.missions = s.missions.filter((m) => !m.claimed && m.id !== 'sage');
}

export function claimMission(s: GameState, p: Player, index: number): Outcome {
  const m = s.missions[index];
  if (!m?.done || m.claimed) return { ok: false, message: 'Mission pas encore terminée.' };
  reward(s, p, m);
  // Une nouvelle mission prend aussitôt la place.
  const next = draw(s, index);
  if (next) s.missions[index] = next;
  const { kind, amount } = m.reward;
  return { ok: true, tone: 'good', message: kind === 'cash' ? `Mission réussie : +${amount.toLocaleString('fr-FR')} €.` : kind === 'reputation' ? `Mission réussie : réputation +${amount}.` : `Mission réussie : suspicion ${amount}.` };
}
