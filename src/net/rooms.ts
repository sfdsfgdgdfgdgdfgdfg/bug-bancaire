import type { Mode } from '../config/balance';
import type { JobId } from '../engine';
import { PROJECT, SERVER } from './config';

/** Accès au serveur des salons, par l'API web de Firestore : quelques requêtes, aucune bibliothèque. */
export interface Room { mode: Mode; seed: string; host: string; at: string; startedAt?: string }
export interface Friend { id: string; name: string; score: number; worth: number; income: number; status: string; done: boolean; at: string }
export interface Message { id: string; from: string; text: string; at: string }
/** Défi : `a` est le score de celui qui défie, `b` celui de l'autre, -1 tant qu'il n'a pas joué. */
export interface Challenge { id: string; from: string; to: string; job: JobId; bet: number; a: number; b: number; state: 'open' | 'done' | 'refused'; at: string }
/** Coin d'un ami : réserve à l'heure `until`, dernier ordre d'ami déjà compté dedans. */
export interface SharedCoin { id: string; name: string; emoji: string; slogan: string; euros: number; tokens: number; hype: number; born: number; state: 'ouvert' | 'vide' | 'ferme'; until: string; at: string }
export interface Trade { id: string; from: string; to: string; born: number; euros: number; qty: number; at: string }
export type Summary = Omit<Friend, 'id' | 'at'>;

type Raw = { stringValue?: string; integerValue?: string; doubleValue?: number | string; booleanValue?: boolean; timestampValue?: string };
type Doc = { name: string; fields?: Record<string, Raw> };
type Data = Record<string, string | number | boolean>;

const ROOT = `projects/${PROJECT}/databases/(default)/documents`;
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const random = (n: number, from: string) => Array.from(crypto.getRandomValues(new Uint32Array(n)), (x) => from[x % from.length]).join('');
export const newId = () => random(16, 'abcdefghijkmnpqrstuvwxyz23456789');
export const cleanCode = (x: string) => x.toUpperCase().replace(/[^A-Z2-9]/g, '').slice(0, 6);
export const available = PROJECT !== '';

const encode = (x: Data): Record<string, Raw> => Object.fromEntries(Object.entries(x).map(([k, v]) => [k,
  typeof v === 'string' ? { stringValue: v } : typeof v === 'boolean' ? { booleanValue: v } : Number.isInteger(v) && Math.abs(v) < 1e15 ? { integerValue: String(v) } : { doubleValue: v }]));
/** Heure du serveur à neuf décimales : deux heures se comparent alors comme du texte. */
const stamp = (t: string) => { const [day, rest = ''] = t.replace('Z', '').split('.'); return `${day}.${rest.padEnd(9, '0')}Z`; };
const value = (r: Raw) => r.stringValue ?? (r.timestampValue && stamp(r.timestampValue)) ?? r.booleanValue ?? Number(r.integerValue ?? r.doubleValue ?? 0);
const decode = <T,>(doc: Doc) => ({ id: doc.name.split('/').pop(), ...Object.fromEntries(Object.entries(doc.fields ?? {}).map(([k, v]) => [k, value(v)])) }) as T;

export class NetError extends Error { constructor(readonly status: number) { super(`Serveur : ${status}`); } }
async function call(path: string, body?: unknown): Promise<unknown> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 9000);
  try {
    const r = await fetch(`${SERVER}/v1/${ROOT}${path}`, { method: body ? 'POST' : 'GET', body: body ? JSON.stringify(body) : undefined, signal: stop.signal });
    if (!r.ok) throw new NetError(r.status);
    return await r.json();
  } finally { clearTimeout(timer); }
}
/** Écrit un document. L'heure `stamp` est toujours celle du serveur, pour que des téléphones mal réglés restent d'accord. */
const write = (path: string, data: Data, { exists, stamp = 'at', mask = false }: { exists?: boolean; stamp?: string; mask?: boolean } = {}) => call(':commit', {
  writes: [{
    update: { name: `${ROOT}/${path}`, fields: encode(data) }, ...(mask ? { updateMask: { fieldPaths: Object.keys(data) } } : {}),
    updateTransforms: [{ fieldPath: stamp, setToServerValue: 'REQUEST_TIME' }], ...(exists === undefined ? {} : { currentDocument: { exists } }),
  }],
});
/** Un document écrit au même moment par un autre téléphone peut apparaître un peu après les autres : on relit toujours les dernières secondes. */
const OVERLAP = 12_000;
const earlier = (t: string) => { const ms = Date.parse(t); return ms > OVERLAP ? new Date(ms - OVERLAP).toISOString() : t; };
async function changes<T>(code: string, what: string, since: string, limit = 60): Promise<T[]> {
  const rows = await call(`/rooms/${code}:runQuery`, {
    structuredQuery: {
      from: [{ collectionId: what }], limit,
      where: { fieldFilter: { field: { fieldPath: 'at' }, op: 'GREATER_THAN', value: { timestampValue: earlier(since) } } },
      // Du plus récent au plus ancien : si la limite coupe, ce sont les vieux qui manquent.
      orderBy: [{ field: { fieldPath: 'at' }, direction: 'DESCENDING' }],
    },
  }) as { document?: Doc }[];
  return rows.flatMap((r) => (r.document ? [decode<T>(r.document)] : [])).reverse();
}

export const START = '1970-01-01T00:00:00Z';
export async function createRoom(mode: Mode, seed: string, host: string): Promise<string> {
  for (let i = 0; ; i++) {
    const code = random(6, LETTERS);
    // Code déjà pris : on en tire un autre.
    try { await write(`rooms/${code}`, { mode, seed, host }, { exists: false }); return code; } catch (e) { if (!(e instanceof NetError && e.status === 409) || i > 4) throw e; }
  }
}
export async function getRoom(code: string): Promise<Room | null> {
  try { return decode<Room>(await call(`/rooms/${code}`) as Doc); } catch (e) { if (e instanceof NetError && e.status === 404) return null; throw e; }
}
export const startRoom = (code: string) => write(`rooms/${code}`, {}, { exists: true, stamp: 'startedAt', mask: true });
export const pushPlayer = (code: string, id: string, x: Summary) => write(`rooms/${code}/players/${id}`, { ...x });
export const sendMessage = (code: string, from: string, text: string) => write(`rooms/${code}/messages/${newId()}`, { from, text });
export const sendChallenge = (code: string, x: { from: string; to: string; job: JobId; bet: number; a: number }) => write(`rooms/${code}/duels/${newId()}`, { ...x, b: -1, state: 'open' }, { exists: false });
export const answerChallenge = (code: string, id: string, b: number) => write(`rooms/${code}/duels/${id}`, { b, state: b < 0 ? 'refused' : 'done' }, { exists: true, mask: true });
export const players = (code: string, since: string) => changes<Friend>(code, 'players', since);
export const messages = (code: string, since: string) => changes<Message>(code, 'messages', since, 40);
export const pushCoin = (code: string, id: string, x: Omit<SharedCoin, 'id' | 'at'>) => write(`rooms/${code}/coins/${id}`, { ...x });
export const coins = (code: string, since: string) => changes<SharedCoin>(code, 'coins', since);
/** Envoie un ordre et le renvoie daté par le serveur, pour l'afficher sans attendre la prochaine lecture. */
export async function sendTrade(code: string, x: Omit<Trade, 'id' | 'at'>): Promise<Trade> {
  const id = newId();
  const r = await write(`rooms/${code}/trades/${id}`, { ...x }, { exists: false }) as { writeResults?: { transformResults?: Raw[] }[]; commitTime?: string };
  return { ...x, id, at: stamp(r.writeResults?.[0]?.transformResults?.[0]?.timestampValue ?? r.commitTime ?? new Date().toISOString()) };
}
export const trades = (code: string, since: string) => changes<Trade>(code, 'trades', since, 200);
export const challenges = (code: string, since: string) => changes<Challenge>(code, 'duels', since);
