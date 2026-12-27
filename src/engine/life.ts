import { rules } from '../config/balance';
import { completeWork, recordMove } from './actions';
import { paceOf } from './events';
import { ITEMS, SETS } from './items';
import { JOBS, levelOf, PERKS } from './levels';
import { between, pick, rand } from './rng';
import { perk } from './selectors';
import { HUMAN } from './state';
import type { Action, GameState, JobId, Outcome, Player } from './types';

type LifeAction = Extract<Action, { type: 'job' | 'street' | 'duel' | 'dodgeDuel' | 'perk' }>;
const no = (message: string): Outcome => ({ ok: false, message });
const eur = (n: number) => `${Math.round(n).toLocaleString('fr-FR')} €`;
const clampScore = (n: number) => (Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 0);

/** Paie d'un boulot noté 60, avant fatigue. */
export function wageOf(s: GameState, p: Player): number {
  const L = rules(s).life;
  return L.wageBase + paceOf(s, p) * L.wageShare;
}
export const jobTired = (s: GameState) => s.today.jobs >= rules(s).life.fullJobs;
/** Difficulté la plus haute ouverte : 0 facile, 1 normal, 2 dur, 3 infernal. */
export const topTier = (p: Player, job: JobId) => p.tiers[job] ?? 1;
export const jobPay = (s: GameState, p: Player, score: number, tier = 1) => (score < rules(s).life.passMark ? 0 : 1) *
  rules(s).life.tierPay[tier] * wageOf(s, p) * (score / 60) * (1 + 0.2 * perk(p, 'salaire')) * (jobTired(s) ? rules(s).life.tiredRate : 1);
/** Valeur d'un pourboire dans la rue. */
export const tipValue = (s: GameState, p: Player) =>
  wageOf(s, p) * rules(s).life.tipShare * (1 + 0.5 * perk(p, 'pourboire')) * (s.today.tips >= rules(s).life.fullTips ? rules(s).life.tiredRate : 1);
/** Chances d'un gros coup selon l'adresse montrée. */
export const robOdds = (p: Player, skill: number) => Math.min(0.95, 0.2 + 0.0065 * clampScore(skill) + 0.07 * perk(p, 'serrurier'));

/** Trouve peut-être un objet. Un doublon est revendu. */
function find(s: GameState, p: Player, chance: number): string {
  if (rand(s.rng, 'actions') >= chance * (1 + 0.4 * perk(p, 'chineur'))) return '';
  const item = pick(s.rng, 'actions', ITEMS);
  p.items[item.id] = (p.items[item.id] ?? 0) + 1;
  if (p.items[item.id] > 1) {
    const price = wageOf(s, p) * 0.3;
    p.cash += price;
    return ` ${item.name} en double, revendu ${eur(price)}.`;
  }
  const set = SETS.find((x) => x.id === item.set)!;
  if (set.items.every(([id]) => p.items[id])) return ` ${item.name} : collection « ${set.name} » complète, revenus +3 %.`;
  return ` Trouvé : ${item.name}.`;
}

/** Fait avancer tous les chantiers. */
function lendHand(s: GameState, p: Player, score: number): boolean {
  if (score < 40 || !p.works.length) return false;
  const share = rules(s).life.speedUp * (1 + perk(p, 'coach'));
  for (const w of p.works) {
    const cut = Math.max(1, Math.round((w.endsAt - w.startsAt) * share));
    w.startsAt -= cut;
    w.endsAt -= cut;
  }
  for (const w of p.works.filter((x) => x.endsAt <= s.t)) { completeWork(p, w); p.xp += rules(s).life.xp.build; }
  p.works = p.works.filter((w) => w.endsAt > s.t);
  return true;
}

export function lifeAction(s: GameState, p: Player, a: LifeAction): Outcome {
  const L = rules(s).life;
  switch (a.type) {
    case 'job': {
      const job = JOBS.find((j) => j.id === a.job);
      if (!job || levelOf(s, p) < job.level) return no('Boulot pas encore débloqué.');
      const score = clampScore(a.score);
      const tier = Math.floor(Number(a.tier ?? 1));
      if (!(tier >= 0 && tier <= topTier(p, job.id))) return no('Difficulté pas encore ouverte.');
      const passed = score >= L.passMark;
      // Deux boulots dans les mêmes dix secondes : le second est bâclé, donc mal payé.
      const pay = jobPay(s, p, score, tier) * (s.lastJobAt === s.t ? rules(s).life.tiredRate : 1);
      p.cash += pay;
      s.lastJobAt = s.t;
      s.today.jobs++;
      p.stats.jobs++;
      p.xp += passed ? Math.round((L.xp.job + score / 5) * [0.5, 1, 1.5, 2][tier]) : 3;
      const opened = score >= L.unlock && tier === topTier(p, job.id) && tier < 3;
      if (opened) p.tiers[job.id] = tier + 1;
      const calmed = passed ? Math.min(p.suspicion, rules(s).suspicion.job) : 0;
      p.suspicion -= calmed;
      const helped = lendHand(s, p, score);
      return { ok: true, tone: passed ? 'good' : 'bad', gain: pay, message: !passed ? `Raté, pas de paie. Il fallait ${L.passMark}.` : `Payé ${eur(pay)}.${opened ? ' Difficulté suivante ouverte.' : ''}${helped ? ' Tes chantiers avancent.' : ''}${calmed >= 1 ? ` Suspicion −${Math.round(calmed)}.` : ''}${find(s, p, passed ? L.itemJob * [0.5, 1, 1.5, 2][tier] : 0)}` };
    }
    case 'street': {
      // Au plus ce qu'un pouce humain peut attraper en quelques secondes.
      const tips = Math.min(60, Math.max(0, Math.floor(a.tips)));
      const vips = Math.min(3, Math.max(0, Math.floor(a.vips)));
      if (!Number.isFinite(tips) || !(tips + vips)) return no('Personne à servir.');
      const pay = tips * tipValue(s, p);
      p.cash += pay;
      s.today.tips += tips;
      p.stats.tips += tips;
      p.xp += tips * 0.25 + vips * 2;
      let found = '';
      for (let i = 0; i < vips; i++) found += find(s, p, L.itemVip);
      return { ok: true, tone: 'good', gain: pay, message: found.trim() };
    }
    case 'duel': {
      const d = s.duel;
      if (!d) return no('Le duel est terminé.');
      const rival = s.players[d.bot];
      const won = clampScore(a.score) >= d.score;
      s.duel = null;
      p.xp += won ? L.xp.duel : 5;
      const amount = Math.min(d.bet, won ? rival.cash : p.cash);
      p.cash += won ? amount : -amount;
      rival.cash += won ? -amount : amount;
      if (won) p.stats.duels++; else p.stats.duelsLost++;
      recordMove(s, p, `Duel contre ${rival.name}`, won ? amount : -amount);
      return { ok: true, tone: won ? 'good' : 'bad', gain: won ? amount : -amount, message: won ? `Duel gagné contre ${rival.name} : +${eur(amount)}.` : `Duel perdu contre ${rival.name} : −${eur(amount)}.` };
    }
    case 'dodgeDuel':
      if (!s.duel) return no('Aucun duel en cours.');
      s.duel = null;
      return { ok: true, tone: 'info', message: 'Duel refusé.' };
    case 'perk': {
      if (!s.offer.includes(a.id)) return no('Atout indisponible.');
      p.perks[a.id] = perk(p, a.id) + 1;
      s.offer = [];
      offerPerks(s, p);
      return { ok: true, tone: 'good', message: `Atout choisi : ${PERKS.find((x) => x.id === a.id)!.name}.` };
    }
  }
}

/** Un choix d'atout par niveau gagné, parmi trois. */
function offerPerks(s: GameState, p: Player): void {
  const taken = Object.values(p.perks).reduce((a, b) => a + b, 0);
  if (s.offer.length || levelOf(s, p) - 1 <= taken) return;
  const pool = PERKS.filter((x) => perk(p, x.id) < x.max);
  while (s.offer.length < 3 && pool.length) s.offer.push(pool.splice(Math.floor(rand(s.rng, 'actions') * pool.length), 1)[0].id);
}

export function lifeTick(s: GameState): void {
  const p = s.players[HUMAN];
  offerPerks(s, p);
  if (s.duel || s.t < s.nextDuelAt) return;
  const D = rules(s).life.duel;
  s.nextDuelAt = s.t + Math.round(between(s.rng, 'actions', D.min, D.max));
  const rivals = s.players.filter((x) => x.bot && x.cash > 50);
  const jobs = JOBS.filter((j) => j.level <= levelOf(s, p));
  if (!rivals.length) return;
  const rival = pick(s.rng, 'actions', rivals);
  s.duel = {
    tier: levelOf(s, p) >= 8 ? 2 : 1, bot: rival.id, job: pick(s.rng, 'actions', jobs).id,
    score: Math.round((25 + 40 * rival.bot!.talent * between(s.rng, 'actions', 0.6, 1.1)) / 5) * 5,
    bet: Math.max(20, Math.round((wageOf(s, p) * D.bet) / 10) * 10),
  };
}

/** Annonces du marché. Elles sont vraies deux fois sur trois environ. */
export function flashTick(s: GameState): void {
  if (s.flash && s.t >= s.flash.until) s.flash = null;
  if (s.t < s.nextFlashAt) return;
  const F = rules(s).life.flash;
  const length = Math.round(between(s.rng, 'market', F.lengthMin, F.lengthMax));
  const up = rand(s.rng, 'market') < 0.5;
  const truth = rand(s.rng, 'market') < F.truth;
  const move = between(s.rng, 'market', F.moveMin, F.moveMax);
  const wild = rules(s).cryptos.filter((c) => c.kind !== 'stable' && c.kind !== 'action');
  s.flash = { crypto: pick(s.rng, 'market', wild).id, up, push: ((up === truth ? 1 : -1) * move) / length, until: s.t + length };
  s.nextFlashAt = s.t + length + Math.round(between(s.rng, 'market', F.min, F.max));
}
