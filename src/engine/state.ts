import { rules, type Mode } from '../config/balance';
import { BOT_CAST } from './content';
import { between, createRng, intBetween, pick, rand } from './rng';
import type { Bug, BugKind, GameState, Player, Strategy, Tone, TrapHint } from './types';

export const STATE_VERSION = 16;
export const HUMAN = 0;

export interface GameOptions {
  seed: string;
  mode?: Mode;
  playerName?: string;
  /** Moment réel du départ, pour les modes qui suivent l'horloge. Le moteur ne lit jamais l'heure lui-même. */
  start?: { weekday: number; hour: number; minute: number };
  /** Pour les simulations : toutes les places sont tenues par des bots avec ces stratégies. */
  strategies?: Strategy[];
  /** Commence par le début guidé, rubriques fermées. */
  intro?: boolean;
}

/** Prévoit les bugs d'une journée. */
export function planBugs(s: GameState, day: number): void {
  const { bugs: B, time, realTime } = rules(s);
  const count = intBetween(s.rng, 'events', B.perDayMin, B.perDayMax);
  // Chaque bug a sa propre tranche de la journée : deux bugs ne se chevauchent jamais.
  // En temps réel, on évite la nuit : entre 8 h et minuit.
  const opening = realTime ? time.dayTicks / 3 : 0;
  const slot = (time.dayTicks - opening) / count;
  for (let i = 0; i < count; i++) {
    const duration = intBetween(s.rng, 'events', B.durationMin, B.durationMax);
    const offset = between(s.rng, 'events', 4, slot - duration - 3);
    let startsAt = Math.round(day * time.dayTicks + opening + i * slot + offset) - s.startOfDay;
    if (startsAt < B.firstAt) {
      if (realTime) continue;
      startsAt = B.firstAt - 12 + Math.round(offset / 4);
    }
    if (s.total !== null) startsAt = Math.min(startsAt, s.total - B.marginEnd - duration);
    const previous = s.bugs.at(-1);
    if (previous && startsAt < previous.endsAt + 2) continue;
    const id = (previous?.id ?? 0) + 1;
    const bug: Bug = {
      id, kind: pick<BugKind>(s.rng, 'events', ['prix', 'double', 'echange']),
      trap: rand(s.rng, 'events') < B.trapChance && id > 1,
      hint: pick<TrapHint>(s.rng, 'events', ['vous', 'ticket', 'horaire']),
      ticket: intBetween(s.rng, 'events', 1000, 9999),
      startsAt, endsAt: startsAt + duration,
      business: pick(s.rng, 'events', day + 1 < B.farmFromDay ? B.earlyPool : B.latePool),
      swapWith: s.players.map((p) => {
        // Un bot n'échange jamais avec l'humain : personne ne vide ton compte sans que tu puisses réagir.
        const others = s.players.filter((o) => o.id !== p.id && o.bot);
        return pick(s.rng, 'events', others).id;
      }),
      exploitedBy: [],
    };
    s.bugs.push(bug);
  }
}

export function newGame({ seed, mode = 'rapide', playerName = 'Client n° 8', start = { weekday: 0, hour: 9, minute: 0 }, intro = false, strategies }: GameOptions): GameState {
  const R = rules({ mode });
  const { time } = R;
  const startOfDay = R.realTime ? Math.round(((start.hour * 60 + start.minute) / 1440) * time.dayTicks) : 0;
  const total = !time.days ? null
    : R.realTime ? (time.days - 1) * time.dayTicks + Math.round((time.dayEndHour / 24) * time.dayTicks) - startOfDay
      : time.days * time.dayTicks;
  const s: GameState = {
    version: STATE_VERSION, mode, seed, marketShift: 0, startOfDay, startWeekday: R.realTime ? start.weekday : 0, total,
    rng: createRng(seed), t: 0, finished: false,
    cryptos: R.cryptos.map((c) => ({ id: c.id, price: c.price, trend: 0, regimeUntil: 0, slow: c.price, wave: 0, waveSpeed: 0, next: c.price, history: [c.price], long: R.history.long ? [c.price] : [] })),
    players: [], coins: [], bugs: [], feed: [], nextFeedId: 1,
    events: [], nextEventAt: Math.round(R.events.min / 6), recentEvents: [], missions: [], control: null, bank: { percent: 0, spent: 0, boughtAt: -1e6 }, nextCompanyId: 1, intro: intro ? { step: 'virement', count: 0 } : null, open: intro ? [] : ['marche', 'societes', 'biens'], news: [], request: null, nextRequestAt: 0, ads: { seen: [], last: {} }, tax: { nextAt: R.tax.every, bill: null, debt: 0, last: null }, 
    today: { jobs: 0, tips: 0, missions: 0 }, offer: [], lastJobAt: -1, casino: { reels: [4, 4, 4], numbers: [], hand: null, rocket: null, mines: null, path: [], winner: -1 }, duel: null, nextDuelAt: 30, flash: null, nextFlashAt: 60,
  };
  const B = R.bots;
  const horizon = total ?? Infinity;
  const cast: { name: string; strategy: Strategy }[] = strategies
    ? strategies.map((strategy, i) => ({ name: `Bot ${i + 1}`, strategy }))
    : [{ name: playerName, strategy: 'mixte' }, ...BOT_CAST];

  s.players = cast.map((c, id): Player => ({
    id, ...c,
    bot: strategies || id !== HUMAN ? {
      talent: between(s.rng, 'bots', B.talentMin, B.talentMax),
      // Un nombre fini, car JSON ne sait pas écrire l'infini.
      exitAt: Math.min(Number.MAX_SAFE_INTEGER, horizon - Math.round(between(s.rng, 'bots', B.exitMin, B.exitMax))),
      launchAt: rand(s.rng, 'bots') < B.launchChance ? intBetween(s.rng, 'bots', B.launchFrom, B.launchTo) : -1,
      bugSeen: 0, bugGo: false,
    } : null,
    cash: R.start.cash, crypto: {}, tokens: {}, companies: [], shares: {}, estate: {}, collected: {}, handwork: {}, taxed: 0, shops: {}, sites: [], works: [], boosts: [], vault: 0, autoDeposit: false,
    suspicion: R.start.suspicion, reputation: R.start.reputation,
    frozenUntil: 0, shadyToday: false, lastRob: -1e6, best: null, worst: null,
    stats: {
      trades: 0, bugs: 0, traps: 0, rumors: 0, dumps: 0, robs: 0, robFails: 0, freezes: 0, stolenFrom: 0, income: 0,
      deposited: 0, tradeGain: 0, built: 0, upgraded: 0, posts: 0, choices: 0, missions: 0, controls: 0,
      founded: 0, casinoPlays: 0, casinoNet: 0, jobs: 0, tips: 0, duels: 0, duelsLost: 0,
    },
    xp: 0, perks: {}, tiers: {}, items: {},
  }));
  if (R.control.days) {
    const hour = Math.round((R.control.hour / 24) * time.dayTicks);
    s.control = { nextAt: R.control.days * time.dayTicks + hour - startOfDay, stage: 1, goal: R.control.goalBase, last: null };
  }
  // En temps réel, chaque journée est tirée à minuit. En partie rapide, tout est fixé au départ.
  for (let day = 0; day < (R.realTime ? 1 : time.days); day++) planBugs(s, day);
  pushFeed(s, null, 'Virement reçu : 1000 €. Motif : « test ne pas valider ».', 'info');
  return s;
}

export function pushFeed(s: GameState, who: number | null, text: string, tone: Tone): void {
  s.feed.push({ id: s.nextFeedId++, t: s.t, who, text, tone });
  if (s.feed.length > 80) s.feed.shift();
}

/** Copie indépendante : les fonctions publiques du moteur ne modifient jamais l'état reçu. */
export const cloneState = (s: GameState): GameState => structuredClone(s);
