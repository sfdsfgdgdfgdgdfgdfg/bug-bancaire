import { BALANCE, TOTAL_SECONDS } from '../config/balance';
import { performMut } from './actions';
import { quoteSell } from './amm';
import { BOT_COINS } from './content';
import { between, pick, rand } from './rng';
import { activeBug, businessIncome, businessPrice, coinOf, cryptoOf, cryptoValue, customerFactor, isFrozen, vaultRoom, wouldDump } from './selectors';
import type { BusinessId, GameState, Player } from './types';

const B = BALANCE.bots;
const roll = (s: GameState, p: number) => rand(s.rng, 'bots') < p;

/** Un bot joue avec exactement les mêmes actions que le joueur. */
export function botTurn(s: GameState, p: Player): void {
  const mind = p.bot!;
  if (isFrozen(s, p) || (s.t + p.id) % B.every !== 0) return;
  bug(s, p);
  if (isFrozen(s, p)) return;
  if (s.t >= mind.exitAt) return exit(s, p);
  manageCoin(s, p);
  if (isFrozen(s, p)) return;
  invest(s, p);
  trade(s, p);
  speculate(s, p);
  crime(s, p);
  if (roll(s, 0.015) && vaultRoom(p) > 50 && p.cash > 200) {
    performMut(s, p.id, { type: 'deposit', euros: Math.min(vaultRoom(p), p.cash * 0.35) });
  }
}

const canRisk = (p: Player, cost: number) => p.suspicion + cost < B.suspicionLimit[p.strategy];

function bug(s: GameState, p: Player): void {
  const b = activeBug(s);
  if (!b || p.strategy === 'legale' || b.exploitedBy.includes(p.id)) return;
  const mind = p.bot!;
  if (mind.bugSeen !== b.id) {
    mind.bugSeen = b.id;
    mind.bugGo = !(b.trap && roll(s, B.trapSpotting[p.strategy]));
    return;
  }
  if (!mind.bugGo || !canRisk(p, BALANCE.suspicion.bug)) return;
  if (b.kind === 'double') {
    const best = Object.entries(p.crypto).sort(([a, x], [c, y]) => y.qty * cryptoOf(s, c)!.price - x.qty * cryptoOf(s, a)!.price)[0];
    if (best && best[1].qty * cryptoOf(s, best[0])!.price > 80) performMut(s, p.id, { type: 'exploitBug', crypto: best[0] });
  } else if (b.kind === 'echange') {
    if (s.players[b.swapWith[p.id]].cash > p.cash * 1.15 + 60) performMut(s, p.id, { type: 'exploitBug' });
  } else {
    performMut(s, p.id, { type: 'exploitBug' });
  }
}

function manageCoin(s: GameState, p: Player): void {
  const mind = p.bot!;
  const own = coinOf(s, p.id);
  if (!own) {
    if (mind.launchAt >= 0 && s.t >= mind.launchAt && p.cash > 300) {
      const free = BOT_COINS.filter((c) => !s.coins.some((x) => x.name === c.name));
      performMut(s, p.id, { type: 'launchCoin', ...pick(s.rng, 'bots', free.length ? free : BOT_COINS) });
    }
    return;
  }
  const pos = p.tokens[own.id];
  if (!pos || own.dumped) return;
  if (roll(s, 0.5)) performMut(s, p.id, { type: 'post' });
  if (own.hype < 55 && roll(s, 0.25)) {
    const tier = BALANCE.hype.partners.findLastIndex((x) => p.reputation >= x.minReputation && p.cash > x.cost * 3.5);
    if (tier >= 0) performMut(s, p.id, { type: 'partner', tier });
  }
  if (p.strategy === 'filou' && own.hype < 50 && canRisk(p, BALANCE.suspicion.rumor) && roll(s, 0.12)) {
    performMut(s, p.id, { type: 'rumor' });
    if (isFrozen(s, p)) return;
  }
  const value = quoteSell(own, pos.qty);
  if (p.strategy === 'filou') {
    if (value > 750 && canRisk(p, BALANCE.suspicion.dump) && roll(s, 0.1)) performMut(s, p.id, { type: 'sellCoin', coin: own.id, fraction: 1 });
  } else if (value > 320 && roll(s, 0.06) && !wouldDump(s, own, 0.25)) {
    performMut(s, p.id, { type: 'sellCoin', coin: own.id, fraction: 0.25 });
  }
}

/** Vend de quoi réunir `euros` sur le compte, sans toucher aux memecoins. */
function raise(s: GameState, p: Player, euros: number): void {
  for (const c of s.cryptos) {
    if (p.cash >= euros) return;
    const pos = p.crypto[c.id];
    if (!pos) continue;
    performMut(s, p.id, { type: 'sellCrypto', crypto: c.id, fraction: Math.min(1, ((euros - p.cash) * 1.001) / (pos.qty * c.price)) });
  }
}

function invest(s: GameState, p: Player): void {
  if (!roll(s, B.investBase + B.investTalent * p.bot!.talent)) return;
  const daysLeft = (TOTAL_SECONDS - s.t) / BALANCE.time.daySeconds;
  const wealth = p.cash + cryptoValue(s, p);
  // Vise le business le plus rentable à portée, quitte à économiser un peu pour l'atteindre.
  const reach = p.bot!.talent > B.farmDreamers && p.businesses.atm >= 2 ? B.reachDreamer : B.reach;
  let target: { id: BusinessId; price: number; ratio: number } | null = null;
  for (const b of BALANCE.businesses) {
    if (b.id === 'atm' && p.businesses.atm >= 3) continue;
    const price = businessPrice(p, b.id);
    const ratio = (businessIncome(s, b.id) * customerFactor(p) * daysLeft) / price;
    if (price < wealth * reach && ratio > (target?.ratio ?? 1.2 - 0.3 * p.bot!.talent)) target = { id: b.id, price, ratio };
  }
  if (!target || wealth < target.price * 1.05) return;
  raise(s, p, target.price);
  performMut(s, p.id, { type: 'buyBusiness', business: target.id });
}

function trade(s: GameState, p: Player): void {
  const look = 11;
  const { talent } = p.bot!;
  for (const c of s.cryptos) {
    const past = c.history[c.history.length - 1 - look];
    if (past === undefined) return;
    const spec = BALANCE.cryptos.find((x) => x.id === c.id)!;
    if (spec.kind === 'stable') continue;
    // Le talent réduit l'erreur de lecture de la courbe.
    const noise = (1 - talent) * spec.vol * 1.2 * (rand(s.rng, 'bots') - 0.5);
    const signal = Math.log(c.price / past) / look + noise;
    const pos = p.crypto[c.id];
    if (pos && signal < -spec.trend * 0.3) performMut(s, p.id, { type: 'sellCrypto', crypto: c.id, fraction: 1 });
    else if (!pos && signal > spec.trend * 0.5 && p.cash > 60 && roll(s, 0.5)) {
      performMut(s, p.id, { type: 'buyCrypto', crypto: c.id, euros: p.cash * between(s.rng, 'bots', 0.35, 0.8) });
    }
  }
}

function speculate(s: GameState, p: Player): void {
  for (const coin of s.coins) {
    if (coin.id === p.id) continue;
    const pos = p.tokens[coin.id];
    if (pos) {
      const value = quoteSell(coin, pos.qty);
      if (coin.dumped || value > pos.cost * B.coinTakeProfit || roll(s, coin.hype < 15 ? B.coinBored : B.coinWhim)) {
        performMut(s, p.id, { type: 'sellCoin', coin: coin.id, fraction: 1 });
        continue;
      }
    }
    if (coin.dumped) continue;
    const wealth = p.cash + cryptoValue(s, p);
    // Un bot déjà servi peut en reprendre, sans y mettre toute sa fortune.
    if (pos && pos.cost > wealth * B.coinMaxShare) continue;
    const appeal = (coin.hype / 100) * (s.players[coin.id].reputation / 100);
    if (!roll(s, appeal * B.coinAppetite)) continue;
    const euros = wealth * between(s.rng, 'bots', B.coinStakeMin, B.coinStakeMax);
    if (euros < 15) continue;
    raise(s, p, euros);
    performMut(s, p.id, { type: 'buyCoin', coin: coin.id, euros: Math.min(euros, p.cash) });
  }
}

function crime(s: GameState, p: Player): void {
  if (!canRisk(p, BALANCE.suspicion.rob) || !roll(s, B.robChance[p.strategy])) return;
  const targets = s.players.filter((o) => o.bot && o.id !== p.id && o.vault > 500);
  if (targets.length) performMut(s, p.id, { type: 'rob', target: pick(s.rng, 'bots', targets).id });
}

/** Fin de partie : tout vendre, acheter la place manquante, remplir le coffre. */
function exit(s: GameState, p: Player): void {
  for (const id of Object.keys(p.crypto)) performMut(s, p.id, { type: 'sellCrypto', crypto: id, fraction: 1 });
  for (const coin of s.coins) {
    if (!p.tokens[coin.id]) continue;
    if (coin.id !== p.id) performMut(s, p.id, { type: 'sellCoin', coin: coin.id, fraction: 1 });
    else if (p.strategy === 'filou' && p.suspicion + BALANCE.suspicion.dump < 100) performMut(s, p.id, { type: 'sellCoin', coin: coin.id, fraction: 1 });
    else if (!wouldDump(s, coin, 0.45)) performMut(s, p.id, { type: 'sellCoin', coin: coin.id, fraction: 0.45 });
  }
  if (isFrozen(s, p)) return;
  for (let i = 0; i < 12; i++) {
    const now = Math.min(p.cash, vaultRoom(p));
    let best: { id: 'atm' | 'kebab' | 'farm'; gain: number } | null = null;
    for (const b of BALANCE.businesses) {
      const price = businessPrice(p, b.id);
      if (p.cash < price) continue;
      const gain = Math.min(p.cash - price, vaultRoom(p) + b.capacity) - now;
      if (gain > 1 && gain > (best?.gain ?? 0)) best = { id: b.id, gain };
    }
    if (!best) break;
    performMut(s, p.id, { type: 'buyBusiness', business: best.id });
  }
  if (p.cash > 1 && vaultRoom(p) > 1) performMut(s, p.id, { type: 'deposit', euros: Math.min(p.cash, vaultRoom(p)) });
}
