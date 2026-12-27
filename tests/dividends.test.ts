import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { BALANCES } from '../src/config/balance';
import { advance, applyAction, bankDividend, cryptoOf, dailyIncome, dividends, firmDividend, joinClock, marketDividends, newGame, taxDue, taxOn, tick, type GameState } from '../src/engine';
import { addSuspicion } from '../src/engine/actions';

const start = { weekday: 1, hour: 9, minute: 0 };
const game = (seed = 'div') => newGame({ seed, mode: 'infini', start });
const me = (s: GameState) => s.players[0];

describe('bourse et dividendes', () => {
  it('huit actions en Carrière et en Semaine, aucune en Rapide', () => {
    const count = (m: 'infini' | 'semaine' | 'rapide') => BALANCES[m].cryptos.filter((c) => c.kind === 'action').length;
    expect([count('infini'), count('semaine'), count('rapide')]).toEqual([8, 8, 0]);
  });
  it('une action s’achète, verse son dividende et se revend', () => {
    let s = game(); me(s).cash = 1000;
    const r = applyAction(s, 0, { type: 'buyCrypto', crypto: 'boca', euros: 1000 });
    expect(r.outcome.ok).toBe(true); s = r.state;
    expect(dividends(s, me(s))).toBeCloseTo(30);
    const next = tick(s);
    expect(me(next).cash).toBeCloseTo((30 / 360) * (cryptoOf(next, 'boca')!.price / 62));
    expect(applyAction(next, 0, { type: 'sellCrypto', crypto: 'boca', fraction: 1 }).outcome.ok).toBe(true);
  });
  it('les bots ne touchent rien', () => {
    const s = game(); s.bank.spent = 1e6; s.players[1].crypto.boca = { qty: 100, cost: 1 };
    expect(dividends(s, s.players[1])).toBe(0);
  });
  it('banque et société en bourse versent aussi, et comptent dans les revenus', () => {
    const s = game(); const before = dailyIncome(s, me(s));
    s.bank.spent = 1e6;
    expect(bankDividend(s, me(s))).toBeCloseTo(5000);
    me(s).companies.push({ id: 1, sector: 'menage', name: 'X', foundedAt: 0, level: 10, growth: null, listed: true, invested: 0, rate: 0, paid: 0, news: null, d: {} } as never);
    expect(dailyIncome(s, me(s)) - before).toBeCloseTo(5000 + firmDividend(s, me(s).companies[0]));
  });
  it('avantages de la banque', () => {
    const s = game(); me(s).stats.income = 1e6;
    s.bank.percent = 10; addSuspicion(s, me(s), 20); expect(me(s).suspicion).toBeCloseTo(15);
    expect(taxDue(s, me(s))).toBe(taxOn(s, 1e6));
    s.bank.percent = 75; expect(taxDue(s, me(s))).toBe(Math.round(taxOn(s, 1e6) / 2));
    me(s).cash = 500; addSuspicion(s, me(s), 500);
    expect([me(s).cash, me(s).frozenUntil, me(s).suspicion]).toEqual([500, 0, 40]);
    addSuspicion(s, s.players[1], 500); expect(s.players[1].frozenUntil).toBeGreaterThan(0);
  });
  it('le contrôle prend deux fois moins à 25 %', () => {
    const run = (percent: number) => { const s = game(); s.bank.percent = percent; me(s).cash = 1000; s.control!.nextAt = 1; return me(tick(s)).cash; };
    expect([run(0), run(25)].map(Math.round)).toEqual([750, 875]);
  });
  it('une vieille partie garde la valeur de ses cryptos et reçoit la même Bourse que ses amis', async () => {
    const box = new Map<string, string>();
    Object.assign(globalThis, { localStorage: { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => box.set(k, v), removeItem: (k: string) => box.delete(k) } });
    const { load } = await import('../src/ui/storage');
    const old = JSON.parse(readFileSync(new URL('./data/partie-v11.json', import.meta.url), 'utf8'));
    const raw = old.game ?? old;
    raw.players[0].crypto = { quiche: { qty: 2, cost: 800 } };
    const value = 2 * raw.cryptos.find((c: { id: string }) => c.id === 'quiche').price;
    box.set('bug-bancaire/partie/infini', JSON.stringify({ game: raw, startedAt: 0, savedAt: 0 }));
    const s = load('infini')!.game;
    expect(s.cryptos).toHaveLength(14);
    expect(me(s).crypto.quiche.qty * cryptoOf(s, 'quiche')!.price).toBeCloseTo(value, 4);
    const friend = joinClock(newGame({ seed: 'autre', mode: 'infini', start }), { seed: s.seed, mode: 'infini', start }, s.t);
    expect(cryptoOf(friend, 'teslow')!.price).toBeCloseTo(cryptoOf(s, 'teslow')!.price, 8);
    expect(cryptoOf(advance(friend, friend.t + 50), 'boca')!.price).toBeCloseTo(cryptoOf(advance(s, s.t + 50), 'boca')!.price, 8);
    expect(marketDividends(s, me(s))).toBeCloseTo(value * 0.01, 4);
  });
  it('les actions restent dans une fourchette réaliste sur dix jours réels', () => {
    let s = game('long'); s = advance(s, 20000);
    for (const c of BALANCES.infini.cryptos.filter((x) => x.kind === 'action')) {
      const ratio = cryptoOf(s, c.id)!.price / c.price;
      expect(ratio).toBeGreaterThan(0.2); expect(ratio).toBeLessThan(5);
    }
  });
});
