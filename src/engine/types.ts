import type { BusinessId, Mode, SectorId } from '../config/balance';

export type { BusinessId, Mode, SectorId };

/** L'état complet d'une partie : du JSON pur, sans classe ni fonction. */
export type Strategy = 'legale' | 'filou' | 'mixte';
export type BugKind = 'prix' | 'double' | 'echange';
/** Indice discret d'un faux bug. */
export type TrapHint = 'vous' | 'ticket' | 'horaire';
/** Un générateur par usage : une action du joueur ne change pas les cours à venir. */
export type Rng = Record<'market' | 'events' | 'bots' | 'actions' | 'chat' | 'stocks', number>;

export interface Crypto {
  id: string;
  price: number;
  trend: number;
  regimeUntil: number;
  /** Modes longs : prix de fond, vague du moment et son élan, et prix du prochain battement (déjà tiré). */
  slow: number;
  wave: number;
  waveSpeed: number;
  next: number;
  history: number[];
  /** Un point de temps en temps, pour les courbes longues. Vide en partie rapide. */
  long: number[];
}

export interface Position { qty: number; cost: number }

export interface Coin {
  /** Identifiant du créateur : un seul coin à la fois par participant. */
  id: number;
  name: string;
  emoji: string;
  slogan: string;
  launchedAt: number;
  euros: number;
  tokens: number;
  hype: number;
  /** Heure serveur du dernier ordre d'ami passé dans la réserve. */
  until: string;
  history: number[];
  long: number[];
  creatorSales: { t: number; qty: number }[];
  dumped: boolean;
  lastPost: number;
  lastPartner: number;
  lastRumor: number;
  /** Petits acheteurs : public touché, jetons détenus et euros placés. */
  audience: number;
  crowd: { tokens: number; euros: number };
  orders: { id: number; t: number; who: string; euros: number }[];
  /** Salon : thème demandé (0 mème, 1 annonce, 2 coulisses), dernier thème publié, question en attente. */
  /** Lassitude du public, de 0 à 100 : plus elle est haute, moins chaque action rapporte. */
  fatigue: number;
  wish: number; wishUntil: number; lastTheme: number; question: string | null; nextQuestionAt: number; asked: string[];
  lastLive: number; burned: number;
}

export interface Move { t: number; label: string; gain: number }

/** Un business en service. `level` compte les améliorations. */
export interface Site { id: BusinessId; level: number }
/** Un chantier : construction (`site` nul) ou amélioration du business à cet indice. */
export interface Work { id: BusinessId; site: number | null; startsAt: number; endsAt: number }
/** Effet temporaire sur les revenus, venu d'un événement. */
export interface Boost { factor: number; until: number }
/** Un événement en attente de réponse. `stake` est la mise fixée à son arrivée. */
export interface PendingEvent { key: number; id: string; stake: number; at: number }
export interface Mission { id: string; target: number; base: number; reward: { kind: 'cash' | 'reputation' | 'suspicion'; amount: number }; done: boolean; claimed: boolean }
/** Suivi du mode infini. */
export interface Control { nextAt: number; stage: number; goal: number; last: { ok: boolean; taken: number } | null }

/** Une société. `rate` : revenu lissé par battement, `paid` : encaissé sur le battement en cours, `d` : données propres au secteur. */
export interface Company {
  id: number; sector: SectorId; name: string; foundedAt: number; level: number;
  growth: { startsAt: number; endsAt: number } | null; listed: boolean; invested: number;
  rate: number; paid: number; news: { text: string; good: boolean } | null; d: object;
}
/** Rubriques qui s'ouvrent peu à peu en Carrière. */
export type Place = 'marche' | 'societes' | 'biens';
export type IntroStep = 'virement' | 'passants' | 'distributeur' | 'chantier' | 'bug' | 'suspicion' | 'avocat' | 'rival';
/** À montrer une fois : une rubrique ouverte, ou l'argent rendu des anciens biens. */
export type News = { kind: 'open'; what: Place } | { kind: 'immo'; euros: number; count: number };

/** Gestion d'un type de boutique. `price` : 0 bas, 1 normal, 2 haut. */
export interface ShopState { stock: number; price: 0 | 1 | 2; broken: boolean }

export type JobId = 'chasse' | 'kebab' | 'billets' | 'livraison' | 'eclair' | 'code' | 'caisse' | 'vitres' | 'tri' | 'chantier' | 'vestiaire' | 'plomberie' | 'plateau' | 'dj';
/** Ce qu'un petit boulot demande surtout. */
export type JobKind = 'reflexe' | 'adresse' | 'tete';
/** Un bot te défie sur un petit boulot : fais au moins `score` pour empocher `bet`. */
export interface Duel { bot: number; job: JobId; score: number; bet: number; tier: number }

export type RouletteBet = number | 'rouge' | 'noir' | 'pair' | 'impair' | 'd1' | 'd2' | 'd3';
/** Grille de 25 cases. `done` : fin de la partie, gains pris ou bombe touchée. */
export interface Mines { bet: number; bombs: number[]; open: number[]; done: 'pris' | 'saute' | null }
export type CasinoPlay =
  | { game: 'rocket'; bet: number } | { game: 'cashout'; at: number } | { game: 'crash' }
  | { game: 'mines'; bet: number; bombs: number } | { game: 'dig'; cell: number } | { game: 'take' }
  | { game: 'plinko'; bet: number; wild: boolean } | { game: 'race'; bet: number; on: number }
  | { game: 'slots' | 'deal'; bet: number }
  | { game: 'roulette'; bet: number; on: RouletteBet }
  | { game: 'hit' | 'stand' | 'double' };
/** Main de blackjack. Cartes de 1 (as) à 13 (roi). */
export interface Hand { bet: number; player: number[]; dealer: number[]; result: 'gagne' | 'perdu' | 'egalite' | 'blackjack' | 'saute' | null }
/** Annonce sur une crypto. `push` est le vrai mouvement par battement : l'interface ne doit pas le montrer. */
export interface Flash { crypto: string; up: boolean; push: number; until: number }

export interface Stats {
  /** Coins supprimés. Absent des parties commencées avant cette possibilité. */
  coinsClosed?: number;
  managed?: number;
  contracts?: number;
  founded: number; casinoPlays: number; casinoNet: number;
  jobs: number; tips: number; duels: number; duelsLost: number;
  trades: number; bugs: number; traps: number; rumors: number; dumps: number;
  robs: number; robFails: number; freezes: number; stolenFrom: number; income: number;
  deposited: number; tradeGain: number; built: number; upgraded: number; posts: number; choices: number; missions: number; controls: number;
}

export interface BotMind {
  talent: number;
  exitAt: number;
  launchAt: number;
  bugSeen: number;
  bugGo: boolean;
}

export interface Player {
  id: number;
  name: string;
  strategy: Strategy;
  bot: BotMind | null;
  cash: number;
  crypto: Record<string, Position>;
  tokens: Record<number, Position>;
  companies: Company[];
  /** Coins d'amis détenus, par créateur et lancement. `value` : valeur au dernier prix reçu. */
  shares: Record<string, { name: string; qty: number; cost: number; value: number }>;
  /** Biens achetés, et leurs améliorations installées. */
  estate: Record<string, string[]>;
  /** Dernier ramassage de la prime de chaque bien, et remise gagnée sur chaque amélioration en faisant les travaux soi-même. */
  collected: Record<string, number>;
  handwork: Record<string, number>;
  /** Revenus déjà soumis à l'impôt. */
  taxed: number;
  shops: Partial<Record<BusinessId, ShopState>>;
  sites: Site[];
  works: Work[];
  boosts: Boost[];
  vault: number;
  /** Les revenus des business vont droit au coffre, dans la limite de la place. */
  autoDeposit: boolean;
  suspicion: number;
  reputation: number;
  frozenUntil: number;
  shadyToday: boolean;
  lastRob: number;
  best: Move | null;
  worst: Move | null;
  stats: Stats;
  xp: number;
  perks: Record<string, number>;
  /** Difficulté la plus haute ouverte pour chaque boulot. */
  tiers: Partial<Record<JobId, number>>;
  items: Record<string, number>;
}

export interface Bug {
  id: number;
  kind: BugKind;
  trap: boolean;
  hint: TrapHint;
  ticket: number;
  startsAt: number;
  endsAt: number;
  business: BusinessId;
  /** Part du prix à payer, si elle diffère de la remise habituelle. */
  rate?: number;
  /** Partenaire d'échange de soldes pour chaque participant. */
  swapWith: number[];
  exploitedBy: number[];
}

export type Tone = 'info' | 'chat' | 'good' | 'bad' | 'bug';
export interface FeedItem { id: number; t: number; who: number | null; text: string; tone: Tone }

export interface GameState {
  version: number;
  mode: Mode;
  /** Heure locale du départ, en battements depuis minuit, et jour de la semaine (0 = lundi). */
  startOfDay: number;
  startWeekday: number;
  /** Écart avec l'horloge du salon, en battements : les cours se calculent sur cette horloge. Zéro quand on joue seul. */
  marketShift: number;
  /** Dernier battement, ou null quand la partie n'a pas de fin. */
  total: number | null;
  seed: string;
  rng: Rng;
  t: number;
  finished: boolean;
  cryptos: Crypto[];
  players: Player[];
  coins: Coin[];
  bugs: Bug[];
  feed: FeedItem[];
  nextFeedId: number;
  events: PendingEvent[];
  nextEventAt: number;
  recentEvents: string[];
  missions: Mission[];
  control: Control | null;
  bank: { percent: number; spent: number; boughtAt: number };
  nextCompanyId: number;
  /** Début guidé en cours, ou null. */
  intro: { step: IntroStep; count: number } | null;
  open: Place[];
  /** Demande en cours pour un des biens. */
  request: { id: string; until: number } | null;
  nextRequestAt: number;
  news: News[];
  /** Pubs regardées : moments du dernier jour, et dernière fois pour chaque bonus. */
  ads: { seen: number[]; last: Partial<Record<AdPlace, number>> };
  /** Impôts : prochain avis, avis à payer, reste dû, dernier paiement. */
  tax: { nextAt: number; bill: { amount: number; due: number } | null; debt: number; last: { paid: number; text: string } | null };
  /** Compteurs remis à zéro à minuit. */
  today: { jobs: number; tips: number; missions: number };
  /** Dernier passage de l'avocat. Absent tant qu'on ne l'a pas appelé. */
  lawyerAt?: number;
  /** Atouts proposés au passage de niveau. */
  offer: string[];
  lastJobAt: number;
  casino: { reels: number[]; numbers: number[]; hand: Hand | null; rocket: { bet: number; crash: number } | null; mines: Mines | null; /** Dernière chute du plinko, 0 à gauche et 1 à droite. */ path: number[]; /** Dernier pigeon arrivé premier. */ winner: number };
  duel: Duel | null;
  nextDuelAt: number;
  flash: Flash | null;
  nextFlashAt: number;
}

/** Endroits où une pub regardée donne un bonus. */
export type AdPlace = 'revenus' | 'chantiers' | 'societe' | 'direct' | 'boulots' | 'impots' | 'absence';

export type Action =
  | { type: 'buyCrypto'; crypto: string; euros: number }
  | { type: 'sellCrypto'; crypto: string; fraction: number }
  | { type: 'launchCoin'; name: string; emoji: string; slogan: string }
  | { type: 'buyCoin'; coin: number; euros: number }
  | { type: 'sellCoin'; coin: number; fraction: number }
  | { type: 'post'; theme?: number }
  | { type: 'live'; score: number }
  | { type: 'answer'; choice: number }
  | { type: 'burn'; euros: number }
  | { type: 'closeCoin' }
  | { type: 'partner'; tier: number }
  | { type: 'rumor' }
  | { type: 'buyBusiness'; business: BusinessId }
  | { type: 'upgrade'; site: number }
  | { type: 'deposit'; euros: number }
  | { type: 'withdraw'; euros: number }
  | { type: 'choose'; event: number; choice: number }
  | { type: 'found'; sector: SectorId; name: string }
  | { type: 'firm'; company: number; act: string; a?: number; b?: number }
  | { type: 'grow' | 'list' | 'sellCompany'; company: number }
  | { type: 'buyBank' }
  /** Sans `upgrade`, achète le bien. */
  | { type: 'property'; id: string; upgrade?: string }
  | { type: 'collect'; id: string }
  | { type: 'handwork'; id: string; upgrade: string; score: number }
  | { type: 'request'; choice: 'safe' | 'bold' | 'refuse' }
  | { type: 'intro'; did: 'virement' | 'passant' | 'distributeur' | 'chantier' | 'jauge' | 'reponse' | 'passer' }
  | { type: 'news' }
  | { type: 'tax'; fraud: boolean }
  | { type: 'ad'; place: AdPlace; company?: number; /** Gains de l'absence, pour ce bonus seulement. */ gained?: number }
  /** Coins entre amis. `pool` : réserve vue au moment de l'ordre. */
  | { type: 'buyShare'; key: string; name: string; euros: number; pool: { euros: number; tokens: number } }
  | { type: 'sellShare'; key: string; fraction: number; pool: { euros: number; tokens: number } }
  | { type: 'friendTrade'; who: string; born: number; at: string; euros: number; qty: number }
  | { type: 'shareValues'; values: Record<string, number | null> }
  /** Résultat d'un défi entre amis. */
  | { type: 'friend'; euros: number; won: boolean | null; label: string }
  | { type: 'restock'; business?: BusinessId }
  | { type: 'setPrice'; business: BusinessId; price: 0 | 1 | 2 }
  | { type: 'repair'; business: BusinessId; /** Note du mini-jeu, quand le joueur répare lui-même. */ score?: number }
  | { type: 'claim'; mission: number }
  | { type: 'lawyer' }
  | { type: 'autoDeposit'; on: boolean }
  | { type: 'retire' }
  | { type: 'rob'; target: number; /** Adresse montrée pendant le gros coup, de 0 à 100. */ skill?: number }
  | { type: 'job'; job: JobId; score: number; tier?: number }
  | { type: 'casino'; play: CasinoPlay }
  | { type: 'street'; tips: number; vips: number }
  | { type: 'duel'; score: number }
  | { type: 'dodgeDuel' }
  | { type: 'perk'; id: string }
  | { type: 'exploitBug'; crypto?: string };

/** `gain` : effet immédiat en euros, quand il y en a un. */
export type Outcome = { ok: true; message: string; tone: Tone; gain?: number } | { ok: false; message: string };
