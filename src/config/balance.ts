/**
 * TOUS les réglages du jeu. Rien d'autre à modifier pour équilibrer.
 * Montants en euros fictifs, probabilités entre 0 et 1.
 *
 * RAPIDE est la référence. SEMAINE reprend ses proportions sur une vraie semaine, INFINI part de SEMAINE.
 */
export type Mode = 'rapide' | 'semaine' | 'infini';
export type BusinessId = 'atm' | 'laundry' | 'kebab' | 'truck' | 'gym' | 'farm' | 'club' | 'casino';
export interface BusinessSpec { id: BusinessId; name: string; price: number; income: number; capacity: number; marketLinked: boolean; /** Durée de construction. */ build: number }
export type SectorId = 'menage' | 'livraison' | 'immo' | 'jeux' | 'mode' | 'transport' | 'energie' | 'pharma' | 'spatial' | 'media';
/** `revenue` : chiffre d'affaires par jour au niveau 1. `swing` : ampleur des hauts et des bas du secteur. */
export interface SectorSpec { id: SectorId; name: string; price: number; revenue: number; swing: number }
export interface CryptoSpec { id: string; name: string; symbol: string; kind: 'stable' | 'classique' | 'volatile' | 'action'; price: number; drift: number; vol: number; trend: number; /** Vagues rapides (modes longs) : ampleur typique, en part du prix. */ wave?: number; /** Part de la valeur versée par jour de jeu. */ dividend: number; /** Couleur de la pastille. */ color: string; /** Métier, pour une action. */ about?: string }

/** La Bourse des modes longs : des marques parodiques. Mêmes unités que les cryptos de `RAPIDE`. Plus une action bouge, moins elle verse. */
const STOCKS: CryptoSpec[] = [
  { id: 'boca', name: 'Boca Bola', symbol: 'BOCA', kind: 'action', about: 'Sodas', price: 62, drift: 0.0001, vol: 0.0025, trend: 0.0018, dividend: 0.03, color: '#c8202f' },
  { id: 'tautal', name: 'Tautal', symbol: 'TTAL', kind: 'action', about: 'Stations-service', price: 58, drift: 0.0001, vol: 0.0035, trend: 0.0025, dividend: 0.035, color: '#1f5fa8' },
  { id: 'mcdodu', name: 'McDodu', symbol: 'DODU', kind: 'action', about: 'Burgers', price: 270, drift: 0.0001, vol: 0.003, trend: 0.002, dividend: 0.028, color: '#96690a' },
  { id: 'aureole', name: 'L’Auréole', symbol: 'AURE', kind: 'action', about: 'Shampoings', price: 380, drift: 0.0001, vol: 0.003, trend: 0.0022, dividend: 0.025, color: '#111111' },
  { id: 'mike', name: 'Mike', symbol: 'MIKE', kind: 'action', about: 'Baskets', price: 75, drift: 0.0001, vol: 0.0045, trend: 0.0032, dividend: 0.02, color: '#d4501e' },
  { id: 'napple', name: 'Napple', symbol: 'NAPL', kind: 'action', about: 'Téléphones', price: 210, drift: 0.0001, vol: 0.0045, trend: 0.0034, dividend: 0.015, color: '#5b626e' },
  { id: 'netflemme', name: 'Netflemme', symbol: 'FLEM', kind: 'action', about: 'Séries', price: 610, drift: 0.0001, vol: 0.006, trend: 0.0044, dividend: 0.012, color: '#8c1220' },
  { id: 'teslow', name: 'Teslow', symbol: 'TSLO', kind: 'action', about: 'Voitures électriques', price: 250, drift: 0.0001, vol: 0.009, trend: 0.0062, dividend: 0.008, color: '#2d6f8c' },
];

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
    { id: 'dodo', name: 'Teuteur', symbol: 'TTR', kind: 'stable', price: 1, drift: 0.00012, vol: 0.0006, trend: 0, dividend: 0.02, color: '#1c8a6a' },
    { id: 'pantoufle', name: 'Pax Dort', symbol: 'PXD', kind: 'stable', price: 3400, drift: 0.00018, vol: 0.0011, trend: 0, dividend: 0.02, color: '#a67812' },
    { id: 'quiche', name: 'Bitcoincoin', symbol: 'BTCC', kind: 'classique', price: 62000, drift: 0.0001, vol: 0.0065, trend: 0.0052, dividend: 0.01, color: '#c65f00' },
    { id: 'nouille', name: 'Étherhume', symbol: 'ETHU', kind: 'classique', price: 2400, drift: 0.0001, vol: 0.008, trend: 0.0062, dividend: 0.01, color: '#4d5fc4' },
    { id: 'goeland', name: 'Solananas', symbol: 'SOLA', kind: 'volatile', price: 140, drift: 0, vol: 0.018, trend: 0.0105, dividend: 0.005, color: '#7a35c9' },
    { id: 'chaos', name: 'Dogue Coin', symbol: 'DOGU', kind: 'volatile', price: 0.12, drift: 0, vol: 0.023, trend: 0.0125, dividend: 0.005, color: '#8a6d1f' },
  ],
  market: { /** Vagues : freinage de l'élan et retour vers le prix de fond, par battement. `micro` : agitation à la seconde, en part de la vague. */ waves: false, waveDrag: 0.12, wavePull: 0.03, micro: 0.12, regimeMin: 18, regimeMax: 45, stablePull: 0.15, floorRatio: 0.02 },

  coin: {
    launchCost: 200,
    /** Après une suppression : chaque nouveau coin coûte plus cher, jusqu'à `launchMax`, et démarre avec moins de public. */
    relaunchGrowth: 1.5, launchMax: 2000, closeReputation: -12,
    virtualEuros: 1000,
    virtualTokens: 1_000_000,
    startHype: 35,
    hypeDecay: 0.45,
    /** Les ventes du créateur sont cumulées sur cette durée pour détecter une vente massive. */
    dumpWindow: 60,
    dumpThreshold: 0.5,
    /** Salon du coin : envies du public, questions et directs. */
    talk: { wishMin: 22, wishMax: 45, questionMin: 18, questionMax: 40, liveCooldown: 60, livePeople: 320,
      /** Lassitude : ajoutée par action, perdue par battement, et part des gains supprimée quand elle est à 100. */
      tired: { post: 14, live: 30, partner: 18, rumor: 25, burn: 14, answer: 4, rest: 1.6, cut: 0.75 },
      /** Post à côté de l'envie du public, et direct raté : hype et part du public perdues. */
      flop: { hype: 7, people: 0.03 }, badLive: { hype: 9, people: 0.06 } },
    /** Petits acheteurs (modes longs). `pace` : chance d'un ordre par battement, puis part de l'écart achetée ou vendue. `floor` : hype minimale qui fait encore acheter les fidèles, `fade` : part du public perdue par battement. Public gagné au lancement et par post. Une pub touche entre `luckMin` et `luckMax` fois son public prévu. */
    crowd: { on: true, pace: 0.6, buy: 0.05, sell: 0.03, panic: 0.35, floor: 14, fade: 0, launch: 700, post: 45, rumor: 450, luckMin: 0.35, luckMax: 1.6 },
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
    /** Pour la faire baisser soi-même (modes longs) : boulot réussi, ou avocat payé en part des revenus d'un jour, libre toutes les `wait` durées. */
    job: 2, lawyer: { drop: 20, share: 0.5, min: 200, wait: 720 },
  },

  reputation: {
    /** Effet sur les clients des business : revenu x (1 ± bonus) entre 0 et 100 de réputation, neutre à 50. */
    incomeBonus: 0.31,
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
    /** Vitesse des bots pendant l'absence du joueur, après `awayAfter` battements. */
    awayRate: 1, awayAfter: 60,
    /** Course serrée : part de l'écart avec le patrimoine du joueur que les bots en retard rattrapent par jour, et cible selon le talent. */
    chase: 0, chaseMin: 0.5, chaseMax: 1.25,
    /** Animation du marché des coins, par battement : chance d'un petit ordre, d'un post, d'un lancement tant qu'il y a moins de `coinsMin` coins de bots, et délai avant de supprimer un coin abandonné. */
    buzz: { trade: 0.12, post: 0.05, launch: 0.05, coinsMin: 3, coinsMax: 5, closeAfter: 45, feed: 0.4 },
    chatterChance: 0.035,
    /** Part des bugs qu'un bot remarque. */
    bugNotice: { legale: 0, filou: 1, mixte: 0.65 },
    trapSpotting: { legale: 1, filou: 0.75, mixte: 0.35 },
    suspicionLimit: { legale: 0, filou: 100, mixte: 60 },
    robChance: { legale: 0, filou: 0.17, mixte: 0.006 },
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
  /** Entreprises (modes longs). Croissances par niveau. Chaque secteur a son propre fonctionnement dans `src/engine/sectors.ts`. */
  companies: {
    on: false, max: 12, maxLevel: 60, priceGrowth: 1.4,
    revenueGrowth: 1.15, costGrowth: 1.21, /** Bénéfice normal, en part du chiffre d'affaires. */ margin: 0.5, /** Revenu garanti, en part du bénéfice normal. */ base: 0.2, growTicks: 60, resale: 0.5,
    listing: { level: 10, share: 0.35, days: 12, dividend: 0.005 },
    sectors: <SectorSpec[]>[
      { id: 'menage', name: 'Nettoyage', price: 4000, revenue: 1700, swing: 0.15 },
      { id: 'livraison', name: 'Livraison', price: 9000, revenue: 3900, swing: 0.25 },
      { id: 'immo', name: 'Promotion immobilière', price: 20000, revenue: 8600, swing: 0.45 },
      { id: 'jeux', name: 'Jeux vidéo', price: 45000, revenue: 20000, swing: 0.55 },
      { id: 'mode', name: 'Vêtements', price: 100000, revenue: 42000, swing: 0.35 },
      { id: 'transport', name: 'Transport', price: 250000, revenue: 102000, swing: 0.25 },
      { id: 'energie', name: 'Énergie', price: 700000, revenue: 280000, swing: 0.4 },
      { id: 'pharma', name: 'Médicaments', price: 2000000, revenue: 800000, swing: 0.3 },
      { id: 'spatial', name: 'Fusées', price: 8000000, revenue: 3300000, swing: 0.6 },
      { id: 'media', name: 'Télévision', price: 30000000, revenue: 12000000, swing: 0.45 },
    ],
  },
  /** Immobilier (modes longs) : biens et prix dans `src/engine/estateContent.ts`. `factor` : multiplie tous les revenus. */
  /**
   * `family` : bonus quand les quatre biens d'une famille sont là. `bonus` : prime à ramasser, en part du revenu, accumulée pendant `bonusTicks` au plus.
   * `handwork` : remise maximale en faisant les travaux soi-même. Demandes : toutes les `requestMin` à `requestMax`, payées en battements de revenu.
   */
  homes: { on: false, factor: 1, family: 0.2, bonus: 0.4, bonusTicks: 180, handwork: 0.3, requestMin: 90, requestMax: 210, requestStay: 240, safeTicks: 90, boldTicks: 220, boldOdds: 0.5 },
  /** Début guidé de la Carrière : pourboire et nombre de passants, durée du premier bug et calme ensuite (battements), boutiques qui ouvrent les sociétés, et part du prix de la laverie à payer pendant ce bug. */
  intro: { tip: 10, passers: 3, length: 60, calm: 18, shops: 3, rate: 0.5 },
  /** Bonus contre une pub regardée (modes longs), `perDay` au plus par jour réel. `wait` : délai avant de reproposer chaque bonus, en battements. */
  ads: {
    on: false, perDay: 10, window: 8640, boost: 1.5, boostTicks: 90, buildTicks: 180, growTicks: 360, jobs: 5, taxOff: 0.15, absence: 0.3,
    wait: { revenus: 270, chantiers: 180, societe: 360, direct: 90, boulots: 60, impots: 4320, absence: 360 },
  },
  /** Impôts (modes longs) : un avis tous les `every` battements, à payer sous `delay`. Tranches : [seuil, taux]. Frauder paie `fraudPart`, ou `fine` fois l'impôt si on est pris. */
  tax: {
    on: false, every: 8640, delay: 4320, brackets: <[number, number][]>[[1000, 0.08], [20000, 0.12], [500000, 0.16]],
    late: 0.1, lateSuspicion: 8, fraudPart: 0.4, fine: 1.5, risk: 0.25, fraudSuspicion: 6, caughtSuspicion: 25,
  },
  /** Gestion au quotidien (modes longs). Facteurs appliqués aux revenus d'une boutique, durées et fréquences des soucis. */
  manage: {
    on: false,
    stocked: 1.12, empty: 0.8, stockHours: 9, stockCost: 0.05,
    priceMatch: 1.22, priceMiss: 0.72, demandTicks: 60,
    broken: 0.6, breakPerDay: 1.1, maxBroken: 2, repairCost: 0.06,
  },
  /** Rachat de la banque, but final du mode infini : un pour cent à la fois, de plus en plus cher. */
  /** `dividend` : part de l'argent dépensé dans la banque, versée par jour de jeu. */
  bank: { on: false, price: 20000, growth: 1.105, cooldown: 0, dividend: 0.005 },
  /** Placement maximal par crypto : fixe + jours de revenus. 0 : sans limite. */
  cryptoCap: { base: 0, days: 0, stockDays: 0 },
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
  cryptos: [...RAPIDE.cryptos, ...STOCKS].map((c) => ({ ...c, drift: c.drift / K, trend: c.trend / K, vol: c.vol / Math.sqrt(K), wave: { stable: 0.001, classique: 0.02, volatile: 0.045, action: 0.012 }[c.kind] })),
  market: { ...RAPIDE.market, waves: true, regimeMin: 5 * H, regimeMax: 13 * H, stablePull: RAPIDE.market.stablePull / K },
  coin: { ...RAPIDE.coin, hypeDecay: 22 / DAY, dumpWindow: 12 * H, crowd: { ...RAPIDE.coin.crowd, pace: 0.85, buy: 0.045, sell: 0.02, fade: 0.06 / DAY },
    talk: { ...RAPIDE.coin.talk, wishMin: 8 * MIN, wishMax: 20 * MIN, questionMin: 90 / 10, questionMax: 5 * MIN, liveCooldown: 4 * MIN, livePeople: 320, tired: { ...RAPIDE.coin.talk.tired, rest: 100 / (30 * MIN) } } },
  hype: {
    ...RAPIDE.hype,
    post: { ...RAPIDE.hype.post, cooldown: 2 * MIN },
    partnerCooldown: 40 * MIN,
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
  reputation: { ...RAPIDE.reputation, incomeBonus: 0.18 },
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
    trapSpotting: { ...RAPIDE.bots.trapSpotting, filou: 0.9, mixte: 0.12 },
    robChance: { ...RAPIDE.bots.robChance, filou: 0.26 },
    bugNotice: { legale: 0, filou: 1, mixte: 0.3 },
    buzz: { trade: 1 / 24, post: 1 / 40, launch: 1 / 25, coinsMin: 3, coinsMax: 5, closeAfter: 3 * H, feed: 0.35 },
    chatterChance: 1 / (25 * MIN),
  },
  events: { ...RAPIDE.events, min: 20 * MIN, max: 50 * MIN, queue: 3, stakeShare: 0.012, stakeMin: 50 },
  missions: { ...RAPIDE.missions, perDay: 3, reward: 0.8 },
  // Un jour de jeu y dure un vrai jour : les primes s'accumulent donc plus longtemps.
  homes: { ...RAPIDE.homes, on: true, bonusTicks: 1080, safeTicks: 540, boldTicks: 1300 },
  tax: { ...RAPIDE.tax, on: true },
  ads: { ...RAPIDE.ads, on: true },
  companies: { ...RAPIDE.companies, on: true, growTicks: 10 * MIN },
  // Les vagues rapides se rejouent à l'infini : un plafond évite qu'elles remplacent tout le reste.
  cryptoCap: { base: 1500, days: 0.3, stockDays: 0.6 },
  manage: { ...RAPIDE.manage, on: true, demandTicks: 100 * MIN },
  life: {
    ...RAPIDE.life, on: true,
    duel: { ...RAPIDE.life.duel, min: 12 * MIN, max: 35 * MIN },
    flash: { ...RAPIDE.life.flash, min: 20 * MIN, max: 50 * MIN, lengthMin: 8 * MIN, lengthMax: 18 * MIN },
  },
};

const INFINI: Balance = {
  ...SEMAINE,
  // Un jour du jeu dure une vraie heure. Chantiers, délais et rachat de la banque restent en temps réel.
  time: { ...SEMAINE.time, days: 0, dayTicks: H },
  homes: { ...RAPIDE.homes, on: true },
  bank: { on: true, price: 1_000_000, growth: 1.11, cooldown: 20 * H, dividend: 0.005 },
  // Sans plafond, l'argent placé en crypto doublerait sans fin et rendrait tout le reste inutile.
  cryptoCap: { base: 2500, days: 0.3, stockDays: 0.6 },
  control: { ...RAPIDE.control, days: 24, goalPower: 3 },
  suspicion: { ...SEMAINE.suspicion, cleanDay: -2, freezeTicks: H },
  companies: { ...SEMAINE.companies, maxLevel: 100 },
  manage: { ...SEMAINE.manage, stockHours: 72, breakPerDay: 0.12 },
  events: { ...SEMAINE.events, stakeShare: 0.05 },
  life: { ...SEMAINE.life, wageShare: 0.03 },
  cryptos: SEMAINE.cryptos.map((c) => ({ ...c, trend: c.trend * 0.6 })),
  // Sans fin, les fortunes grandissent : les plafonds suivent et un braquage prend une plus petite part.
  rob: { ...SEMAINE.rob, lootMax: 200_000, lootRatio: 0.25, fineRatio: 0.02 },
  reputation: { ...SEMAINE.reputation, incomeBonus: 0.06, cleanDay: 2 },
  bots: {
    ...SEMAINE.bots, every: 5 * MIN, stagger: 4, chase: 0.004, sideShare: 0.001, awayRate: 0.5, investBase: 0.08, investTalent: 0.12,
    coinAppetite: 0.02, coinBored: 0.006, coinWhim: 0.0004, bugNotice: { legale: 0, filou: 1, mixte: 0.05 }, robChance: { ...SEMAINE.bots.robChance, filou: 0.002, mixte: 0.0006 },
  },
  bugs: { ...SEMAINE.bugs, perDayMin: 0, perDayMax: 1, durationMin: 8 * MIN, durationMax: 15 * MIN, firstAt: 20 * MIN, doubleMaxBonus: 5000, swapMaxGain: 5000 },
};

export const BALANCES: Record<Mode, Balance> = { rapide: RAPIDE, semaine: SEMAINE, infini: INFINI };
/** Les règles de la partie en cours. */
export const rules = (s: { mode: Mode }): Balance => BALANCES[s.mode];
