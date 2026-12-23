/**
 * Parties entre stratégies légale, filou et mixte.
 * Usage : npm run simulate [-- mode] [nombre] [seed]
 * Modes : rapide (1000 parties), semaine (1000), infini (200 parties arrêtées après 21 jours).
 */
import { fork } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { rules, type Mode } from '../src/config/balance';
import { newGame, ranking, worth, type Strategy } from '../src/engine';
import { tickMut } from '../src/engine/tick';

const mode = (process.argv[2] ?? 'rapide') as Mode;
const GAMES = Number(process.argv[3] ?? (mode === 'infini' ? 200 : 1000));
const PREFIX = process.argv[4] ?? 'simulation';
const NAMES: Strategy[] = ['legale', 'filou', 'mixte'];
if (!['rapide', 'semaine', 'infini'].includes(mode)) throw new Error('Mode attendu : rapide, semaine ou infini.');

interface Totals { wins: number; seats: number; scores: number[]; freezes: number; robs: number; bugs: number; dumps: number; sites: number; levels: number }
type All = Record<Strategy, Totals>;
const empty = (): All => Object.fromEntries(NAMES.map((n) => [n, { wins: 0, seats: 0, scores: [], freezes: 0, robs: 0, bugs: 0, dumps: 0, sites: 0, levels: 0 }])) as unknown as All;

function play(g: number, all: All): void {
  // 8 places réparties 3/3/2. La stratégie minoritaire et les places tournent : sur l'ensemble, chacune a le même nombre de bots.
  const minority = NAMES[g % 3];
  const seats: Strategy[] = NAMES.flatMap((n) => Array<Strategy>(n === minority ? 2 : 3).fill(n));
  const s = newGame({ seed: `${PREFIX}-${g}`, mode, start: { weekday: g % 7, hour: 8 + (g % 13), minute: 0 }, strategies: seats.map((_, i) => seats[(i + g) % 8]) });
  const end = s.total ?? 21 * rules(s).time.dayTicks;
  while (s.t < end) tickMut(s);
  all[ranking(s)[0].strategy].wins++;
  for (const p of s.players) {
    const a = all[p.strategy];
    a.seats++;
    a.scores.push(s.total === null ? worth(s, p) : p.vault);
    a.freezes += p.stats.freezes;
    a.robs += p.stats.robs + p.stats.robFails;
    a.bugs += p.stats.bugs + p.stats.traps;
    a.dumps += p.stats.dumps;
    a.sites += p.sites.length;
    a.levels += p.stats.upgraded;
  }
}

if (process.send) {
  const [shard, shards] = process.env.SHARD!.split('/').map(Number);
  const all = empty();
  for (let g = shard; g < GAMES; g += shards) play(g, all);
  process.send(all, () => process.exit(0));
} else {
  const shards = Math.min(availableParallelism(), GAMES);
  const parts = await Promise.all(Array.from({ length: shards }, (_, i) => new Promise<All>((done, fail) => {
    const child = fork(fileURLToPath(import.meta.url), [mode, String(GAMES), PREFIX], { env: { ...process.env, SHARD: `${i}/${shards}` } });
    child.once('message', (m) => done(m as All));
    child.once('exit', (code) => code && fail(new Error(`Simulation interrompue (${code}).`)));
  })));
  const all = empty();
  for (const part of parts) for (const n of NAMES) {
    const { scores, ...rest } = part[n];
    all[n].scores.push(...scores);
    for (const k of Object.keys(rest) as (keyof typeof rest)[]) all[n][k] += rest[k];
  }
  const q = (xs: number[], f: number) => Math.round(xs[Math.floor((xs.length - 1) * f)]);
  console.log(`Mode ${mode} : ${GAMES} parties, 8 participants par partie, seeds « ${PREFIX}-0 » à « ${PREFIX}-${GAMES - 1} »\n`);
  console.table(Object.fromEntries(NAMES.map((n) => {
    const a = all[n];
    a.scores.sort((x, y) => x - y);
    const each = (v: number) => +(v / a.seats).toFixed(2);
    return [n, {
      'victoires %': +(100 * a.wins / GAMES).toFixed(1),
      'médiane €': q(a.scores, 0.5), 'bas 10 % €': q(a.scores, 0.1), 'haut 10 % €': q(a.scores, 0.9),
      gels: each(a.freezes), braquages: each(a.robs), bugs: each(a.bugs), 'ventes massives': each(a.dumps), business: each(a.sites), améliorations: each(a.levels),
    }];
  })));
  const ok = NAMES.every((n) => all[n].wins / GAMES >= 0.2 && all[n].wins / GAMES <= 0.5);
  console.log(ok ? 'Équilibre respecté : chaque stratégie gagne entre 20 et 50 % des parties.' : 'DÉSÉQUILIBRE : au moins une stratégie sort de la plage 20 à 50 %.');
  process.exitCode = ok ? 0 : 1;
}
