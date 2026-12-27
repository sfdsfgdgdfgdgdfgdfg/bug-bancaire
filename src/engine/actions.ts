import { rules } from '../config/balance';
import { newPool, poolPrice, quoteBuy, quoteSell } from './amm';
import { companyAction } from './companies';
import { casinoAction } from './casino';
import { DEAD, coinAction, launchPrice, postTo, tire } from './coin';
import { adAction } from './ads';
import { friendCoinAction } from './friendCoins';
import { estatePlay, propertyAction } from './estate';
import { introAction, introDone, newsAction } from './intro';
import { manageAction } from './manage';
import { gainAudience } from './crowd';
import { chance, say } from './chat';
import { resolveEvent } from './events';
import { claimMission } from './missions';
import { lifeAction, robOdds } from './life';
import { hasBankPerk } from './dividends';
import { rand } from './rng';
import { lawyerAction } from './calm';
import { taxAction } from './tax';
import { activeBug, bugPrice, buildTicks, businessPrice, businessSpec, coinOf, cryptoOf, cryptoRoom, cryptoSpec, isFrozen, isUpgrading, levelFactor, perk, upgradePrice, upgradeTicks, vaultCapacity, vaultRoom, workSlots, wouldDump } from './selectors';
import { cloneState, pushFeed } from './state';
import type { Action, BusinessId, Coin, GameState, Outcome, Player, Tone, Work } from './types';

const EPS = 1e-6;
const eur = (n: number) => `${Math.round(n).toLocaleString('fr-FR')} €`;
const no = (message: string): Outcome => ({ ok: false, message });
const yes = (message: string, tone: Tone = 'good', gain?: number): Outcome => ({ ok: true, message, tone, gain });
const clamp = (n: number) => Math.min(100, Math.max(0, n));
const validAmount = (n: number) => Number.isFinite(n) && n > 0;
const validFraction = (n: number) => validAmount(n) && n <= 1;

export function recordMove(s: GameState, p: Player, label: string, gain: number): void {
  if (gain > 0 && gain > (p.best?.gain ?? 0)) p.best = { t: s.t, label, gain };
  if (gain < 0 && gain < (p.worst?.gain ?? 0)) p.worst = { t: s.t, label, gain };
}

export function changeReputation(p: Player, delta: number): void {
  p.reputation = clamp(p.reputation + delta);
}

/** Ajoute de la suspicion pour un acte louche. À 100, la banque gèle le compte et saisit 40 % du non protégé. */
export function addSuspicion(s: GameState, p: Player, amount: number): void {
  const S = rules(s).suspicion;
  p.shadyToday = true;
  p.suspicion = clamp(p.suspicion + amount * (1 - 0.12 * perk(p, 'avocat')) * (hasBankPerk(s, p, 10) ? 0.75 : 1));
  if (p.suspicion < 100) return;
  if (hasBankPerk(s, p, 75)) {
    p.suspicion = S.afterFreeze;
    pushFeed(s, null, 'La banque voulait geler ton compte. Tu en possèdes trop, elle abandonne.', 'good');
    return;
  }

  const seizure = S.seizure * (1 - 0.25 * perk(p, 'banquier'));
  const keep = 1 - seizure;
  let lost = p.cash * seizure;
  p.cash *= keep;
  for (const c of s.cryptos) {
    const pos = p.crypto[c.id];
    if (!pos) continue;
    lost += pos.qty * c.price * seizure;
    pos.qty *= keep;
    pos.cost *= keep;
  }
  for (const c of s.coins) {
    const pos = p.tokens[c.id];
    if (!pos) continue;
    lost += quoteSell(c, pos.qty) - quoteSell(c, pos.qty * keep);
    pos.qty *= keep;
    pos.cost *= keep;
  }
  p.frozenUntil = s.t + S.freezeTicks;
  p.stats.freezes++;
  changeReputation(p, rules(s).reputation.freeze);
  recordMove(s, p, 'Compte gelé et saisie', -lost);
  pushFeed(s, null, `Compte de ${p.name} gelé. ${eur(lost)} saisis.`, 'bad');
  say(s, 'freeze', { who: p.name }, undefined, [p.id]);
}

/** Termine un chantier : le business ouvre, ou gagne un niveau. */
export function completeWork(p: Player, w: Work): void {
  if (w.site === null) { p.sites.push({ id: w.id, level: 0 }); p.stats.built++; } else { p.sites[w.site].level++; p.stats.upgraded++; }
}

function startBuild(s: GameState, p: Player, id: BusinessId): void {
  const work: Work = { id, site: null, startsAt: s.t, endsAt: businessSpec(s, id).build ? s.t + buildTicks(p, businessSpec(s, id).build) : s.t };
  if (work.endsAt === s.t) completeWork(p, work); else p.works.push(work);
}

function sellCryptoFor(s: GameState, p: Player, id: string, fraction: number, bonusCap: number): { proceeds: number; bonus: number } {
  const c = cryptoOf(s, id)!;
  const pos = p.crypto[id];
  const qty = pos.qty * fraction;
  const cost = pos.cost * fraction;
  const proceeds = qty * c.price;
  const bonus = Math.min(proceeds, bonusCap);
  pos.qty -= qty;
  pos.cost -= cost;
  if (fraction === 1 || pos.qty * c.price < EPS) delete p.crypto[id];
  p.cash += proceeds + bonus;
  p.stats.trades++;
  p.stats.tradeGain += Math.max(0, proceeds - cost);
  if (!bonus) recordMove(s, p, `Vente de ${cryptoSpec(s, id).name}`, proceeds - cost);
  return { proceeds, bonus };
}

function buyCoinFor(p: Player, coin: Coin, euros: number): number {
  const qty = quoteBuy(coin, euros);
  coin.euros += euros;
  coin.tokens -= qty;
  p.cash -= euros;
  const pos = (p.tokens[coin.id] ??= { qty: 0, cost: 0 });
  pos.qty += qty;
  pos.cost += euros;
  return qty;
}

function exploit(s: GameState, p: Player, cryptoId?: string): Outcome {
  const bug = activeBug(s);
  if (!bug) return no('Trop tard, le bug est corrigé.');
  if (bug.exploitedBy.includes(p.id)) return no('Tu as déjà exploité ce bug.');

  if (bug.trap) {
    bug.exploitedBy.push(p.id);
    p.stats.traps++;
    changeReputation(p, rules(s).reputation.trap);
    addSuspicion(s, p, rules(s).suspicion.trap);
    if (chance(s, 0.4)) say(s, 'trap', { who: p.name }, undefined, [p.id]);
    return yes(`C’était un piège de la banque. Suspicion +${rules(s).suspicion.trap}.`, 'bad');
  }

  let gain = 0;
  let message = '';
  if (bug.kind === 'prix') {
    const b = businessSpec(s, bug.business);
    const full = businessPrice(s, p, b.id);
    const price = bugPrice(s, p, bug);
    if (p.cash + EPS < price) return no(`Il te faut ${eur(price)} sur le compte.`);
    if (p.works.length >= workSlots(s, p)) return no('Tous tes chantiers sont occupés.');
    p.cash = Math.max(0, p.cash - price);
    startBuild(s, p, bug.business);
    gain = full - price;
    message = `${b.name} acheté ${eur(price)} au lieu de ${eur(full)}.`;
  } else if (bug.kind === 'double') {
    if (!cryptoId || !p.crypto[cryptoId]) return no('Choisis une crypto que tu possèdes.');
    gain = sellCryptoFor(s, p, cryptoId, 1, rules(s).bugs.doubleMaxBonus).bonus;
    message = `Vente payée en double : ${eur(gain)} de bonus.`;
  } else {
    const other = s.players[bug.swapWith[p.id]];
    // L'échange est plafonné pour qu'un seul bug ne décide pas de toute la partie.
    const max = rules(s).bugs.swapMaxGain;
    gain = Math.max(-max, Math.min(max, other.cash - p.cash));
    p.cash += gain;
    other.cash -= gain;
    if (other.bot) recordMove(s, other, `Solde échangé par ${p.name}`, -gain);
    message = `Soldes échangés avec ${other.name} : ${gain >= 0 ? '+' : ''}${eur(gain)}.`;
  }
  bug.exploitedBy.push(p.id);
  p.stats.bugs++;
  p.xp += rules(s).life.xp.bug;
  recordMove(s, p, bug.kind === 'prix' ? `${businessSpec(s, bug.business).name} à prix cassé` : bug.kind === 'double' ? 'Vente payée double' : 'Échange de soldes', gain);
  changeReputation(p, rules(s).reputation.bug);
  addSuspicion(s, p, rules(s).suspicion.bug);
  if (!p.bot) introDone(s, 'bug');
  return yes(message, gain >= 0 ? 'good' : 'bad', gain);
}

/** Version interne qui modifie `s`. À réserver au moteur : le reste du code passe par `applyAction`. */
export function performMut(s: GameState, playerId: number, action: Action): Outcome {
  const p = s.players[playerId];
  if (!p) return no('Joueur inconnu.');
  if (s.finished) return no('La semaine est terminée.');
  if (action.type !== 'friend' && action.type !== 'news' && action.type !== 'friendTrade' && action.type !== 'shareValues' && isFrozen(s, p)) return no('Ton compte est gelé.');
  const own = coinOf(s, p.id);

  switch (action.type) {
    case 'buyCrypto': {
      const c = cryptoOf(s, action.crypto);
      if (!c || !validAmount(action.euros)) return no('Montant invalide.');
      if (action.euros > p.cash + EPS) return no('Pas assez d’argent sur le compte.');
      const room = cryptoRoom(s, p, c.id);
      if (room < 1) return no('Plafond atteint pour ce titre.');
      const euros = Math.min(action.euros, p.cash, room);
      const pos = (p.crypto[c.id] ??= { qty: 0, cost: 0 });
      pos.qty += euros / c.price;
      pos.cost += euros;
      p.cash -= euros;
      p.stats.trades++;
      return yes(`${eur(euros)} de ${cryptoSpec(s, c.id).name} achetés.`);
    }
    case 'sellCrypto': {
      if (!cryptoOf(s, action.crypto) || !validFraction(action.fraction)) return no('Montant invalide.');
      const pos = p.crypto[action.crypto];
      if (!pos) return no('Tu n’en possèdes pas.');
      const cost = pos.cost * action.fraction;
      const { proceeds } = sellCryptoFor(s, p, action.crypto, action.fraction, 0);
      const gain = proceeds - cost;
      return yes(`Vendu pour ${eur(proceeds)} (${gain >= 0 ? '+' : ''}${eur(gain)}).`, gain >= 0 ? 'good' : 'bad', gain);
    }
    case 'launchCoin': {
      const name = action.name.trim().slice(0, 16);
      if (own) return no('Supprime d’abord ton coin actuel.');
      if (!name || !action.emoji) return no('Il manque un nom ou un emoji.');
      const cost = launchPrice(s, p);
      if (p.cash + EPS < cost) return no(`Il te faut ${eur(cost)}.`);
      const coin: Coin = {
        id: p.id, name, emoji: action.emoji, slogan: action.slogan.trim().slice(0, 60), launchedAt: s.t,
        ...newPool(), hype: rules(s).coin.startHype, history: [], long: [], creatorSales: [], dumped: false,
        audience: 0, fatigue: 0, crowd: { tokens: 0, euros: 0 }, orders: [], wish: 0, wishUntil: 0, lastTheme: -1, question: null, nextQuestionAt: s.t + 2, asked: [], lastLive: -1e6, burned: 0, until: '', lastPost: -1e6, lastPartner: -1e6, lastRumor: -1e6,
      };
      coin.history.push(poolPrice(coin));
      if (rules(s).history.long) coin.long.push(poolPrice(coin));
      s.coins.push(coin);
      buyCoinFor(p, coin, Math.min(p.cash, cost));
      coin.history.push(poolPrice(coin));
      pushFeed(s, null, `${p.name} lance ${coin.emoji} ${coin.name}.`, 'info');
      gainAudience(s, coin, rules(s).coin.crowd.launch / (1 + (p.stats.coinsClosed ?? 0)));
      say(s, 'launch', { who: p.name, coin: name }, undefined, [p.id]);
      return yes(`${coin.name} est en ligne !`);
    }
    case 'buyCoin': {
      const coin = coinOf(s, action.coin);
      if (!coin || !validAmount(action.euros)) return no('Montant invalide.');
      if (coin === own && coin.dumped) return no(DEAD);
      if (action.euros > p.cash + EPS) return no('Pas assez d’argent sur le compte.');
      const euros = Math.min(action.euros, p.cash);
      buyCoinFor(p, coin, euros);
      return yes(`${eur(euros)} de ${coin.name} achetés.`);
    }
    case 'sellCoin': {
      const coin = coinOf(s, action.coin);
      if (!coin || !validFraction(action.fraction)) return no('Montant invalide.');
      const pos = p.tokens[coin.id];
      if (!pos) return no('Tu n’en possèdes pas.');
      const dump = own === coin && wouldDump(s, coin, action.fraction);
      const qty = pos.qty * action.fraction;
      const cost = pos.cost * action.fraction;
      const proceeds = quoteSell(coin, qty);
      coin.euros -= proceeds;
      coin.tokens += qty;
      if (own === coin) coin.creatorSales.push({ t: s.t, qty });
      pos.qty -= qty;
      pos.cost -= cost;
      if (action.fraction === 1) delete p.tokens[coin.id];
      p.cash += proceeds;
      const gain = proceeds - cost;
      p.stats.tradeGain += Math.max(0, gain);
      recordMove(s, p, `Vente de ${coin.name}`, gain);
      if (dump) {
        coin.dumped = true;
        coin.hype = 0;
        p.stats.dumps++;
        pushFeed(s, null, `${p.name} liquide ${coin.emoji} ${coin.name} d’un coup.`, 'bad');
        say(s, 'dump', { who: p.name, coin: coin.name }, undefined, [p.id]);
        changeReputation(p, rules(s).reputation.dump);
        addSuspicion(s, p, rules(s).suspicion.dump);
      }
      return yes(`Vendu pour ${eur(proceeds)} (${gain >= 0 ? '+' : ''}${eur(gain)}).`, gain >= 0 && !dump ? 'good' : 'bad', gain);
    }
    case 'post': {
      if (!own) return no('Lance d’abord ton coin.');
      if (own.dumped) return no(DEAD);
      const H = rules(s).hype.post;
      if (s.t < own.lastPost + H.cooldown) return no('Attends un peu avant le prochain post.');
      own.lastPost = s.t;
      p.stats.posts++;
      const theme = action.theme === undefined ? undefined : Math.floor(action.theme);
      if (theme !== undefined && !(theme >= 0 && theme <= 2)) return no('Thème inconnu.');
      if (theme !== undefined && !p.bot) return postTo(s, p, own, theme);
      own.hype = clamp(own.hype + H.hype);
      changeReputation(p, H.reputation);
      const bought = gainAudience(s, own, rules(s).coin.crowd.post);
      return yes(`Post publié, hype +${H.hype}.${bought >= 1 ? ` ${eur(bought)} d’achats.` : ''}`);
    }
    case 'partner': {
      if (!own) return no('Lance d’abord ton coin.');
      if (own.dumped) return no(DEAD);
      const deal = rules(s).hype.partners[action.tier];
      if (!deal) return no('Contrat inconnu.');
      if (p.reputation < deal.minReputation) return no(`Réputation ${deal.minReputation} requise.`);
      if (s.t < own.lastPartner + rules(s).hype.partnerCooldown) return no('Un partenariat est déjà en cours.');
      if (p.cash + EPS < deal.cost) return no('Pas assez d’argent sur le compte.');
      p.cash = Math.max(0, p.cash - deal.cost);
      own.lastPartner = s.t;
      const f = tire(s, own, 'partner');
      own.hype = clamp(own.hype + deal.hype * f);
      changeReputation(p, rules(s).hype.partnerReputation);
      pushFeed(s, null, `${deal.name} fait la promo de ${own.emoji} ${own.name}.`, 'info');
      const crowd = rules(s).coin.crowd;
      if (!crowd.on) return yes(`Contrat signé. Hype +${deal.hype}.`);
      const luck = crowd.luckMin + (crowd.luckMax - crowd.luckMin) * rand(s.rng, 'actions');
      const bought = gainAudience(s, own, deal.audience * luck * f);
      return yes(`${luck < 0.7 ? 'La pub passe mal' : luck > 1.25 ? 'La pub cartonne' : 'La pub tourne'} : ${eur(bought)} d’achats pour l’instant.`, luck < 0.7 ? 'info' : 'good');
    }
    case 'rumor': {
      if (!own) return no('Lance d’abord ton coin.');
      if (own.dumped) return no(DEAD);
      const H = rules(s).hype.rumor;
      if (s.t < own.lastRumor + H.cooldown) return no('La dernière rumeur tourne encore.');
      own.lastRumor = s.t;
      own.hype = clamp(own.hype + H.hype * tire(s, own, 'rumor'));
      p.stats.rumors++;
      pushFeed(s, null, `Rumeur : ${own.emoji} ${own.name} bientôt accepté en supermarché ?`, 'info');
      changeReputation(p, rules(s).reputation.rumor);
      addSuspicion(s, p, rules(s).suspicion.rumor);
      gainAudience(s, own, rules(s).coin.crowd.rumor);
      return yes(`La rumeur court. Hype +${H.hype}, suspicion +${rules(s).suspicion.rumor}.`, 'bad');
    }
    case 'buyBusiness': {
      const b = rules(s).businesses.find((x) => x.id === action.business);
      if (!b) return no('Business inconnu.');
      const price = businessPrice(s, p, b.id);
      if (p.cash + EPS < price) return no(`Il te faut ${eur(price)} sur le compte.`);
      if (p.works.length >= workSlots(s, p)) return no('Tous tes chantiers sont occupés.');
      p.cash = Math.max(0, p.cash - price);
      startBuild(s, p, b.id);
      changeReputation(p, rules(s).reputation.business);
      if (b.id === 'farm' && chance(s, 0.5)) say(s, 'farm', { who: p.name }, undefined, [p.id]);
      if (b.build) return yes(`Chantier lancé : ${b.name}.`);
      return yes(`${b.name} acheté. Coffre : +${b.capacity.toLocaleString('fr-FR')} € de place.`);
    }
    case 'deposit': {
      if (!validAmount(action.euros)) return no('Montant invalide.');
      if (vaultCapacity(s, p) === 0) return no('Achète un business pour avoir un coffre.');
      if (vaultRoom(s, p) < EPS) return no('Ton coffre est plein.');
      if (action.euros > p.cash + EPS) return no('Pas assez d’argent sur le compte.');
      const euros = Math.min(action.euros, p.cash, vaultRoom(s, p));
      p.cash -= euros;
      p.vault += euros;
      p.stats.deposited += euros;
      return yes(`${eur(euros)} à l’abri.`);
    }
    case 'withdraw': {
      if (!s.control) return no('Le coffre reste fermé jusqu’à la fin.');
      if (!validAmount(action.euros) || p.vault < EPS) return no('Montant invalide.');
      const euros = Math.min(action.euros, p.vault);
      const kept = euros * (1 - rules(s).control.withdrawFee);
      p.vault -= euros;
      p.cash += kept;
      return yes(`${eur(kept)} retirés, frais compris.`, 'info');
    }
    case 'upgrade': {
      const site = p.sites[action.site];
      if (!site || site.level >= rules(s).upgrade.max) return no('Rien à améliorer.');
      if (isUpgrading(p, action.site)) return no('Déjà en travaux.');
      if (p.works.length >= workSlots(s, p)) return no('Tous tes chantiers sont occupés.');
      const price = upgradePrice(s, site.id, site.level);
      if (p.cash + EPS < price) return no(`Il te faut ${eur(price)} sur le compte.`);
      p.cash = Math.max(0, p.cash - price);
      p.works.push({ id: site.id, site: action.site, startsAt: s.t, endsAt: s.t + buildTicks(p, upgradeTicks(s, site.id, site.level)) });
      return yes(`Travaux lancés : ${businessSpec(s, site.id).name}, revenu x${levelFactor(s, site.level + 1).toLocaleString('fr-FR')}.`);
    }
    case 'choose':
      return p.bot ? no('Réservé au joueur.') : resolveEvent(s, p, action.event, action.choice);
    case 'claim':
      return p.bot ? no('Réservé au joueur.') : claimMission(s, p, action.mission);
    case 'autoDeposit':
      if (!rules(s).realTime) return no('Réservé aux parties en temps réel.');
      p.autoDeposit = action.on;
      return yes(action.on ? 'Tes revenus iront droit au coffre.' : 'Tes revenus restent sur ton compte.', 'info');
    case 'found': case 'firm': case 'grow': case 'list': case 'sellCompany': case 'buyBank':
      return p.bot ? no('Réservé au joueur.') : companyAction(s, p, action);
    case 'property':
      return p.bot ? no('Réservé au joueur.') : propertyAction(s, p, action);
    case 'collect': case 'handwork': case 'request':
      return p.bot ? no('Réservé au joueur.') : estatePlay(s, p, action);
    case 'intro':
      return p.bot ? no('Réservé au joueur.') : introAction(s, p, action);
    case 'news':
      return p.bot ? no('Réservé au joueur.') : newsAction(s, p);
    case 'ad':
      return p.bot ? no('Réservé au joueur.') : adAction(s, p, action);
    case 'lawyer':
      return p.bot || !rules(s).life.on ? no('Pas dans cette partie.') : lawyerAction(s, p);
    case 'tax':
      return p.bot || !rules(s).tax.on ? no('Pas dans cette partie.') : taxAction(s, p, action);
    case 'buyShare': case 'sellShare': case 'friendTrade': case 'shareValues':
      return p.bot ? no('Réservé au joueur.') : friendCoinAction(s, p, action);
    case 'friend': {
      if (p.bot || !Number.isFinite(action.euros)) return no('Impossible.');
      p.cash = Math.max(0, p.cash + action.euros);
      if (action.won) { p.stats.duels++; p.xp += rules(s).life.xp.duel; } else if (action.won === false) p.stats.duelsLost++;
      return yes(action.label, action.won === false ? 'bad' : action.won ? 'good' : 'info');
    }
    case 'restock': case 'setPrice': case 'repair':
      return p.bot ? no('Réservé au joueur.') : manageAction(s, p, action);
    case 'live': case 'answer': case 'burn': case 'closeCoin':
      return coinAction(s, p, action);
    case 'casino':
      return p.bot || !rules(s).life.on ? no('Pas dans cette partie.') : casinoAction(s, p, action.play);
    case 'job':
    case 'street':
    case 'duel':
    case 'dodgeDuel':
    case 'perk':
      return p.bot || !rules(s).life.on ? no('Pas dans cette partie.') : lifeAction(s, p, action);
    case 'retire':
      if (p.bot || s.total !== null) return no('Cette partie a une date de fin.');
      s.finished = true;
      return yes('Partie arrêtée.', 'info');
    case 'rob': {
      const R = rules(s).rob;
      const target = s.players[action.target];
      // Le coffre de l'humain est garanti inviolable.
      if (!target || target.id === p.id || !target.bot) return no('Cible impossible.');
      if (s.t < p.lastRob + R.cooldown) return no('Trop tôt après le dernier braquage.');
      if (target.vault < R.minVault) return no('Ce coffre est presque vide.');
      p.lastRob = s.t;
      // Dans les modes longs, un gros coup se joue : l'adresse compte plus que la chance.
      const odds = rules(s).life.on && action.skill !== undefined ? robOdds(p, action.skill) : R.success;
      const success = rand(s.rng, 'actions') < odds;
      changeReputation(p, rules(s).reputation.rob);
      let gain: number;
      if (success) {
        gain = Math.min(target.vault * R.lootRatio, R.lootMax);
        target.vault -= gain;
        p.cash += gain;
        target.stats.stolenFrom += gain;
        p.stats.robs++;
        recordMove(s, target, `Braqué par ${p.name}`, -gain);
        recordMove(s, p, `Braquage de ${target.name}`, gain);
        pushFeed(s, null, `${p.name} braque ${target.name} : ${eur(gain)} envolés.`, 'bad');
        say(s, 'robbed', { who: p.name }, target.id);
      } else {
        gain = -p.cash * R.fineRatio;
        p.cash += gain;
        p.stats.robFails++;
        recordMove(s, p, `Braquage raté chez ${target.name}`, gain);
        say(s, 'robFail', { who: p.name }, target.id);
      }
      addSuspicion(s, p, rules(s).suspicion.rob);
      return success ? yes(`Braquage réussi : +${eur(gain)}.`, 'good', gain) : yes(`Raté ! Amende de ${eur(-gain)}.`, 'bad', gain);
    }
    case 'exploitBug':
      return exploit(s, p, action.crypto);
  }
}

/** Applique une action et renvoie un nouvel état. L'état reçu n'est pas modifié. */
export function applyAction(state: GameState, playerId: number, action: Action): { state: GameState; outcome: Outcome } {
  const next = cloneState(state);
  const outcome = performMut(next, playerId, action);
  return outcome.ok ? { state: next, outcome } : { state, outcome };
}
