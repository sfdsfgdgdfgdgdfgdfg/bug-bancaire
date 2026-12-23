/** L'état complet d'une partie : du JSON pur, sans classe ni fonction. */
export type Strategy = 'legale' | 'filou' | 'mixte';
export type BusinessId = 'atm' | 'kebab' | 'farm';
export type BugKind = 'prix' | 'double' | 'echange';
/** Indice discret d'un faux bug. */
export type TrapHint = 'vous' | 'ticket' | 'horaire';
/** Un générateur par usage : une action du joueur ne change pas les cours à venir. */
export type Rng = Record<'market' | 'events' | 'bots' | 'actions' | 'chat', number>;

export interface Crypto {
  id: string;
  price: number;
  trend: number;
  regimeUntil: number;
  history: number[];
}

export interface Position { qty: number; cost: number }

export interface Coin {
  /** Identifiant du créateur : un seul coin par participant. */
  id: number;
  name: string;
  emoji: string;
  slogan: string;
  launchedAt: number;
  euros: number;
  tokens: number;
  hype: number;
  history: number[];
  creatorSales: { t: number; qty: number }[];
  dumped: boolean;
  lastPost: number;
  lastPartner: number;
  lastRumor: number;
}

export interface Move { t: number; label: string; gain: number }

export interface Stats {
  trades: number; bugs: number; traps: number; rumors: number; dumps: number;
  robs: number; robFails: number; freezes: number; stolenFrom: number; income: number;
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
  avatar: string;
  strategy: Strategy;
  bot: BotMind | null;
  cash: number;
  crypto: Record<string, Position>;
  tokens: Record<number, Position>;
  businesses: Record<BusinessId, number>;
  vault: number;
  suspicion: number;
  reputation: number;
  frozenUntil: number;
  shadyToday: boolean;
  lastRob: number;
  best: Move | null;
  worst: Move | null;
  stats: Stats;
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
  /** Partenaire d'échange de soldes pour chaque participant. */
  swapWith: number[];
  exploitedBy: number[];
}

export type Tone = 'info' | 'chat' | 'good' | 'bad' | 'bug';
export interface FeedItem { id: number; t: number; who: number | null; text: string; tone: Tone }

export interface GameState {
  version: number;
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
}

export type Action =
  | { type: 'buyCrypto'; crypto: string; euros: number }
  | { type: 'sellCrypto'; crypto: string; fraction: number }
  | { type: 'launchCoin'; name: string; emoji: string; slogan: string }
  | { type: 'buyCoin'; coin: number; euros: number }
  | { type: 'sellCoin'; coin: number; fraction: number }
  | { type: 'post' }
  | { type: 'partner'; tier: number }
  | { type: 'rumor' }
  | { type: 'buyBusiness'; business: BusinessId }
  | { type: 'deposit'; euros: number }
  | { type: 'rob'; target: number }
  | { type: 'exploitBug'; crypto?: string };

/** `gain` : effet immédiat en euros, quand il y en a un. */
export type Outcome = { ok: true; message: string; tone: Tone; gain?: number } | { ok: false; message: string };
