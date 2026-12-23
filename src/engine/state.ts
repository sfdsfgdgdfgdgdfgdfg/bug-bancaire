import { BALANCE, TOTAL_SECONDS } from '../config/balance';
import { BOT_CAST } from './content';
import { between, createRng, intBetween, pick, rand } from './rng';
import type { Bug, BugKind, BusinessId, GameState, Player, Strategy, Tone, TrapHint } from './types';

export const STATE_VERSION = 1;
export const HUMAN = 0;

export interface GameOptions {
  seed: string;
  playerName?: string;
  /** Pour les simulations : toutes les places sont tenues par des bots avec ces stratégies. */
  strategies?: Strategy[];
}

function makeBugs(s: GameState): void {
  const { bugs: B, time } = BALANCE;
  let id = 1;
  for (let day = 0; day < time.days; day++) {
    const count = intBetween(s.rng, 'events', B.perDayMin, B.perDayMax);
    // Chaque bug a sa propre tranche de la journée : deux bugs ne se chevauchent jamais.
    const slot = time.daySeconds / count;
    for (let i = 0; i < count; i++) {
      const duration = intBetween(s.rng, 'events', B.durationMin, B.durationMax);
      const offset = between(s.rng, 'events', 4, slot - duration - 3);
      let startsAt = Math.round(day * time.daySeconds + i * slot + offset);
      if (startsAt < B.firstAt) startsAt = B.firstAt - 12 + Math.round(offset / 4);
      startsAt = Math.min(startsAt, TOTAL_SECONDS - B.marginEnd - duration);
      const previous = s.bugs.at(-1);
      if (previous && startsAt < previous.endsAt + 2) continue;
      const pool: BusinessId[] = day + 1 < B.farmFromDay ? ['atm', 'kebab', 'kebab'] : ['kebab', 'farm'];
      const bug: Bug = {
        id, kind: pick<BugKind>(s.rng, 'events', ['prix', 'double', 'echange']),
        trap: rand(s.rng, 'events') < B.trapChance && id > 1,
        hint: pick<TrapHint>(s.rng, 'events', ['vous', 'ticket', 'horaire']),
        ticket: intBetween(s.rng, 'events', 1000, 9999),
        startsAt, endsAt: startsAt + duration,
        business: pick(s.rng, 'events', pool),
        swapWith: s.players.map((p) => {
          // Un bot n'échange jamais avec l'humain : personne ne vide ton compte sans que tu puisses réagir.
          const others = s.players.filter((o) => o.id !== p.id && o.bot);
          return pick(s.rng, 'events', others).id;
        }),
        exploitedBy: [],
      };
      s.bugs.push(bug);
      id++;
    }
  }
}

export function newGame({ seed, playerName = 'Client n° 8', strategies }: GameOptions): GameState {
  const s: GameState = {
    version: STATE_VERSION, seed, rng: createRng(seed), t: 0, finished: false,
    cryptos: BALANCE.cryptos.map((c) => ({ id: c.id, price: c.price, trend: 0, regimeUntil: 0, history: [c.price] })),
    players: [], coins: [], bugs: [], feed: [], nextFeedId: 1,
  };
  const B = BALANCE.bots;
  const cast: { name: string; avatar: string; strategy: Strategy }[] = strategies
    ? strategies.map((strategy, i) => ({ name: `Bot ${i + 1}`, avatar: '🤖', strategy }))
    : [{ name: playerName, avatar: '🫵', strategy: 'mixte' }, ...BOT_CAST];

  s.players = cast.map((c, id): Player => ({
    id, ...c,
    bot: strategies || id !== HUMAN ? {
      talent: between(s.rng, 'bots', B.talentMin, B.talentMax),
      exitAt: TOTAL_SECONDS - Math.round(between(s.rng, 'bots', B.exitMin, B.exitMax)),
      launchAt: rand(s.rng, 'bots') < B.launchChance ? intBetween(s.rng, 'bots', B.launchFrom, B.launchTo) : -1,
      bugSeen: 0, bugGo: false,
    } : null,
    cash: BALANCE.start.cash, crypto: {}, tokens: {}, businesses: { atm: 0, kebab: 0, farm: 0 }, vault: 0,
    suspicion: BALANCE.start.suspicion, reputation: BALANCE.start.reputation,
    frozenUntil: 0, shadyToday: false, lastRob: -999, best: null, worst: null,
    stats: { trades: 0, bugs: 0, traps: 0, rumors: 0, dumps: 0, robs: 0, robFails: 0, freezes: 0, stolenFrom: 0, income: 0 },
  }));
  makeBugs(s);
  pushFeed(s, null, 'Virement reçu : 1000 €. Motif : « test ne pas valider ».', 'info');
  return s;
}

export function pushFeed(s: GameState, who: number | null, text: string, tone: Tone): void {
  s.feed.push({ id: s.nextFeedId++, t: s.t, who, text, tone });
  if (s.feed.length > 80) s.feed.shift();
}

/** Copie indépendante : les fonctions publiques du moteur ne modifient jamais l'état reçu. */
export const cloneState = (s: GameState): GameState => structuredClone(s);
