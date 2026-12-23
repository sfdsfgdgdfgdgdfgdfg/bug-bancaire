/** 1000 parties entre stratégies légale, filou et mixte. Usage : npm run simulate [-- nombre] */
import { TOTAL_SECONDS } from '../src/config/balance';
import { newGame, ranking, type Strategy } from '../src/engine';
import { tickMut } from '../src/engine/tick';

const GAMES = Number(process.argv[2] ?? 1000);
const PREFIX = process.argv[3] ?? 'simulation';
const NAMES: Strategy[] = ['legale', 'filou', 'mixte'];
interface Totals { wins: number; seats: number; scores: number[]; freezes: number; robs: number; bugs: number; dumps: number; farms: number }
const agg = Object.fromEntries(NAMES.map((n) => [n, { wins: 0, seats: 0, scores: [] as number[], freezes: 0, robs: 0, bugs: 0, dumps: 0, farms: 0 }])) as Record<Strategy, Totals>;

for (let g = 0; g < GAMES; g++) {
  // 8 places réparties 3/3/2. La stratégie minoritaire et les places tournent : sur l'ensemble, chacune a le même nombre de bots.
  const minority = NAMES[g % 3];
  const seats: Strategy[] = NAMES.flatMap((n) => Array<Strategy>(n === minority ? 2 : 3).fill(n));
  const strategies = seats.map((_, i) => seats[(i + g) % 8]);
  const s = newGame({ seed: `${PREFIX}-${g}`, strategies });
  while (s.t < TOTAL_SECONDS) tickMut(s);
  agg[ranking(s)[0].strategy].wins++;
  for (const p of s.players) {
    const a = agg[p.strategy];
    a.seats++;
    a.scores.push(p.vault);
    a.freezes += p.stats.freezes;
    a.robs += p.stats.robs + p.stats.robFails;
    a.bugs += p.stats.bugs + p.stats.traps;
    a.dumps += p.stats.dumps;
    a.farms += p.businesses.farm > 0 ? 1 : 0;
  }
}

const q = (xs: number[], f: number) => Math.round(xs.sort((a, b) => a - b)[Math.floor((xs.length - 1) * f)]);
console.log(`${GAMES} parties, 8 participants par partie, seeds « ${PREFIX}-0 » à « ${PREFIX}-${GAMES - 1} »\n`);
console.table(Object.fromEntries(NAMES.map((n) => {
  const a = agg[n];
  return [n, {
    'victoires %': +(100 * a.wins / GAMES).toFixed(1),
    'score médian €': q(a.scores, 0.5), 'bas 10 % €': q(a.scores, 0.1), 'haut 10 % €': q(a.scores, 0.9),
    'gels/partie': +(a.freezes / a.seats).toFixed(2), 'braquages': +(a.robs / a.seats).toFixed(2),
    'bugs': +(a.bugs / a.seats).toFixed(2), 'ventes massives': +(a.dumps / a.seats).toFixed(2), 'ont une ferme %': Math.round(100 * a.farms / a.seats),
  }];
})));
const ok = NAMES.every((n) => agg[n].wins / GAMES >= 0.2 && agg[n].wins / GAMES <= 0.5);
console.log(ok ? 'Équilibre respecté : chaque stratégie gagne entre 20 et 50 % des parties.' : 'DÉSÉQUILIBRE : au moins une stratégie sort de la plage 20 à 50 %.');
process.exitCode = ok ? 0 : 1;
