import { describe, expect, it } from 'vitest';
import { advance, applyAction, atSecond, clock, joinClock, newGame, type GameState, type Origin } from '../src/engine';

const origin = (mode: 'infini' | 'semaine' = 'infini'): Origin => ({ seed: 'SALON', mode, start: { weekday: 5, hour: 20, minute: 40 } });
const fresh = (hour: number, mode: 'infini' | 'semaine' = 'infini') => newGame({ seed: 'SALON', mode, intro: mode === 'infini', start: { weekday: 2, hour, minute: 7 } });
const prices = (s: GameState) => s.cryptos.map((c) => c.price);
const day = (s: GameState) => { const c = clock(s, s.t); return [c.day, c.dayName, c.label]; };

describe('horloge commune d’un salon', () => {
  for (const mode of ['infini', 'semaine'] as const) it(`arriver plus tard donne le même jour et les mêmes cours, et ça dure (${mode})`, () => {
    // Le premier joue depuis le début, le second arrive au battement 3000 et ne joue pas pareil.
    let a = joinClock(fresh(20, mode), origin(mode), 0);
    a = advance(a, 3000);
    let b = joinClock(fresh(9, mode), origin(mode), 3000);
    expect(day(b)).toEqual(day(a));
    expect(prices(b)).toEqual(prices(a));
    b.players[0].cash = 1e6;
    const r = applyAction(b, 0, { type: 'buyCrypto', crypto: b.cryptos[2].id, euros: 1000 });
    expect(r.outcome.ok).toBe(true);
    b = r.state;
    for (const n of [1, 7, 400, 2500]) {
      a = advance(a, a.t + n); b = advance(b, b.t + n);
      expect(day(b)).toEqual(day(a));
      expect(prices(b)).toEqual(prices(a));
      expect(b.flash && [b.flash.crypto, b.flash.up]).toEqual(a.flash && [a.flash.crypto, a.flash.up]);
      for (const k of [1, 5, 9]) expect(prices(atSecond(b, k))).toEqual(prices(atSecond(a, k)));
    }
    if (mode === 'semaine') expect(b.total! - b.t).toBe(a.total! - a.t);
  });
  it('caler une partie déjà avancée garde argent, boutiques et valeur des cryptos', () => {
    let s = advance(newGame({ seed: 'SALON', mode: 'infini', start: { weekday: 1, hour: 8, minute: 0 } }), 900);
    s.players[0].cash = 9000;
    s = applyAction(s, 0, { type: 'buyBusiness', business: 'kebab' }).state;
    s = applyAction(s, 0, { type: 'buyCrypto', crypto: s.cryptos[3].id, euros: 800 }).state;
    const value = (x: GameState) => Object.entries(x.players[0].crypto).reduce((n, [id, p]) => n + p.qty * x.cryptos.find((c) => c.id === id)!.price, 0);
    const r = joinClock(s, origin(), 5000);
    expect(value(r)).toBeCloseTo(value(s), 6);
    expect(r.players[0]).toMatchObject({ cash: s.players[0].cash, works: s.players[0].works });
    expect(r.control).toEqual(s.control);
    expect(r.t).toBe(s.t);
    expect(advance(r, r.t + 2000).players[0].sites).toHaveLength(1);
  });
  it('le début guidé ne décale pas les flashs info', () => {
    const a = joinClock(fresh(20), origin(), 0); const b = structuredClone(a);
    const pass = (s: GameState) => applyAction(s, 0, { type: 'intro', did: 'passer' }).state;
    expect(pass(b).nextFlashAt).toBe(a.nextFlashAt);
    expect(prices(advance(pass(b), 1500))).toEqual(prices(advance(pass(advance(a, 700)), 1500)));
  });
  it('trois mois de cours se recalculent en quelques secondes au plus', () => {
    const t = performance.now();
    joinClock(fresh(9), origin(), 90 * 8640);
    expect(performance.now() - t).toBeLessThan(8000);
  }, 20000);
});
