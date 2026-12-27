import { rules } from '../config/balance';
import { performMut } from './actions';
import { quoteSell } from './amm';
import { launchPrice } from './coin';
import { paceOf } from './events';
import { BOT_COINS } from './content';
import { between, pick, rand } from './rng';
import { activeBug, businessIncome, businessPrice, businessSpec, coinOf, cryptoOf, cryptoValue, customerFactor, countOf, isFrozen, levelFactor, nextUpgrade, upgradePrice, upgradeTicks, vaultRoom, workSlots, worth, wouldDump } from './selectors';
import { HUMAN, pushFeed } from './state';
import type { BusinessId, GameState, Player } from './types';

const roll = (s: GameState, p: number) => rand(s.rng, 'bots') < p;

/** Un bot joue avec exactement les mêmes actions que le joueur. */
export function botTurn(s: GameState, p: Player, slow = 1): void {
  const mind = p.bot!;
  if (isFrozen(s, p) || (s.t + p.id * rules(s).bots.stagger) % Math.round(rules(s).bots.every * slow) !== 0) return;
  const { sideShare, every } = rules(s).bots;
  if (sideShare) p.cash += (paceOf(s, p) * sideShare * every) / rules(s).time.dayTicks;
  chase(s, p);
  bug(s, p);
  if (isFrozen(s, p)) return;
  if (s.t >= mind.exitAt) return exit(s, p);
  if (s.control && s.control.nextAt - s.t < 5 * rules(s).bots.every) shelter(s, p);
  manageCoin(s, p);
  if (isFrozen(s, p)) return;
  invest(s, p);
  trade(s, p);
  speculate(s, p);
  crime(s, p);
  if (roll(s, 0.015) && vaultRoom(s, p) > 50 && p.cash > 200) {
    performMut(s, p.id, { type: 'deposit', euros: Math.min(vaultRoom(s, p), p.cash * 0.35) });
  }
}

/** Fait vivre le marché des coins entre deux réflexions : lancements, posts, petits ordres, coins abandonnés. */
export function buzzTick(s: GameState): void {
  const Z = rules(s).bots.buzz;
  const bots = s.players.filter((p) => p.bot && !isFrozen(s, p));
  if (!bots.length || (s.total !== null && s.t > s.total - 2 * rules(s).bots.exitMin)) return;
  const coins = s.coins.filter((c) => s.players[c.id].bot);
  const live = coins.filter((c) => !c.dumped);

  // Un créateur parti avec la caisse finit par effacer son coin, ce qui laisse la place à un autre.
  for (const c of coins) {
    if (c.dumped && !c.creatorSales.length && s.t - c.launchedAt > Z.closeAfter && roll(s, Z.launch)) { performMut(s, c.id, { type: 'closeCoin' }); return; }
  }
  if (live.length < Z.coinsMin && roll(s, Z.launch)) {
    const free = bots.filter((p) => !coinOf(s, p.id) && p.cash + cryptoValue(s, p) > launchPrice(s, p) * 1.5);
    if (free.length) launch(s, pick(s.rng, 'bots', free));
    return;
  }
  if (live.length && roll(s, Z.post)) {
    const c = pick(s.rng, 'bots', live);
    if (!isFrozen(s, s.players[c.id])) performMut(s, c.id, { type: 'post' });
  }
  if (!roll(s, Z.trade)) return;
  const p = pick(s.rng, 'bots', bots);
  const targets = s.coins.filter((c) => c.id !== p.id && !c.dumped);
  if (!targets.length) return;
  const c = pick(s.rng, 'bots', targets);
  const pos = p.tokens[c.id];
  const loud = rand(s.rng, 'chat') < Z.feed;
  if (pos && roll(s, c.hype < 25 ? 0.6 : 0.3)) {
    const value = quoteSell(c, pos.qty) * 0.5;
    if (performMut(s, p.id, { type: 'sellCoin', coin: c.id, fraction: 0.5 }).ok && loud && value >= 5) pushFeed(s, null, `${p.name} revend ${Math.round(value).toLocaleString('fr-FR')} € de ${c.emoji} ${c.name}.`, 'info');
    return;
  }
  const wealth = p.cash + cryptoValue(s, p);
  if (pos && pos.cost > wealth * 0.15) return;
  if (!roll(s, 0.25 + (c.hype / 100) * (s.players[c.id].reputation / 100))) return;
  // Petit ordre, plafonné pour rester à l'échelle d'un coin.
  const euros = Math.min(400, wealth * between(s.rng, 'bots', 0.01, 0.04));
  if (euros < 5) return;
  raise(s, p, euros);
  if (performMut(s, p.id, { type: 'buyCoin', coin: c.id, euros: Math.min(euros, p.cash) }).ok && (loud || !s.players[c.id].bot)) pushFeed(s, null, `${p.name} achète ${Math.round(euros).toLocaleString('fr-FR')} € de ${c.emoji} ${c.name}.`, 'info');
}

function launch(s: GameState, p: Player): void {
  raise(s, p, launchPrice(s, p));
  const free = BOT_COINS.filter((c) => !s.coins.some((x) => x.name === c.name));
  performMut(s, p.id, { type: 'launchCoin', ...pick(s.rng, 'bots', free.length ? free : BOT_COINS) });
}

/** Un bot distancé par le joueur redouble d'efforts, pour que la course reste serrée quel que soit ton rythme. */
function chase(s: GameState, p: Player): void {
  const { chase: rate, chaseMin, chaseMax, every } = rules(s).bots;
  const human = s.players[HUMAN];
  if (!rate || human.bot) return;
  const goal = worth(s, human) * (chaseMin + (chaseMax - chaseMin) * p.bot!.talent);
  const gap = goal - worth(s, p);
  if (gap > 0) p.cash += (gap * rate * every) / rules(s).time.dayTicks;
}

const canRisk = (s: GameState, p: Player, cost: number) => p.suspicion + cost < rules(s).bots.suspicionLimit[p.strategy];

function bug(s: GameState, p: Player): void {
  const b = activeBug(s);
  if (!b || p.strategy === 'legale' || b.exploitedBy.includes(p.id)) return;
  const mind = p.bot!;
  if (mind.bugSeen !== b.id) {
    mind.bugSeen = b.id;
    mind.bugGo = roll(s, rules(s).bots.bugNotice[p.strategy]) && !(b.trap && roll(s, rules(s).bots.trapSpotting[p.strategy]));
    return;
  }
  if (!mind.bugGo || !canRisk(s, p, rules(s).suspicion.bug)) return;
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
      mind.launchAt = -1;
      if (s.coins.filter((c) => s.players[c.id].bot).length < rules(s).bots.buzz.coinsMax) launch(s, p);
    }
    return;
  }
  const pos = p.tokens[own.id];
  if (!pos || own.dumped) return;
  if (roll(s, 0.5)) performMut(s, p.id, { type: 'post' });
  if (own.hype < 55 && roll(s, 0.25)) {
    const tier = rules(s).hype.partners.findLastIndex((x) => p.reputation >= x.minReputation && p.cash > x.cost * 3.5);
    if (tier >= 0) performMut(s, p.id, { type: 'partner', tier });
  }
  if (p.strategy === 'filou' && own.hype < 50 && canRisk(s, p, rules(s).suspicion.rumor) && roll(s, 0.12)) {
    performMut(s, p.id, { type: 'rumor' });
    if (isFrozen(s, p)) return;
  }
  const value = quoteSell(own, pos.qty);
  if (p.strategy === 'filou') {
    if (value > 750 && canRisk(s, p, rules(s).suspicion.dump) && roll(s, 0.1)) performMut(s, p.id, { type: 'sellCoin', coin: own.id, fraction: 1 });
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
  if (!roll(s, rules(s).bots.investBase + rules(s).bots.investTalent * p.bot!.talent)) return;
  if (p.works.length >= workSlots(s, p)) return;
  const { bots: B, time, businesses, upgrade } = rules(s);
  // Sans date de fin, un bot raisonne sur une semaine.
  const daysLeft = s.total === null ? 7 : (s.total - s.t) / time.dayTicks;
  const wealth = p.cash + cryptoValue(s, p);
  // Vise le business le plus rentable à portée, quitte à économiser un peu pour l'atteindre.
  const reach = p.bot!.talent > B.farmDreamers && countOf(p, 'atm') >= 2 ? B.reachDreamer : B.reach;
  let target: { id: BusinessId; price: number; ratio: number; site: number | null } | null = null;
  const consider = (id: BusinessId, price: number, share: number, wait: number, site: number | null) => {
    const ratio = (share * businessIncome(s, id) * customerFactor(s, p) * (daysLeft - wait / time.dayTicks)) / price;
    if (price < wealth * reach && ratio > (target?.ratio ?? 1.2 - 0.3 * p.bot!.talent)) target = { id, price, ratio, site };
  };
  for (const b of businesses) {
    if (!(b.id === 'atm' && countOf(p, 'atm') >= 3)) consider(b.id, businessPrice(s, p, b.id), 1, b.build, null);
    const site = upgrade.max ? nextUpgrade(s, p, b.id) : -1;
    if (site >= 0) consider(b.id, upgradePrice(s, b.id, p.sites[site].level), upgrade.gain, upgradeTicks(s, b.id, p.sites[site].level), site);
  }
  const goal = target as { id: BusinessId; price: number; site: number | null } | null;
  if (!goal || wealth < goal.price * 1.05) return;
  raise(s, p, goal.price);
  performMut(s, p.id, goal.site === null ? { type: 'buyBusiness', business: goal.id } : { type: 'upgrade', site: goal.site });
}

function trade(s: GameState, p: Player): void {
  const { look, lookStep, readNoise } = rules(s).bots;
  const { talent } = p.bot!;
  for (const c of s.cryptos) {
    const curve = lookStep > 1 ? c.long : c.history;
    const past = curve[curve.length - 1 - look];
    if (past === undefined) return;
    const spec = rules(s).cryptos.find((x) => x.id === c.id)!;
    if (spec.kind === 'stable' || spec.kind === 'action') continue;
    // Le talent réduit l'erreur de lecture de la courbe.
    const noise = (1 - talent) * spec.vol * readNoise * (rand(s.rng, 'bots') - 0.5);
    const signal = Math.log(c.price / past) / (look * lookStep) + noise;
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
      if (coin.dumped || value > pos.cost * rules(s).bots.coinTakeProfit || roll(s, coin.hype < 15 ? rules(s).bots.coinBored : rules(s).bots.coinWhim)) {
        performMut(s, p.id, { type: 'sellCoin', coin: coin.id, fraction: 1 });
        continue;
      }
    }
    if (coin.dumped) continue;
    const wealth = p.cash + cryptoValue(s, p);
    // Un bot déjà servi peut en reprendre, sans y mettre toute sa fortune.
    if (pos && pos.cost > wealth * rules(s).bots.coinMaxShare) continue;
    const appeal = (coin.hype / 100) * (s.players[coin.id].reputation / 100);
    if (!roll(s, appeal * rules(s).bots.coinAppetite)) continue;
    const euros = wealth * between(s.rng, 'bots', rules(s).bots.coinStakeMin, rules(s).bots.coinStakeMax);
    if (euros < 15) continue;
    raise(s, p, euros);
    performMut(s, p.id, { type: 'buyCoin', coin: coin.id, euros: Math.min(euros, p.cash) });
  }
}

/** Avant un contrôle de la banque : met le compte à l'abri, sans rien construire de plus. */
function shelter(s: GameState, p: Player): void {
  const euros = Math.min(vaultRoom(s, p), p.cash * 0.9);
  if (euros > 50) performMut(s, p.id, { type: 'deposit', euros });
}

function crime(s: GameState, p: Player): void {
  if (!canRisk(s, p, rules(s).suspicion.rob) || !roll(s, rules(s).bots.robChance[p.strategy])) return;
  const targets = s.players.filter((o) => o.bot && o.id !== p.id && o.vault > 500);
  if (targets.length) performMut(s, p.id, { type: 'rob', target: pick(s.rng, 'bots', targets).id });
}

/** Fin de partie : tout vendre, acheter la place manquante, remplir le coffre. */
function exit(s: GameState, p: Player): void {
  for (const id of Object.keys(p.crypto)) performMut(s, p.id, { type: 'sellCrypto', crypto: id, fraction: 1 });
  for (const coin of s.coins) {
    if (!p.tokens[coin.id]) continue;
    if (coin.id !== p.id) performMut(s, p.id, { type: 'sellCoin', coin: coin.id, fraction: 1 });
    else if (p.strategy === 'filou' && p.suspicion + rules(s).suspicion.dump < 100) performMut(s, p.id, { type: 'sellCoin', coin: coin.id, fraction: 1 });
    else if (!wouldDump(s, coin, 0.45)) performMut(s, p.id, { type: 'sellCoin', coin: coin.id, fraction: 0.45 });
  }
  if (isFrozen(s, p)) return;
  for (let i = 0; i < 12; i++) {
    let best: { id: BusinessId; gain: number } | null = null;
    if (p.works.length >= workSlots(s, p)) break;
    // La place des chantiers qui finiront à temps compte déjà.
    const coming = p.works.reduce((sum, w) => sum + businessSpec(s, w.id).capacity * (w.site === null ? 1 : levelFactor(s, 1) - 1), 0);
    for (const b of rules(s).businesses) {
      const price = businessPrice(s, p, b.id);
      if (p.cash < price || (s.total !== null && b.build && s.t + b.build + rules(s).bots.every > s.total)) continue;
      const gain = Math.min(p.cash - price, vaultRoom(s, p) + coming + b.capacity) - Math.min(p.cash, vaultRoom(s, p) + coming);
      if (gain > 1 && gain > (best?.gain ?? 0)) best = { id: b.id, gain };
    }
    if (!best) break;
    performMut(s, p.id, { type: 'buyBusiness', business: best.id });
  }
  if (p.cash > 1 && vaultRoom(s, p) > 1) performMut(s, p.id, { type: 'deposit', euros: Math.min(p.cash, vaultRoom(s, p)) });
}
