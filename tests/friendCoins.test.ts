import { describe, expect, it } from 'vitest';
import { applyAction, applyTrade, friendQty, friendRoom, newGame, poolPrice, quoteCoinSell, shareKey, worth, type Action, type GameState } from '../src/engine';

const me = (s: GameState) => s.players[0];
const act = (s: GameState, a: Action) => { const r = applyAction(s, 0, a); if (!r.outcome.ok) throw new Error(r.outcome.message); return r.state; };
const refused = (s: GameState, a: Action) => !applyAction(s, 0, a).outcome.ok;
const game = (seed: string) => { const s = newGame({ seed, mode: 'infini', start: { weekday: 1, hour: 9, minute: 0 } }); me(s).cash = 5000; return s; };
const owner = () => act(game('createur'), { type: 'launchCoin', name: 'Mirabelle', emoji: '🐸', slogan: '' });
const coin = (s: GameState) => s.coins.find((c) => c.id === 0)!;
const pool = (s: GameState) => ({ euros: coin(s).euros, tokens: coin(s).tokens });
const T = (n: number) => `2026-12-26T10:00:${String(n).padStart(2, '0')}.000000000Z`;

describe('coins entre amis', () => {
  it('l’achat d’un ami fait monter le prix chez le créateur, exactement comme chez l’ami', () => {
    const a = owner(); const seen = pool(a); const key = shareKey('lea', coin(a).launchedAt);
    const b = act(game('ami'), { type: 'buyShare', key, name: 'Mirabelle', euros: 300, pool: seen });
    expect(me(b).cash).toBe(4700);
    expect(me(b).shares[key].qty).toBeCloseTo(friendQty(seen, 300));
    const after = act(a, { type: 'friendTrade', who: 'Max', born: coin(a).launchedAt, at: T(1), euros: 300, qty: friendQty(seen, 300) });
    expect(poolPrice(coin(after))).toBeGreaterThan(poolPrice(coin(a)));
    expect(poolPrice(coin(after))).toBeCloseTo(poolPrice(applyTrade(seen, { euros: 300, qty: 0 })), 10);
    expect(coin(after).orders.at(-1)).toMatchObject({ who: 'Max', euros: 300 });
  });
  it('acheter puis revendre aussitôt ne rapporte rien, et le prix revient', () => {
    const seen = pool(owner());
    const b = act(game('ami'), { type: 'buyShare', key: 'k', name: 'M', euros: 300, pool: seen });
    const high = applyTrade(seen, { euros: 300, qty: 0 });
    const c = act(b, { type: 'sellShare', key: 'k', fraction: 1, pool: high });
    expect(me(c).cash).toBeLessThanOrEqual(5000 + 1e-6);
    expect(me(c).cash).toBeGreaterThan(4999);
    expect(me(c).shares).toEqual({});
    expect(poolPrice(applyTrade(high, { euros: 0, qty: me(b).shares.k.qty }))).toBeCloseTo(poolPrice(seen), 8);
  });
  it('un ordre ne passe qu’une fois, même relu, et pas pour un ancien coin', () => {
    const a = owner(); const born = coin(a).launchedAt;
    const once = act(a, { type: 'friendTrade', who: 'Max', born, at: T(5), euros: 100, qty: 1 });
    for (const at of [T(5), T(4)]) expect(refused(once, { type: 'friendTrade', who: 'Max', born, at, euros: 100, qty: 1 })).toBe(true);
    expect(refused(a, { type: 'friendTrade', who: 'Max', born: born + 1, at: T(6), euros: 100, qty: 1 })).toBe(true);
    const gone = act(a, { type: 'closeCoin' });
    expect(refused(gone, { type: 'friendTrade', who: 'Max', born, at: T(6), euros: 100, qty: 1 })).toBe(true);
  });
  it('le placement est plafonné, et le patrimoine suit le dernier prix', () => {
    const seen = pool(owner()); const s = game('riche'); me(s).cash = 1e9;
    const room = friendRoom(me(s), 'k', seen);
    expect(refused(s, { type: 'buyShare', key: 'k', name: 'M', euros: room + 1, pool: seen })).toBe(true);
    const b = act(s, { type: 'buyShare', key: 'k', name: 'M', euros: room, pool: seen });
    expect(friendRoom(me(b), 'k', seen)).toBeCloseTo(0);
    const up = act(b, { type: 'shareValues', values: { k: 12345 } });
    expect(worth(up, me(up)) - worth(b, me(b))).toBeCloseTo(12345 - me(b).shares.k.value);
    const lost = act(up, { type: 'shareValues', values: { k: null } });
    expect(me(lost).shares).toEqual({});
  });
  it('données absurdes : jamais d’argent créé ni de réserve cassée', () => {
    const a = owner(); const born = coin(a).launchedAt;
    for (const [euros, qty] of [[NaN, NaN], [-5, -5], [1e17, 0], [0, 1e17], [0, 0]]) {
      const s = applyAction(a, 0, { type: 'friendTrade', who: 'X', born, at: T(9), euros, qty }).state;
      expect(coin(s).euros).toBeGreaterThan(0); expect(coin(s).tokens).toBeGreaterThan(0);
      expect(Number.isFinite(poolPrice(coin(s)))).toBe(true);
      expect(coin(s).euros).toBeLessThan(coin(a).euros * 3);
    }
    const s = game('x');
    for (const p of [{ euros: 0, tokens: 1 }, { euros: NaN, tokens: 1 }, { euros: 1000, tokens: -1 }]) expect(refused(s, { type: 'buyShare', key: 'k', name: 'M', euros: 10, pool: p })).toBe(true);
    expect(refused(s, { type: 'sellShare', key: 'k', fraction: 1, pool: pool(a) })).toBe(true);
    // Vendre plus que la réserve ne contient rend au plus l'argent vraiment versé.
    expect(quoteCoinSell(pool(a), 1e17)).toBeLessThan(coin(a).euros);
  });
  it('compte gelé : ses ordres attendent, ceux des amis passent', () => {
    const a = owner(); me(a).frozenUntil = a.t + 100;
    expect(refused(a, { type: 'buyShare', key: 'k', name: 'M', euros: 10, pool: pool(a) })).toBe(true);
    expect(refused(a, { type: 'friendTrade', who: 'Max', born: coin(a).launchedAt, at: T(1), euros: 50, qty: 1 })).toBe(false);
  });
});
