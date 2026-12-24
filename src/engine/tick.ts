import { rules } from '../config/balance';
import { changeReputation, completeWork, recordMove } from './actions';
import { poolPrice } from './amm';
import { botTurn, buzzTick } from './bots';
import { chance, say } from './chat';
import { coinTick } from './coin';
import { companiesTick } from './companies';
import { crowdTick } from './crowd';
import { eventsTick } from './events';
import { manageTick } from './manage';
import { flashTick, lifeTick } from './life';
import { missionsMidnight, missionsTick } from './missions';
import { between, gaussian, rand } from './rng';
import { activeBug, businessSpec, cryptoSpec, dailyIncome, dayOf, liquid, vaultRoom } from './selectors';
import { cloneState, HUMAN, planBugs, pushFeed } from './state';
import type { GameState } from './types';

/** Ajoute un point à la courbe fine et, de temps en temps, à la courbe longue. */
function record(s: GameState, curve: { history: number[]; long: number[] }, price: number): void {
  const { recent, every, long } = rules(s).history;
  curve.history.push(price);
  if (curve.history.length > recent) curve.history.shift();
  if (long && s.t % every === 0) {
    curve.long.push(price);
    if (curve.long.length > long) curve.long.shift();
  }
}

function market(s: GameState): void {
  const M = rules(s).market;
  for (const c of s.cryptos) {
    const spec = cryptoSpec(s, c.id);
    if (s.t >= c.regimeUntil) {
      c.trend = between(s.rng, 'market', -1, 1) * spec.trend;
      c.regimeUntil = s.t + Math.round(between(s.rng, 'market', M.regimeMin, M.regimeMax));
    }
    const pull = spec.kind === 'stable' ? M.stablePull * Math.log((spec.price * Math.exp(spec.drift * s.t)) / c.price) : 0;
    const flash = s.flash?.crypto === c.id ? s.flash.push : 0;
    const step = flash + spec.drift + c.trend + pull + spec.vol * gaussian(s.rng, 'market') - spec.vol ** 2 / 2;
    c.price = Math.max(spec.price * M.floorRatio, c.price * Math.exp(step));
    record(s, c, c.price);
  }
}

function endOfDay(s: GameState): void {
  const R = rules(s);
  if (R.missions.perDay) missionsMidnight(s);
  for (const p of s.players) {
    if (!p.shadyToday) {
      p.suspicion = Math.max(0, p.suspicion + R.suspicion.cleanDay);
      changeReputation(p, R.reputation.cleanDay);
    }
    p.shadyToday = false;
  }
  if (R.realTime) {
    s.today = { jobs: 0, tips: 0, missions: 0 };
    s.bugs = s.bugs.slice(-4);
    planBugs(s, dayOf(s, s.t));
  }
}

function works(s: GameState): void {
  const R = rules(s);
  for (const p of s.players) {
    if (p.boosts.length) p.boosts = p.boosts.filter((b) => b.until > s.t);
    if (!p.works.some((w) => w.endsAt <= s.t)) continue;
    for (const w of p.works.filter((x) => x.endsAt <= s.t)) {
      completeWork(p, w);
      p.xp += R.life.xp.build;
      // Les plus grosses ouvertures des rivaux passent aux infos.
      if (p.bot && w.site === null && businessSpec(s, w.id).price >= 4000) pushFeed(s, null, `${p.name} ouvre : ${businessSpec(s, w.id).name}.`, 'info');
      if (p.id === HUMAN && !p.bot) pushFeed(s, null, w.site === null ? `Ton chantier est fini : ${businessSpec(s, w.id).name} ouvert.` : `Travaux finis : ${businessSpec(s, w.id).name} amélioré.`, 'good');
    }
    p.works = p.works.filter((w) => w.endsAt > s.t);
  }
}

/** Mode infini : la banque prend une part de ce qui n'est pas au coffre et vérifie l'objectif du joueur. */
function bankControl(s: GameState): void {
  const c = s.control;
  if (!c || s.t < c.nextAt) return;
  const C = rules(s).control;
  for (const p of s.players) {
    const taken = liquid(s, p) * C.seizure;
    const keep = 1 - C.seizure;
    p.cash *= keep;
    for (const x of [...Object.values(p.crypto), ...Object.values(p.tokens)]) { x.qty *= keep; x.cost *= keep; }
    recordMove(s, p, 'Contrôle de la banque', -taken);
    if (p.id !== HUMAN) continue;
    const ok = p.vault >= c.goal;
    c.last = { ok, taken };
    if (ok) {
      c.stage++;
      c.goal = Math.round((C.goalBase * c.stage ** C.goalPower) / 100) * 100;
      p.stats.controls++;
      changeReputation(p, 5);
    }
    pushFeed(s, null, ok ? `Contrôle de la banque passé. Tu montes au palier ${c.stage}.` : 'Contrôle de la banque : objectif manqué, tu restes à ce palier.', ok ? 'good' : 'bad');
  }
  c.nextAt += C.days * rules(s).time.dayTicks;
}

function finish(s: GameState): void {
  for (const p of s.players) {
    recordMove(s, p, 'Argent oublié hors du coffre', -liquid(s, p));
    p.cash = 0;
    p.crypto = {};
    p.tokens = {};
  }
  s.finished = true;
  pushFeed(s, null, '20 h : la banque a corrigé le bug.', 'bad');
}

/** Version interne qui modifie `s` : utilisée par `tick`, `advance` et les simulations. */
export function tickMut(s: GameState): void {
  if (s.finished) return;
  const R = rules(s);
  s.t++;
  if (R.life.on) flashTick(s);
  market(s);

  for (const p of s.players) {
    if (p.companies.length) companiesTick(s, p);
    if (R.manage.on && !p.bot) manageTick(s, p);
    // Des sociétés en perte vident le compte, mais ne créent jamais de dette.
    const income = Math.max(-p.cash, dailyIncome(s, p) / R.time.dayTicks);
    p.cash += income;
    p.stats.income += income;
    if (p.autoDeposit && income > 0) {
      const euros = Math.min(income, vaultRoom(s, p));
      p.cash -= euros;
      p.vault += euros;
      p.stats.deposited += euros;
    }
    if (p.frozenUntil > 0 && s.t >= p.frozenUntil) {
      p.frozenUntil = 0;
      p.suspicion = R.suspicion.afterFreeze;
    }
  }
  if (R.realTime) works(s);
  if ((s.startOfDay + s.t) % R.time.dayTicks === 0) endOfDay(s);
  bankControl(s);

  if (activeBug(s)?.startsAt === s.t) say(s, 'bug');
  if (s.total !== null && s.t === s.total - R.time.dayTicks) say(s, 'lastDay');
  else if (chance(s, R.bots.chatterChance)) say(s, 'banter');

  // L'ordre de passage tourne pour n'avantager aucune place.
  const first = Math.floor(rand(s.rng, 'bots') * s.players.length);
  for (let i = 0; i < s.players.length; i++) {
    const p = s.players[(first + i) % s.players.length];
    if (p.bot) botTurn(s, p);
  }

  for (const c of s.coins) {
    c.hype = Math.max(0, c.hype - R.coin.hypeDecay);
    if (c.creatorSales.length) c.creatorSales = c.creatorSales.filter((x) => x.t > s.t - R.coin.dumpWindow);
    record(s, c, poolPrice(c));
  }
  buzzTick(s);
  if (R.coin.crowd.on) crowdTick(s);
  coinTick(s);
  if (R.events.queue && !s.players[HUMAN].bot) {
    eventsTick(s);
    missionsTick(s);
    lifeTick(s);
  }
  if (s.total !== null && s.t >= s.total) finish(s);
}

/** Avance la partie d'un battement et renvoie un nouvel état. */
export const tick = (state: GameState): GameState => advance(state, state.t + 1);

/** Rattrape le temps écoulé d'un coup, par exemple après une absence. */
export function advance(state: GameState, until: number): GameState {
  if (state.finished || until <= state.t) return state;
  const next = cloneState(state);
  while (next.t < until && !next.finished) tickMut(next);
  return next;
}
