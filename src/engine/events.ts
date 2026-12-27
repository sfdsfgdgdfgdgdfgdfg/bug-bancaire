import { rules } from '../config/balance';
import { addSuspicion, changeReputation, completeWork, recordMove } from './actions';
import { EVENTS, type Effect } from './eventsContent';
import { between, pick, rand } from './rng';
import { coinOf, dailyIncome, fortune, perk } from './selectors';
import { HUMAN, pushFeed } from './state';
import type { GameState, Outcome, Player } from './types';

/** Fortune prise en compte pour les gains annexes, bornée par les revenus pour ne pas faire boule de neige sans fin. */
export const paceOf = (s: GameState, p: Player) => Math.min(fortune(s, p), 1000 + 1.5 * Math.max(0, dailyIncome(s, p)));

/** Mise d'un événement ou d'une mission : elle suit la fortune du joueur, arrondie à 10 €. */
export function stakeFor(s: GameState, p: Player): number {
  const E = rules(s).events;
  return Math.round(Math.max(E.stakeMin, paceOf(s, p) * E.stakeShare) / 10) * 10;
}

export function eventsTick(s: GameState): void {
  if (s.t < s.nextEventAt) return;
  const E = rules(s).events;
  s.nextEventAt = s.t + Math.round(between(s.rng, 'actions', E.min, E.max));
  // Rien ne se perd pendant une absence : un événement attend sa réponse, et la file est limitée.
  if (s.events.length >= E.queue) return;
  const p = s.players[HUMAN];
  const options = EVENTS.filter((e) => !s.recentEvents.includes(e.id) && !s.events.some((x) => x.id === e.id) && (e.when?.(s, p) ?? true));
  if (!options.length) return;
  const event = pick(s.rng, 'actions', options);
  s.events.push({ key: s.t, id: event.id, stake: stakeFor(s, p), at: s.t });
  s.recentEvents = [...s.recentEvents, event.id].slice(-22);
}

export const eventContent = (id: string) => EVENTS.find((e) => e.id === id);
/** Ce qu'il faut avoir sur le compte pour prendre ce choix sans risque de découvert. */
export const choiceCost = (outcomes: Effect[], stake: number) => (outcomes.length === 1 ? Math.max(0, -(outcomes[0].cash ?? 0) * stake) : 0);

export function resolveEvent(s: GameState, p: Player, key: number, choice: number): Outcome {
  const pending = s.events.find((e) => e.key === key);
  const event = pending && eventContent(pending.id);
  const option = event?.choices[choice];
  if (!pending || !event || !option) return { ok: false, message: 'Cet événement est terminé.' };
  if (choiceCost(option.outcomes, pending.stake) > p.cash + 1e-6) return { ok: false, message: 'Pas assez d’argent sur le compte.' };

  let r = rand(s.rng, 'actions');
  const effect = option.outcomes.find((o) => (r -= o.p ?? 1) < 0) ?? option.outcomes[option.outcomes.length - 1];
  s.events = s.events.filter((e) => e !== pending);
  p.stats.choices++;
  p.xp += rules(s).life.xp.choice;

  const share = (effect.cash ?? 0) * (1 + ((effect.cash ?? 0) > 0 ? 0.25 * perk(p, 'impresario') : 0));
  const cash = Math.max(-p.cash, share * pending.stake);
  p.cash += cash;
  if (cash) recordMove(s, p, event.title, cash);
  if (effect.reputation) changeReputation(p, effect.reputation);
  const coin = coinOf(s, p.id);
  if (effect.hype && coin && !coin.dumped) coin.hype = Math.min(100, Math.max(0, coin.hype + effect.hype));
  // Trois effets à la fois au plus : le plus ancien s'efface.
  if (effect.boost && p.boosts.length >= 3) p.boosts.shift();
  if (effect.boost) p.boosts.push({ factor: effect.boost[0], until: s.t + Math.round((effect.boost[1] / 24) * rules(s).time.dayTicks) });
  if (effect.rush && p.works.length) {
    const first = p.works.reduce((a, b) => (b.endsAt < a.endsAt ? b : a));
    completeWork(p, first);
    p.works = p.works.filter((w) => w !== first);
  }
  if (effect.suspicion && effect.suspicion > 0) addSuspicion(s, p, effect.suspicion);
  else if (effect.suspicion) p.suspicion = Math.max(0, p.suspicion + effect.suspicion);
  pushFeed(s, null, `${event.title} : ${effect.text}`, 'info');
  const bad = cash < 0 || (effect.suspicion ?? 0) > 0 || (effect.reputation ?? 0) < 0 || (effect.boost?.[0] ?? 1) < 1;
  return { ok: true, message: effect.text, tone: bad ? 'bad' : 'good', gain: cash || undefined };
}
