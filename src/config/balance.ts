/**
 * TOUS les réglages du jeu. Rien d'autre à modifier pour équilibrer.
 * Durées en secondes de jeu, montants en euros fictifs, probabilités entre 0 et 1.
 */
export const BALANCE = {
  time: { days: 7, daySeconds: 85, dayStartHour: 8, dayEndHour: 20 },

  start: { cash: 1000, reputation: 50, suspicion: 0 },

  /** drift et vol sont par seconde. Le régime (hausse ou baisse) change toutes les regimeMin à regimeMax secondes. */
  cryptos: [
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
  },

  hype: {
    post: { hype: 9, reputation: 1, cooldown: 18 },
    partners: [
      { name: 'Micro-influenceur', cost: 80, hype: 18, minReputation: 0 },
      { name: 'Club de pétanque pro', cost: 250, hype: 34, minReputation: 60 },
      { name: 'Star de la télé-réalité', cost: 700, hype: 60, minReputation: 78 },
    ],
    partnerCooldown: 45,
    partnerReputation: 2,
    rumor: { hype: 42, cooldown: 30 },
  },

  businesses: [
    { id: 'atm', name: 'Distributeur', price: 300, income: 150, capacity: 500, marketLinked: false },
    { id: 'kebab', name: 'Kebab', price: 1500, income: 950, capacity: 3000, marketLinked: false },
    { id: 'farm', name: 'Ferme de minage', price: 3500, income: 3000, capacity: 8000, marketLinked: true },
  ],
  /** Chaque exemplaire déjà possédé renchérit le suivant (même business) de cette part. Évite d'empiler sans réfléchir. */
  businessPriceGrowth: 0.4,
  farm: { minFactor: 0.4, maxFactor: 2 },

  suspicion: {
    bug: 10, trap: 25, rumor: 15, dump: 35, rob: 35, cleanDay: -5,
    freezeSeconds: 30, seizure: 0.4, afterFreeze: 40,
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
  },

  bots: {
    /** Un bot réfléchit une fois toutes les `every` secondes. */
    every: 3,
    talentMin: 0.4, talentMax: 1,
    launchChance: 0.28,
    launchFrom: 80, launchTo: 230,
    /** Début du repli vers le coffre, en secondes avant la fin. */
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
    chatterChance: 0.035,
    trapSpotting: { legale: 1, filou: 0.5, mixte: 0.4 },
    suspicionLimit: { legale: 0, filou: 100, mixte: 60 },
    robChance: { legale: 0, filou: 0.1, mixte: 0.006 },
  },
} as const;

export const TOTAL_SECONDS = BALANCE.time.days * BALANCE.time.daySeconds;
