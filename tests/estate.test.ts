import { describe, expect, it } from 'vitest';
import { BALANCES } from '../src/config/balance';
import { advance, applyAction, HOME_KINDS, homeIncome, homeRent, homeSale, homeUpgrades, homeUpgradePrice, homeWorth, newGame, offerPrice, taxOn, tick, worth, type Action, type GameState } from '../src/engine';

const HOUR = 360;
const me = (s: GameState) => s.players[0];
const act = (s: GameState, a: Action) => { const r = applyAction(s, 0, a); if (!r.outcome.ok) throw new Error(r.outcome.message); return r.state; };
const refused = (s: GameState, a: Action) => !applyAction(s, 0, a).outcome.ok;
const rich = (cash = 1e9) => { const s = newGame({ seed: 'biens', mode: 'infini', start: { weekday: 1, hour: 9, minute: 0 } }); s.players[0].cash = cash; return tick(s); };
const owner = (kind = 'maison') => { const s = rich(); s.agency.offers[0] = { kind, street: 'rue Haute', cond: 60, rate: 1, up: {} }; return act(s, { type: 'home', act: 'buy', id: 0 }); };

describe('immobilier', () => {
  it('l’agence propose trois biens différents, renouvelés, et adaptés à la bourse', () => {
    const s = rich(3000);
    expect(new Set(s.agency.offers.map((o) => o.kind)).size).toBe(3);
    expect(s.agency.offers.some((o) => offerPrice(s, o) < 5000)).toBe(true);
    expect(advance(s, 300).agency.until).toBeGreaterThan(s.agency.until);
  });
  it('acheter puis revendre aussitôt fait toujours perdre un peu', () => {
    for (let i = 0; i < 20; i++) {
      const s = advance(rich(), 1 + i * 240);
      const r = act(s, { type: 'home', act: 'buy', id: i % 3 });
      const h = me(r).homes[0];
      expect(homeSale(r, h)).toBeLessThan(h.paid);
    }
  });
  it('chaque amélioration de chaque bien augmente loyer et valeur, sans se rembourser à la revente', () => {
    for (const k of HOME_KINDS) for (const u of homeUpgrades({ kind: k.id })) {
      let s = owner(k.id);
      const before = me(s).homes[0]; const at = s.t;
      const price = homeUpgradePrice(before, u.id);
      s = act(s, { type: 'home', act: 'work', id: 1, what: u.id });
      expect(refused(s, { type: 'home', act: 'work', id: 1, what: u.id })).toBe(true);
      s = advance(s, s.t + 400);
      const h = me(s).homes[0];
      expect(h.up[u.id]).toBe(1);
      expect(homeRent(s, h)).toBeGreaterThan(homeRent(s, before));
      const gain = homeWorth(s, h, at) - homeWorth(s, before, at);
      expect(gain).toBeGreaterThan(0);
      expect(gain).toBeLessThan(price);
    }
  });
  it('un bien vide ne rapporte rien, loué il paie, puis le bail finit', () => {
    let s = owner();
    expect(homeIncome(s, me(s), me(s).homes[0])).toBe(0);
    s = act(s, { type: 'home', act: 'rent', id: 1, what: '1' });
    const h = me(s).homes[0];
    expect(homeIncome(s, me(s), h)).toBeGreaterThan(homeRent(s, h));
    expect(refused(s, { type: 'home', act: 'rent', id: 1, what: '0' })).toBe(true);
    s = advance(s, s.t + 9 * HOUR);
    expect(me(s).homes[0].tenant).toBeNull();
    expect(me(s).homes[0].candidates).toHaveLength(2);
    expect(me(s).homes[0].cond).toBeLessThan(60);
  });
  it('le gérant reloue tout seul contre une part', () => {
    let s = act(owner(), { type: 'home', act: 'agent', id: 0 });
    s = advance(s, s.t + 24 * HOUR);
    const h = me(s).homes[0];
    expect(h.tenant).not.toBeNull();
    expect(homeIncome(s, me(s), h)).toBeCloseTo(homeRent(s, h) * h.tenant!.pay * 0.85);
  });
  it('remise en état, bricolage, et contrôle de la banque sans effet sur les biens', () => {
    let s = owner();
    const fixed = act(s, { type: 'home', act: 'fix', id: 1, what: '80' });
    expect(me(fixed).homes[0].cond).toBe(80);
    expect(refused(fixed, { type: 'home', act: 'fix', id: 1, what: '80' })).toBe(true);
    s = advance(act(s, { type: 'home', act: 'work', id: 1, what: 'etat' }), s.t + 200);
    expect(me(s).homes[0].cond).toBe(100);
    expect(worth(s, me(s))).toBeGreaterThan(me(s).cash);
    const n = me(s).homes.length;
    s = advance(s, s.control!.nextAt + 1);
    expect(me(s).homes).toHaveLength(n);
  });
  it('ordres absurdes refusés, dix biens au plus, rien en partie rapide', () => {
    const s = owner();
    for (const a of ['buy', 'rent', 'work', 'fix', 'sell'] as const) expect(refused(s, { type: 'home', act: a, id: 99, what: 'x' })).toBe(true);
    expect(refused(s, { type: 'home', act: 'work', id: 1, what: 'piscine' })).toBe(true);
    const full = structuredClone(s);
    me(full).homes = Array.from({ length: 10 }, (_, i) => ({ ...me(s).homes[0], id: i + 1 }));
    expect(refused(full, { type: 'home', act: 'buy', id: 0 })).toBe(true);
    expect(refused(newGame({ seed: 'r' }), { type: 'home', act: 'buy', id: 0 })).toBe(true);
  });
});

describe('impôts', () => {
  const T = BALANCES.infini.tax;
  const billed = (cash = 1e6) => { const s = rich(cash); s.t = T.every - 1; me(s).stats.income = 30000; me(s).taxed = 0; const r = tick(s); return r; };
  it('barème par tranches, rien sous le premier seuil', () => {
    const s = rich();
    expect(taxOn(s, 900)).toBe(0);
    expect(taxOn(s, 30000)).toBe(Math.round(19000 * 0.08 + 10000 * 0.12));
    expect(taxOn(s, 2e6)).toBeLessThan(2e6 * 0.16);
  });
  it('un avis par vrai jour, dans les deux modes longs, payable une fois', () => {
    expect(BALANCES.semaine.tax.on && BALANCES.infini.tax.on && !BALANCES.rapide.tax.on).toBe(true);
    const s = billed();
    const { amount } = s.tax.bill!;
    expect(amount).toBeGreaterThanOrEqual(2720);
    const r = act(s, { type: 'tax', fraud: false });
    expect(me(r).cash).toBeCloseTo(me(s).cash - amount);
    expect(refused(r, { type: 'tax', fraud: false })).toBe(true);
    expect(me(r).taxed).toBe(me(s).stats.income);
  });
  it('impayé : prélevé avec majoration, jamais au coffre, le reste est reporté', () => {
    const s = billed(100);
    me(s).cash = 100; me(s).vault = 5000;
    const due = structuredClone(s); due.t = s.tax.bill!.due - 1; due.control!.nextAt = 1e9;
    const r = tick(due);
    expect(r.tax.bill).toBeNull();
    expect(me(r).cash).toBeGreaterThanOrEqual(0);
    expect(me(r).vault).toBe(5000);
    expect(r.tax.debt).toBeGreaterThan(0);
  });
  it('frauder coûte moins ou beaucoup plus, selon la chance', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const s = billed();
      for (let k = 0; k < i; k++) s.t += 1;
      s.rng = newGame({ seed: `f${i}`, mode: 'infini' }).rng;
      const r = act(s, { type: 'tax', fraud: true });
      const paid = me(s).cash - me(r).cash;
      expect(me(r).suspicion).toBeGreaterThan(0);
      seen.add(paid < s.tax.bill!.amount ? 'passé' : 'pris');
    }
    expect(seen.size).toBe(2);
  });
});

describe('défis entre amis', () => {
  it('bloque puis rend la mise, même compte gelé, sans jamais créer de dette', () => {
    const s = rich(500);
    me(s).frozenUntil = s.t + 100;
    const cash = me(s).cash;
    const down = act(s, { type: 'friend', euros: -200, won: null, label: '' });
    expect(me(down).cash).toBeCloseTo(cash - 200);
    const up = act(down, { type: 'friend', euros: 400, won: true, label: '' });
    expect(me(up).stats.duels).toBe(1);
    expect(me(act(s, { type: 'friend', euros: -1e9, won: false, label: '' })).cash).toBe(0);
    expect(refused(s, { type: 'friend', euros: NaN, won: null, label: '' })).toBe(true);
  });
});
