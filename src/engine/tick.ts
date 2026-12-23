import { BALANCE, TOTAL_SECONDS } from '../config/balance';
import { changeReputation, recordMove } from './actions';
import { poolPrice } from './amm';
import { botTurn } from './bots';
import { chance, say } from './chat';
import { between, gaussian, rand } from './rng';
import { activeBug, cryptoSpec, dailyIncome, liquid } from './selectors';
import { cloneState, pushFeed } from './state';
import type { GameState } from './types';

function market(s: GameState): void {
  const M = BALANCE.market;
  for (const c of s.cryptos) {
    const spec = cryptoSpec(c.id);
    if (s.t >= c.regimeUntil) {
      c.trend = between(s.rng, 'market', -1, 1) * spec.trend;
      c.regimeUntil = s.t + Math.round(between(s.rng, 'market', M.regimeMin, M.regimeMax));
    }
    const pull = spec.kind === 'stable' ? M.stablePull * Math.log((spec.price * Math.exp(spec.drift * s.t)) / c.price) : 0;
    const step = spec.drift + c.trend + pull + spec.vol * gaussian(s.rng, 'market') - spec.vol ** 2 / 2;
    c.price = Math.max(spec.price * M.floorRatio, c.price * Math.exp(step));
    c.history.push(c.price);
  }
}

function endOfDay(s: GameState): void {
  for (const p of s.players) {
    if (!p.shadyToday) {
      p.suspicion = Math.max(0, p.suspicion + BALANCE.suspicion.cleanDay);
      changeReputation(p, BALANCE.reputation.cleanDay);
    }
    p.shadyToday = false;
  }
}

function finish(s: GameState): void {
  for (const p of s.players) {
    recordMove(s, p, 'Argent oublié hors du coffre', -liquid(s, p));
    p.cash = 0;
    p.crypto = {};
    p.tokens = {};
  }
  s.finished = true;
  pushFeed(s, null, 'Dimanche 20 h : la banque a corrigé le bug.', 'bad');
}

/** Version interne qui modifie `s` : utilisée par `tick` et par les simulations. */
export function tickMut(s: GameState): void {
  if (s.finished) return;
  s.t++;
  market(s);

  for (const p of s.players) {
    const income = dailyIncome(s, p) / BALANCE.time.daySeconds;
    p.cash += income;
    p.stats.income += income;
    if (p.frozenUntil > 0 && s.t >= p.frozenUntil) {
      p.frozenUntil = 0;
      p.suspicion = BALANCE.suspicion.afterFreeze;
    }
  }
  if (s.t % BALANCE.time.daySeconds === 0) endOfDay(s);

  if (activeBug(s)?.startsAt === s.t) say(s, 'bug');
  if (s.t === TOTAL_SECONDS - BALANCE.time.daySeconds) say(s, 'lastDay');
  else if (chance(s, BALANCE.bots.chatterChance)) say(s, 'banter');

  // L'ordre de passage tourne pour n'avantager aucune place.
  const first = Math.floor(rand(s.rng, 'bots') * s.players.length);
  for (let i = 0; i < s.players.length; i++) {
    const p = s.players[(first + i) % s.players.length];
    if (p.bot) botTurn(s, p);
  }

  for (const c of s.coins) {
    c.hype = Math.max(0, c.hype - BALANCE.coin.hypeDecay);
    c.creatorSales = c.creatorSales.filter((x) => x.t > s.t - BALANCE.coin.dumpWindow);
    c.history.push(poolPrice(c));
  }
  if (s.t >= TOTAL_SECONDS) finish(s);
}

/** Avance la partie d'une seconde et renvoie un nouvel état. */
export function tick(state: GameState): GameState {
  if (state.finished) return state;
  const next = cloneState(state);
  tickMut(next);
  return next;
}
