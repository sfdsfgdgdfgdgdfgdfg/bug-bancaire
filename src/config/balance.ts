/**
 * TOUS les réglages du jeu. Rien d'autre à modifier pour équilibrer.
 * Montants en euros fictifs, probabilités entre 0 et 1.
 *
 * RAPIDE est la référence. SEMAINE reprend ses proportions sur une vraie semaine, INFINI part de SEMAINE.
 */
export type Mode = 'rapide' | 'semaine' | 'infini';
export type BusinessId = 'atm' | 'laundry' | 'kebab' | 'truck' | 'gym' | 'farm' | 'club' | 'casino';
export interface BusinessSpec { id: BusinessId; name: string; price: number; income: number; capacity: number; marketLinked: boolean; /** Durée de construction. */ build: number }
export interface CryptoSpec { id: string; name: string; symbol: string; kind: 'stable' | 'classique' | 'volatile'; price: number; drift: number; vol: number; trend: number }

const RAPIDE = {
  /** Durée réelle d'un battement du moteur, en secondes. Toutes les durées de ce fichier sont en battements. */
  tickSeconds: 1,
  /** Vrai : la partie suit l'horloge réelle et continue appli fermée. */
  realTime: false,
  time: { days: 7, dayTicks: 85, dayStartHour: 8, dayEndHour: 20 },
  /** Courbes : `recent` points à chaque battement, puis un point long tous les `every` battements. */
  history: { recent: 2000, every: 1, long: 0 },

  start: { cash: 1000, reputation: 50, suspicion: 0 },

  /** drift et vol sont par battement. Le régime (hausse ou baisse) change toutes les regimeMin à regimeMax battements. */
  cryptos: <CryptoSpec[]>[
    { id: 'dodo', name: 'EuroDodo', symbol: 'DODO', kind: 'stable', price: 1, drift: 0.00012, vol: 0.0006, trend: 0 },
    { id: 'pantoufle', name: 'Pantoufle', symbol: 'PTF', kind: 'stable', price: 10, drift: 0.00018, vol: 0.0011, trend: 0 },
    { id: 'quiche', name: 'Bitquiche', symbol: 'BQC', kind: 'classique', price: 420, drift: 0.0001, vol: 0.0065, trend: 0.0052 },
    { id: 'nouille', name: 'Éthernouille', symbol: 'ETN', kind: 'classique', price: 38, drift: 0.0001, vol: 0.008, trend: 0.0062 },
    { id: 'goeland', name: 'Turbogoéland', symbol: 'TGL', kind: 'volatile', price: 2.4, drift: 0, vol: 0.018, trend: 0.0105 },
    { id: 'chaos', name: 'Chaosette', symbol: 'CHO', kind: 'volatile', price: 0.08, drift: 0, vol: 0.023, trend: 0.0125 },
  ],
  market: { regimeMin: 18, regimeMax: 45, stablePull: 0.15, floorRatio: 0.02 },

  coin: {
    launchCost: 200,
    virtualEuros: 1000,
    virtualTokens: 1_000_000,
    startHype: 35,
    hypeDecay: 0.45,
    /** Les ventes du créateur sont cumulées sur cette durée pour détecter une vente massive. */
    dumpWindow: 60,
    dumpThreshold: 0.5,
    /** Petits acheteurs (modes longs). `pace` : chance d'un ordre par battement, puis part de l'écart achetée ou vendue. Public gagné au lancement et par post. Une pub touche entre `luckMin` et `luckMax` fois son public prévu. */
    crowd: { on: false, pace: 0.45, buy: 0.05, sell: 0.03, panic: 0.35, launch: 70, post: 15, rumor: 450, luckMin: 0.35, luckMax: 1.6 },
  },

  hype: {
    post: { hype: 9, reputation: 1, cooldown: 18 },
    partners: [
      { name: 'Micro-influenceur', cost: 80, hype: 18, audience: 400, minReputation: 0 },
      { name: 'Club de pétanque pro', cost: 250, hype: 34, audience: 1150, minReputation: 60 },
      { name: 'Star de la télé-réalité', cost: 700, hype: 60, audience: 3000, minReputation: 78 },
    ],
    partnerCooldown: 45,
    partnerReputation: 2,
    rumor: { hype: 42, cooldown: 30 },
  },

  businesses: <BusinessSpec[]>[
    { id: 'atm', name: 'Distributeur', price: 300, income: 150, capacity: 500, marketLinked: false, build: 0 },
    { id: 'kebab', name: 'Kebab', price: 1500, income: 950, capacity: 3000, marketLinked: false, build: 0 },
    { id: 'farm', name: 'Ferme de minage', price: 3500, income: 3000, capacity: 8000, marketLinked: true, build: 0 },
  ],
  /** Chaque exemplaire déjà possédé renchérit le suivant (même business) de cette part. Évite d'empiler sans réfléchir. */
  businessPriceGrowth: 0.4,
  /** Améliorations : `max` niveaux, coût et durée en part du prix et de la construction x niveau visé, gain par niveau. */
  upgrade: { max: 0, cost: 0.6, gain: 0.5, time: 0.5 },
  /** Chantiers simultanés, plus un à chaque palier de business possédés. */
  slots: { base: 99, more: <number[]>[] },
  farm: { minFactor: 0.4, maxFactor: 2 },

  suspicion: {
    bug: 10, trap: 25, rumor: 15, dump: 35, rob: 35, cleanDay: -5,
    freezeTicks: 30, seizure: 0.4, afterFreeze: 40,
  },

  reputation: {
    /** Effet sur les clients des business : revenu x (1 ± bonus) entre 0 et 100 de réputation, neutre à 50. */
    incomeBonus: 0.35,
    cleanDay: 10, business: 2, bug: -7, trap: -8, rumor: -8, dump: -40, rob: -5, freeze: -10,
  },

  rob: { success: 0.6, lootRatio: 0.45, lootMax: 2500, fineRatio: 0.12, cooldown: 60, minVault: 200 },

  bugs: {
    perDayMin: 1, perDayMax: 2, durationMin: 10, durationMax: 15,
    firstAt: 45, marginEnd: 22, trapChance: 0.27,
    discount: 0.65, doubleMaxBonus: 500, swapMaxGain: 500,
    /** À partir de ce jour (1 à 7), la ferme peut être bradée. */
    farmFromDay: 4,
    earlyPool: <BusinessId[]>['atm', 'kebab', 'kebab'], latePool: <BusinessId[]>['kebab', 'farm'],
  },

  bots: {
    /** Un bot réfléchit une fois tous les `every` battements, décalé de `stagger` par bot. */
    every: 3, stagger: 1,
    /** Lecture de la tendance : `look` points de courbe espacés de `lookStep` battements, erreur `readNoise`. */
    look: 11, lookStep: 1, readNoise: 1.2,
    talentMin: 0.4, talentMax: 1,
    launchChance: 0.28,
    launchFrom: 80, launchTo: 230,
    /** Début du repli vers le coffre, en battements avant la fin. */
    exitMin: 35, exitMax: 125,
    coinAppetite: 0.4, coinStakeMin: 0.04, coinStakeMax: 0.12, coinMaxShare: 0.3,
    /** Revente d'un memecoin : objectif de gain, lassitude quand la hype est basse, coup de tête. */
    coinTakeProfit: 2, coinBored: 0.06, coinWhim: 0.004,
    /** Talent à partir duquel un bot économise pour une ferme. */
    farmDreamers: 0.6,
    /** Un bot vise un business coûtant jusqu'à tant de fois sa fortune disponible. */
    reach: 1, reachDreamer: 1.8,
    /** Chance d'acheter un business abordable à chaque réflexion : base + talent x bonus. */
    investBase: 0.3, investTalent: 0.4,
    /** Les bots ont aussi leurs petites affaires, comme tes événements et missions : part de leur fortune par jour. */
    sideShare: 0,
    /** Course serrée : part de l'écart avec le patrimoine du joueur que les bots en retard rattrapent par jour, et cible selon le talent. */
    chase: 0, chaseMin: 0.5, chaseMax: 1.25,
    chatterChance: 0.035,
    trapSpotting: { legale: 1, filou: 0.5, mixte: 0.4 },
    suspicionLimit: { legale: 0, filou: 100, mixte: 60 },
    robChance: { legale: 0, filou: 0.1, mixte: 0.006 },
  },
  /** Événements à choix : un toutes les `min` à `max` durées, `queue` en attente au plus. Mise = part de la fortune. */
  events: { min: 0, max: 0, queue: 0, stakeShare: 0.05, stakeMin: 40 },
  /** Missions proposées en même temps, remplacées dès qu'elles sont réussies. Les `fullPerDay` premières du jour paient plein tarif. */
  missions: { perDay: 0, fullPerDay: 3, reward: 0.8, reputation: 4, suspicion: -8 },
  /** Vie de quartier (modes longs) : petits boulots, rue, niveaux, duels, collection. Tout est coupé en partie rapide. */
  life: {
    on: false,
    /** Paie de base : fixe + part de la fortune. Un score de 60 la paie en entier. */
    wageBase: 25, wageShare: 0.007,
    /** Difficulté des boulots (facile, normal, dur, infernal) : multiplicateur de paie. Sous `passMark`, rien n'est payé. `unlock` au niveau d'avant ouvre le suivant. */
    tierPay: [0.4, 1, 1.9, 3.2], passMark: 40, unlock: 70,
    /** Boulots et pourboires payés plein tarif chaque jour, puis à taux réduit. On peut jouer sans limite. */
    fullJobs: 10, fullTips: 200, tiredRate: 0.25,
    tipShare: 0.05,
    /** Un boulot noté 40 ou plus avance chaque chantier de cette part de sa durée. */
    speedUp: 0.03,
    itemJob: 0.2, itemVip: 0.35,
    setBonus: 0.03,
    xp: { base: 40, perLevel: 35, job: 10, build: 20, mission: 20, choice: 12, bug: 20, duel: 15 },
    duel: { min: 1, max: 1, bet: 3 },
    /** Flash info : une crypto bouge de `move`, dans le sens annoncé avec la probabilité `truth`. */
    flash: { min: 0, max: 0, lengthMin: 1, lengthMax: 1, moveMin: 0.015, moveMax: 0.04, truth: 0.68 },
  },
  /** Contrôle de la banque (mode infini) : tous les `days` jours, prend `seizure` de ce qui n'est pas au coffre. */
  control: { days: 0, hour: 20, seizure: 0.25, goalBase: 1500, goalPower: 1.7, bonus: 0.03, withdrawFee: 0.1 },
};
export type Balance = typeof RAPIDE;

/** Un battement de 10 s : 6 par minute, 360 par heure, 8640 par jour. */
const MIN = 6; const H = 60 * MIN; const DAY = 24 * H;
/** Nombre de battements de SEMAINE pour un battement de RAPIDE. */
const K = DAY / RAPIDE.time.dayTicks;

const SEMAINE: Balance = {
  ...RAPIDE,
  tickSeconds: 10,
  realTime: true,
  time: { days: 7, dayTicks: DAY, dayStartHour: 0, dayEndHour: 20 },
  history: { recent: 360, every: 10 * MIN, long: 1100 },
  // Tendances et agitation étalées sur la journée : une crypto varie autant en un jour réel qu'en un jour de partie rapide.
  cryptos: RAPIDE.cryptos.map((c) => ({ ...c, drift: c.drift / K, trend: c.trend / K, vol: c.vol / Math.sqrt(K) })),
  market: { ...RAPIDE.market, regimeMin: 5 * H, regimeMax: 13 * H, stablePull: RAPIDE.market.stablePull / K },
  coin: { ...RAPIDE.coin, hypeDecay: RAPIDE.coin.hypeDecay / K, dumpWindow: 12 * H, crowd: { ...RAPIDE.coin.crowd, on: true } },
  hype: {
    ...RAPIDE.hype,
    post: { ...RAPIDE.hype.post, cooldown: H },
    partnerCooldown: 2 * H,
    rumor: { ...RAPIDE.hype.rumor, cooldown: 7 * H },
  },
  businesses: [
    { id: 'atm', name: 'Distributeur', price: 300, income: 220, capacity: 500, marketLinked: false, build: 1 * MIN },
    { id: 'laundry', name: 'Laverie', price: 800, income: 620, capacity: 1400, marketLinked: false, build: 4 * MIN },
    { id: 'kebab', name: 'Kebab', price: 1500, income: 1250, capacity: 3000, marketLinked: false, build: 10 * MIN },
    { id: 'truck', name: 'Food truck', price: 2500, income: 2300, capacity: 4500, marketLinked: false, build: 25 * MIN },
    { id: 'gym', name: 'Salle de sport', price: 4000, income: 4000, capacity: 8000, marketLinked: false, build: 50 * MIN },
    { id: 'farm', name: 'Ferme de minage', price: 6000, income: 6400, capacity: 13000, marketLinked: true, build: 100 * MIN },
    { id: 'club', name: 'Boîte de nuit', price: 9000, income: 10000, capacity: 20000, marketLinked: false, build: 3 * H },
    { id: 'casino', name: 'Casino en ligne', price: 14000, income: 16000, capacity: 34000, marketLinked: false, build: 5 * H },
  ],
  businessPriceGrowth: 0.6,
  upgrade: { ...RAPIDE.upgrade, max: 3, cost: 0.8 },
  slots: { base: 2, more: [6, 14] },
  suspicion: { ...RAPIDE.suspicion, freezeTicks: 2 * H },
  rob: { ...RAPIDE.rob, cooldown: 8 * H, lootMax: 8000 },
  reputation: { ...RAPIDE.reputation, incomeBonus: 0.2 },
  bugs: {
    ...RAPIDE.bugs, durationMin: 2 * H, durationMax: 3 * H, firstAt: H, marginEnd: 3 * H,
    doubleMaxBonus: 2000, swapMaxGain: 2000,
    earlyPool: ['atm', 'laundry', 'kebab'], latePool: ['kebab', 'truck', 'gym', 'farm'],
  },
  bots: {
    ...RAPIDE.bots,
    every: 50 * MIN, stagger: 37,
    look: 18, lookStep: 10 * MIN, readNoise: RAPIDE.bots.readNoise / Math.sqrt(K),
    launchFrom: DAY, launchTo: Math.round(2.7 * DAY),
    exitMin: 10 * H, exitMax: 22 * H,
    reachDreamer: 1.3, investBase: 0.6, coinAppetite: 0.2, sideShare: 0.17, chase: 0.5,
    trapSpotting: { ...RAPIDE.bots.trapSpotting, filou: 0.65 },
    robChance: { ...RAPIDE.bots.robChance, filou: 0.2 },
    chatterChance: 1 / (3 * H),
  },
  events: { ...RAPIDE.events, min: 20 * MIN, max: 50 * MIN, queue: 3, stakeShare: 0.012, stakeMin: 50 },
  missions: { ...RAPIDE.missions, perDay: 3, reward: 0.8 },
  life: {
    ...RAPIDE.life, on: true,
    duel: { ...RAPIDE.life.duel, min: 12 * MIN, max: 35 * MIN },
    flash: { ...RAPIDE.life.flash, min: 20 * MIN, max: 50 * MIN, lengthMin: 8 * MIN, lengthMax: 18 * MIN },
  },
};

const INFINI: Balance = {
  ...SEMAINE,
  time: { ...SEMAINE.time, days: 0 },
  control: { ...RAPIDE.control, days: 3, goalPower: 3 },
  cryptos: SEMAINE.cryptos.map((c) => ({ ...c, trend: c.trend * 0.6 })),
  // Sans fin, les fortunes grandissent : les plafonds suivent et un braquage prend une plus petite part.
  rob: { ...SEMAINE.rob, lootMax: 200_000, lootRatio: 0.15 },
  reputation: { ...SEMAINE.reputation, incomeBonus: 0.26 },
  bots: { ...SEMAINE.bots, chase: 0.1, sideShare: 0.08, robChance: { ...SEMAINE.bots.robChance, filou: 0.08 } },
  bugs: { ...SEMAINE.bugs, doubleMaxBonus: 5000, swapMaxGain: 5000 },
};

export const BALANCES: Record<Mode, Balance> = { rapide: RAPIDE, semaine: SEMAINE, infini: INFINI };
/** Les règles de la partie en cours. */
export const rules = (s: { mode: Mode }): Balance => BALANCES[s.mode];
