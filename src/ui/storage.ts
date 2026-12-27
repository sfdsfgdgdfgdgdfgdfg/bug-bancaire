import { BALANCES, type Mode } from '../config/balance';
import { market, newGame, PLACES, SECTORS, STATE_VERSION, unitOf, type Company, type GameState } from '../engine';

/** Une partie enregistrée. `startedAt` fait le lien entre les battements et l'heure réelle. */
export interface Save { game: GameState; startedAt: number; savedAt: number; /** Partie entre amis. */ room?: RoomLink }
/** Place du joueur dans un salon : code, identifiant et pseudo. */
export interface RoomLink { code: string; id: string; name: string; /** Heure serveur de création du salon, une fois la partie calée dessus. */ at?: string }
/** Emplacement de sauvegarde : un mode, seul ou entre amis. */
export type SlotId = Mode | `${Mode}-amis`;
export const slotOf = (mode: Mode, room?: RoomLink | null): SlotId => (room ? `${mode}-amis` : mode);
export const MODES: Mode[] = ['infini', 'semaine', 'rapide'];

// Les clés gardent l'ancien nom du jeu : les changer effacerait les parties en cours.
const key = (slot: SlotId) => `bug-bancaire/partie/${slot}`;
const OLD = 'bug-bancaire/partie';
const TUTORIAL = 'bug-bancaire/tutoriel-vu';
const ACHIEVEMENTS = 'bug-bancaire/succes';

/** Le stockage peut être bloqué ou plein (navigation privée) : le jeu continue alors sans sauvegarde. */
const safe = <T,>(f: () => T, fallback: T): T => { try { return f(); } catch { return fallback; } };

export const save = (x: Save) => safe(() => { localStorage.setItem(key(slotOf(x.game.mode, x.room)), JSON.stringify(x)); return true; }, false);
export const clear = (slot: SlotId) => safe(() => localStorage.removeItem(key(slot)), undefined);
export const load = (slot: SlotId): Save | null => safe(() => {
  const x = JSON.parse(localStorage.getItem(key(slot)) ?? 'null') as Save | null;
  if (x?.game?.version === 2) upgrade(x.game);
  if (x?.game?.version === 3) upgradeCrowd(x.game);
  if (x?.game?.version === 4) upgradeCompanies(x.game);
  if (x?.game?.version === 5) upgradeManage(x.game);
  if (x?.game?.version === 6) upgradeWaves(x.game);
  if (x?.game?.version === 7) upgradeClock(x.game);
  if (x?.game?.version === 8) upgradeSectors(x.game);
  if (x?.game?.version === 9) upgradeTaxes(x.game);
  if (x?.game?.version === 10) { x.game.version = 11; x.game.ads = { seen: [], last: {} }; }
  if (x?.game?.version === 11) upgradeEstate(x.game);
  if (x?.game?.version === 12) upgradeShares(x.game);
  if (x?.game?.version === 13) { x.game.version = 14; Object.assign(x.game.casino, { rocket: null, mines: null, path: [], winner: -1 }); }
  if (x?.game?.version === 14) upgradeEstatePlay(x.game);
  if (x?.game?.version === 15) upgradeStocks(x.game);
  return x && x.game?.version === STATE_VERSION && slotOf(x.game.mode, x.room) === slot ? x : null;
}, null);

/** Primes à ramasser, travaux à faire soi-même et demandes. Les primes partent de maintenant. */
function upgradeEstatePlay(g: GameState): void {
  g.version = 15;
  g.request = null;
  g.nextRequestAt = g.t + 30;
  for (const p of g.players) { p.collected = Object.fromEntries(Object.keys(p.estate).map((id) => [id, g.t])); p.handwork = {}; }
}

/** Prix de départ des cryptos avant leur nouveau nom. */
const OLD_PRICES: Record<string, number> = { dodo: 1, pantoufle: 10, quiche: 420, nouille: 38, goeland: 2.4, chaos: 0.08 };
/** Nouveaux prix des cryptos : chaque placement garde sa valeur. Ouvre la Bourse, rejouée depuis le départ pour que tous les amis d'un salon voient les mêmes cours. */
function upgradeStocks(g: GameState): void {
  g.version = STATE_VERSION;
  const { cryptos } = BALANCES[g.mode];
  for (const c of g.cryptos) {
    const k = cryptos.find((x) => x.id === c.id)!.price / OLD_PRICES[c.id];
    Object.assign(c, { price: c.price * k, slow: c.slow * k, next: c.next * k, history: c.history.map((n) => n * k), long: c.long.map((n) => n * k) });
    for (const p of g.players) if (p.crypto[c.id]) p.crypto[c.id].qty /= k;
  }
  const at = g.t + g.marketShift;
  const ref = newGame({ seed: g.seed, mode: g.mode });
  g.rng.stocks = ref.rng.stocks;
  ref.cryptos = ref.cryptos.filter((c) => cryptos.find((x) => x.id === c.id)!.kind === 'action');
  if (!ref.cryptos.length) return;
  while (ref.t < at) { ref.t++; market(ref); }
  g.cryptos.push(...ref.cryptos);
  g.rng.stocks = ref.rng.stocks;
}

/** Ajoute les coins entre amis. */
function upgradeShares(g: GameState): void {
  g.version = 13;
  g.marketShift = 0;
  for (const c of g.coins) c.until = '';
  for (const p of g.players) p.shares = {};
}

/** L'immobilier repart à zéro : tout ce qui a été payé est rendu quand le joueur referme le message. Rien ne se ferme, pas de début guidé. */
function upgradeEstate(g: GameState): void {
  g.version = 12;
  g.intro = null;
  g.open = [...PLACES];
  g.news = [];
  for (const p of g.players) {
    const old = p as unknown as { homes?: { paid: number }[]; agent?: boolean };
    const homes = old.homes ?? [];
    if (homes.length && !p.bot) g.news.push({ kind: 'immo', count: homes.length, euros: Math.round(homes.reduce((n, h) => n + (Number.isFinite(h.paid) ? h.paid : 0), 0)) });
    delete old.homes;
    delete old.agent;
    p.estate = {};
  }
  const old = g as unknown as { nextHomeId?: number; agency?: object };
  delete old.nextHomeId;
  delete old.agency;
}

/** Ajoute la lassitude des coins et les impôts : premier avis dans un jour, sur les revenus à venir seulement. */
function upgradeTaxes(g: GameState): void {
  g.version = 10;
  for (const c of g.coins) c.fatigue = 0;
  for (const p of g.players) p.taxed = p.stats.income;
  g.tax = { nextAt: g.t + BALANCES[g.mode].tax.every, bill: null, debt: 0, last: null };
}

/** Chaque secteur a son propre fonctionnement. Les sociétés gardent nom, niveau, bourse et valeur ; un contrat entamé est payé au prorata. */
function upgradeSectors(g: GameState): void {
  g.version = 9;
  for (const p of g.players) p.companies = p.companies.map((old) => {
    const { contract } = old as unknown as { contract?: { pay: number; done: number } | null };
    if (contract) p.cash += contract.pay * Math.min(1, Math.max(0, contract.done));
    const { id, sector, name, foundedAt, level, growth, listed, invested } = old;
    const c: Company = { id, sector, name, foundedAt, level, growth, listed, invested, rate: 0, paid: 0, news: null, d: SECTORS[sector].init(g) };
    c.rate = unitOf(g, c) * 0.6;
    return c;
  });
}

/** En Carrière, un jour dure désormais une heure. On garde le numéro du jour et l'heure affichée, tout le reste continue. */
function upgradeClock(g: GameState): void {
  g.version = 8;
  if (g.mode !== 'infini') return;
  const before = 8640;
  const now = BALANCES.infini.time.dayTicks;
  const at = g.startOfDay + g.t;
  g.startOfDay = Math.floor(at / before) * now + Math.floor(((at % before) / before) * now) - g.t;
}

/** Ajoute les vagues rapides des cryptos, à partir du prix en cours. */
function upgradeWaves(g: GameState): void {
  g.version = 7;
  for (const c of g.cryptos) Object.assign(c, { slow: c.price, wave: 0, waveSpeed: 0, next: c.price });
}

/** Ajoute la gestion : stocks pleins, aucune panne, stratégie équilibrée. */
function upgradeManage(g: GameState): void {
  g.version = 6;
  for (const p of g.players) {
    p.shops = {};
    for (const c of p.companies) Object.assign(c, { strategy: 'equilibre', strategyAt: -1e6, offers: [], offersAt: g.t, contract: null, last: null, crisis: null });
  }
}

/** Ajoute les entreprises, le rachat de la banque et le salon des coins. */
function upgradeCompanies(g: GameState): void {
  g.version = 5;
  g.bank = { percent: 0, spent: 0, boughtAt: -1e6 };
  g.nextCompanyId = 1;
  for (const c of g.coins) {
    Object.assign(c, { wish: 0, wishUntil: 0, lastTheme: -1, question: null, nextQuestionAt: g.t + 2, asked: [], lastLive: -1e6, burned: 0, lastPost: -1e6 });
    // Un coin que plus personne n'achetait retrouve un public.
    c.audience = Math.max(c.audience, 700);
    c.orders = c.orders.map((o, i) => ({ ...o, id: i + 1 }));
  }
  for (const p of g.players) { p.companies = []; p.stats = { ...p.stats, founded: 0 }; }
}

/** Ajoute le casino, les difficultés et les petits acheteurs. Un coin déjà lancé reçoit son premier public. */
function upgradeCrowd(g: GameState): void {
  g.version = 4;
  g.casino = { reels: [4, 4, 4], numbers: [], hand: null, rocket: null, mines: null, path: [], winner: -1 };
  if (g.duel) g.duel.tier = 1;
  for (const c of g.coins) { c.audience = BALANCES[g.mode].coin.crowd.on ? 200 : 0; c.crowd = { tokens: 0, euros: 0 }; c.orders = []; c.lastPartner = -1e6; }
  for (const p of g.players) { p.tiers = {}; p.stats = { ...p.stats, casinoPlays: 0, casinoNet: 0 }; }
}

/** Ajoute la vie de quartier à une partie commencée avant elle, sans rien perdre. */
function upgrade(g: GameState): void {
  g.version = 3;
  g.today = { jobs: 0, tips: 0, missions: 0 };
  g.offer = []; g.lastJobAt = -1; g.duel = null; g.nextDuelAt = g.t + 30; g.flash = null; g.nextFlashAt = g.t + 60;
  g.nextEventAt = Math.min(g.nextEventAt, g.t + 60);
  for (const p of g.players) { p.xp = 0; p.perks = {}; p.items = {}; p.stats = { ...p.stats, jobs: 0, tips: 0, duels: 0, duelsLost: 0 }; }
}

/** Reprend une partie enregistrée avant l'arrivée des modes : c'était forcément une partie rapide. */
export const migrate = () => safe(() => {
  const old = JSON.parse(localStorage.getItem(OLD) ?? 'null');
  if (!old) return;
  if (old.version === 1 && !load('rapide')) {
    const zero = { deposited: 0, tradeGain: 0, built: 0, upgraded: 0, posts: 0, choices: 0, missions: 0, controls: 0 };
    const game = {
      ...old, version: 2, mode: 'rapide', startOfDay: 0, startWeekday: 0,
      total: BALANCES.rapide.time.days * BALANCES.rapide.time.dayTicks,
      events: [], nextEventAt: 0, recentEvents: [], missions: [], control: null,
      cryptos: old.cryptos.map((c: object) => ({ ...c, long: [] })), coins: old.coins.map((c: object) => ({ ...c, long: [] })),
      players: old.players.map(({ businesses, ...p }: { businesses: Record<string, number>; stats: object }) => ({
        ...p, autoDeposit: false, works: [], boosts: [], stats: { ...zero, ...p.stats },
        sites: Object.entries(businesses).flatMap(([id, n]) => Array.from({ length: n }, () => ({ id, level: 0 }))),
      })),
    } as GameState;
    save({ game, startedAt: 0, savedAt: Date.now() });
  }
  localStorage.removeItem(OLD);
}, undefined);

const tutoKey = (long: boolean) => (long ? `${TUTORIAL}-long` : TUTORIAL);
export const tutorialSeen = (long: boolean) => safe(() => localStorage.getItem(tutoKey(long)) === '1', false);
export const markTutorial = (long: boolean) => safe(() => localStorage.setItem(tutoKey(long), '1'), undefined);

const BEST = 'bug-bancaire/records';
/** Les records d'avant les difficultés comptent comme faciles. */
const bests = (): Record<string, number> => safe(() => JSON.parse(localStorage.getItem(BEST) ?? '{}') ?? {}, {});
export const bestScore = (job: string, tier: number) => bests()[`${job}-${tier}`] ?? (tier === 0 ? bests()[job] : 0) ?? 0;
export const saveBest = (job: string, tier: number, score: number) => safe(() => localStorage.setItem(BEST, JSON.stringify({ ...bests(), [`${job}-${tier}`]: score })), undefined);

export const loadAchievements = (): string[] => safe(() => {
  const x = JSON.parse(localStorage.getItem(ACHIEVEMENTS) ?? '[]');
  return Array.isArray(x) ? x : [];
}, []);
export const saveAchievements = (ids: string[]) => safe(() => localStorage.setItem(ACHIEVEMENTS, JSON.stringify(ids)), undefined);

/** Pseudo et mémoire des salons : défis déjà réglés, dernier message lu. */
export const loadName = (): string => safe(() => localStorage.getItem('bug-bancaire/pseudo') ?? '', '');
export const saveName = (name: string) => safe(() => localStorage.setItem('bug-bancaire/pseudo', name), undefined);
export interface RoomMemory { settled: string[]; seen: string }
const roomKey = (code: string) => `bug-bancaire/salon/${code}`;
export const readRoomMemory = (code: string): RoomMemory => ({ settled: [], seen: '', ...safe(() => JSON.parse(localStorage.getItem(roomKey(code)) ?? '{}'), {}) });
export const saveRoomMemory = (code: string, x: RoomMemory) => safe(() => localStorage.setItem(roomKey(code), JSON.stringify(x)), undefined);
