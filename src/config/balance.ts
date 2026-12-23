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
    { id: 'quiche', name: 'Bitquiche', symbol: 'BQC', kind: 'classique', price: 420, drift: 0.0001, vol: 0.005, trend: 0.0026 },
    { id: 'nouille', name: 'Éthernouille', symbol: 'ETN', kind: 'classique', price: 38, drift: 0.0001, vol: 0.0062, trend: 0.0031 },
    { id: 'goeland', name: 'Turbogoéland', symbol: 'TGL', kind: 'volatile', price: 2.4, drift: 0, vol: 0.013, trend: 0.0062 },
    { id: 'chaos', name: 'Chaosette', symbol: 'CHO', kind: 'volatile', price: 0.08, drift: 0, vol: 0.017, trend: 0.0078 },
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
    { id: 'atm', name: 'Distributeur', price: 300, income: 60, capacity: 500, marketLinked: false },
    { id: 'kebab', name: 'Kebab', price: 1500, income: 350, capacity: 3000, marketLinked: false },
    { id: 'farm', name: 'Ferme de minage', price: 6000, income: 1500, capacity: 12000, marketLinked: true },
  ],
  farm: { minFactor: 0.4, maxFactor: 2 },

  suspicion: {
    bug: 10, trap: 25, rumor: 15, dump: 35, rob: 35, cleanDay: -5,
    freezeSeconds: 30, seizure: 0.4, afterFreeze: 40,
  },

  reputation: { cleanDay: 5, business: 2, bug: -3, trap: -6, rumor: -8, dump: -40, rob: -12, freeze: -10 },

  rob: { success: 0.55, lootRatio: 0.2, lootMax: 2500, fineRatio: 0.12, cooldown: 60, minVault: 200 },

  bugs: {
    perDayMin: 1, perDayMax: 2, durationMin: 10, durationMax: 15,
    firstAt: 45, marginEnd: 22, trapChance: 0.27,
    discount: 0.5, doubleMaxBonus: 1500, swapMaxGain: 2000,
    /** À partir de ce jour (1 à 7), la ferme peut être bradée. */
    farmFromDay: 4,
  },

  bots: {
    /** Un bot réfléchit une fois toutes les `every` secondes. */
    every: 3,
    talentMin: 0.25, talentMax: 1,
    launchChance: 0.45,
    launchFrom: 25, launchTo: 230,
    /** Début du repli vers le coffre, en secondes avant la fin. */
    exitMin: 35, exitMax: 125,
    coinAppetite: 0.2, coinStakeMin: 0.05, coinStakeMax: 0.14,
    chatterChance: 0.035,
    trapSpotting: { legale: 1, filou: 0.35, mixte: 0.65 },
    suspicionLimit: { legale: 0, filou: 125, mixte: 80 },
    robChance: { legale: 0, filou: 0.06, mixte: 0.025 },
  },
} as const;

export const TOTAL_SECONDS = BALANCE.time.days * BALANCE.time.daySeconds;
