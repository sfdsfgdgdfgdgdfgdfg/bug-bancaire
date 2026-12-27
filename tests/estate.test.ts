import { describe, expect, it } from 'vitest';
import { BALANCES } from '../src/config/balance';
import { advance, applyAction, bonusOf, dailyIncome, estateCount, estateIncome, newGame, PROPERTIES, propertyIncome, propertyUpgradePrice, requestPay, taxOn, tick, unlocked, worth, type Action, type GameState } from '../src/engine';

const me = (s: GameState) => s.players[0];
const act = (s: GameState, a: Action) => { const r = applyAction(s, 0, a); if (!r.outcome.ok) throw new Error(r.outcome.message); return r.state; };
const refused = (s: GameState, a: Action) => !applyAction(s, 0, a).outcome.ok;
const rich = (cash = 1e9) => { const s = newGame({ seed: 'biens', mode: 'infini', start: { weekday: 1, hour: 9, minute: 0 } }); s.players[0].cash = cash; return tick(s); };

describe('immobilier', () => {
  it('vingt biens fixes, du moins cher au plus cher, à écarts réguliers', () => {
    expect(PROPERTIES).toHaveLength(20);
    expect([PROPERTIES[0].price, PROPERTIES[19].price]).toEqual([800, 10e9]);
    PROPERTIES.forEach((x, i) => {
      expect(x.upgrades.length).toBeGreaterThanOrEqual(4);
      expect(x.upgrades.length).toBeLessThanOrEqual(6);
      if (!i) return;
      expect(x.price / PROPERTIES[i - 1].price).toBeGreaterThan(2);
      expect(x.price / PROPERTIES[i - 1].price).toBeLessThan(2.7);
      expect(x.income).toBeGreaterThan(PROPERTIES[i - 1].income);
    });
  });
  it('un bien ne s’achète qu’une fois', () => {
    const s = act(rich(5000), { type: 'property', id: 'garage' });
    expect(me(s).cash).toBeCloseTo(me(rich(5000)).cash - 800);
    expect(refused(s, { type: 'property', id: 'garage' })).toBe(true);
    expect(refused(s, { type: 'property', id: 'villa' })).toBe(true);
    for (const id of ['', 'nimporte', 'constructor', '__proto__']) expect(refused(rich(), { type: 'property', id })).toBe(true);
  });
  it('chaque amélioration ne s’installe qu’une fois ; ensemble elles coûtent le prix du bien et doublent son revenu', () => {
    for (const x of PROPERTIES) {
      let s = rich(1e12);
      const [first] = x.upgrades[0];
      expect(refused(s, { type: 'property', id: x.id, upgrade: first })).toBe(true);
      s = act(s, { type: 'property', id: x.id });
      let cost = 0;
      for (const [u] of x.upgrades) {
        const before = estateIncome(s, me(s));
        s = act(s, { type: 'property', id: x.id, upgrade: u });
        cost += propertyUpgradePrice(x, u);
        expect(estateIncome(s, me(s)), `${x.id} ${u}`).toBeGreaterThan(before);
        expect(refused(s, { type: 'property', id: x.id, upgrade: u })).toBe(true);
      }
      expect(estateIncome(s, me(s))).toBeCloseTo(2 * x.income, 4);
      expect(Math.abs(cost - x.price)).toBeLessThan(5);
      expect(refused(s, { type: 'property', id: x.id, upgrade: 'inconnue' })).toBe(true);
    }
  });
  it('rapporte en continu, même jeu fermé, et paie l’impôt', () => {
    const base = rich(1e6);
    const s = act(base, { type: 'property', id: 'villa' });
    const away = advance(s, s.t + 1000);
    const without = advance(base, s.t + 1000);
    expect(me(away).stats.income - me(without).stats.income).toBeCloseTo((PROPERTIES[7].income * 1000) / 360, 0);
    expect(dailyIncome(s, me(s)) - dailyIncome(base, me(base))).toBeCloseTo(PROPERTIES[7].income);
  });
  it('la banque n’y touche pas ; le patrimoine en compte la moitié', () => {
    const base = rich(1e6);
    const s = act(base, { type: 'property', id: 'villa' });
    expect(worth(s, me(s))).toBeCloseTo(worth(base, me(base)) - 165000);
    expect(estateCount(me(advance(s, s.control!.nextAt + 2)))).toBe(1);
  });
  it('un bien du début rapporte plus qu’une boutique moins chère', () => {
    const house = PROPERTIES.find((x) => x.id === 'maison')!;
    expect(house.income).toBeGreaterThan(BALANCES.infini.businesses.find((b) => b.id === 'casino')!.income);
    for (const x of PROPERTIES.slice(0, 6)) expect(x.income / x.price).toBeGreaterThan(0.25);
  });
  it('prime à ramasser : elle monte, plafonne, et ne remplace jamais le revenu', () => {
    let s = act(rich(1e6), { type: 'property', id: 'villa' });
    const x = PROPERTIES[7];
    expect(refused(s, { type: 'collect', id: 'villa' })).toBe(true);
    expect(refused(s, { type: 'collect', id: 'garage' })).toBe(true);
    s = advance(s, s.t + 90);
    const half = bonusOf(s, me(s), x).now;
    s = advance(s, s.t + 2000);
    const full = bonusOf(s, me(s), x);
    expect(full.now).toBeCloseTo(full.max); expect(half).toBeCloseTo(full.max / 2);
    const r = act(s, { type: 'collect', id: 'villa' });
    expect(me(r).cash).toBeCloseTo(me(s).cash + full.max);
    expect(refused(r, { type: 'collect', id: 'villa' })).toBe(true);
  });
  it('famille complète : revenus +20 %', () => {
    let s = rich(1e6);
    for (const x of PROPERTIES.slice(0, 4)) s = act(s, { type: 'property', id: x.id });
    expect(estateIncome(s, me(s))).toBeCloseTo(1.2 * PROPERTIES.slice(0, 4).reduce((n, x) => n + x.income, 0));
  });
  it('travaux faits soi-même : remise selon la note, un seul essai', () => {
    const s = act(rich(1e6), { type: 'property', id: 'garage' }); const full = propertyUpgradePrice(PROPERTIES[0], 'neons');
    for (const [score, off] of [[90, 0.3], [50, 0.15], [10, 0], [NaN, 0]]) {
      const r = act(s, { type: 'handwork', id: 'garage', upgrade: 'neons', score });
      expect(refused(r, { type: 'handwork', id: 'garage', upgrade: 'neons', score: 100 })).toBe(true);
      expect(me(r).cash - me(act(r, { type: 'property', id: 'garage', upgrade: 'neons' })).cash).toBeCloseTo(Math.round(full * (1 - off)), 0);
    }
    expect(refused(s, { type: 'handwork', id: 'villa', upgrade: 'piscine', score: 90 })).toBe(true);
    expect(refused(s, { type: 'handwork', id: 'garage', upgrade: 'piscine', score: 90 })).toBe(true);
  });
  it('demandes : pour un bien possédé, une à la fois, et sans réponse on ne perd rien', () => {
    let s = act(rich(1e6), { type: 'property', id: 'villa' });
    for (let i = 0; i < 400 && !s.request; i++) s = tick(s);
    expect(s.request!.id).toBe('villa');
    const pay = requestPay(s, me(s), PROPERTIES[7], false);
    const safe = act(s, { type: 'request', choice: 'safe' });
    expect(me(safe).cash).toBeCloseTo(me(s).cash + pay);
    expect(refused(safe, { type: 'request', choice: 'safe' })).toBe(true);
    let won = 0;
    for (let i = 0; i < 60; i++) { const x = structuredClone(s); x.rng.actions = i * 7919; const r = act(x, { type: 'request', choice: 'bold' }); expect(me(r).cash).toBeGreaterThanOrEqual(me(s).cash); if (me(r).cash > me(s).cash) won++; }
    expect(won).toBeGreaterThan(15); expect(won).toBeLessThan(45);
    expect(me(act(s, { type: 'request', choice: 'refuse' })).cash).toBe(me(s).cash);
  });
  it('en Semaine, un bien se rembourse avant la fin', () => {
    const s = newGame({ seed: 'b', mode: 'semaine' });
    expect(PROPERTIES[0].price / propertyIncome(s, PROPERTIES[0])).toBeLessThan(4);
  });
  it('fermé en partie rapide, et tant que la rubrique n’est pas ouverte', () => {
    const r = newGame({ seed: 'r' }); me(r).cash = 1e5;
    expect(refused(r, { type: 'property', id: 'garage' })).toBe(true);
    const s = rich(); s.open = ['marche'];
    expect(refused(s, { type: 'property', id: 'garage' })).toBe(true);
  });
  it('succès : premier bien, bien complet, dix, puis vingt', () => {
    let s = rich(1e12);
    s = act(s, { type: 'property', id: 'garage' });
    expect(unlocked(s)).toContain('proprio');
    expect(unlocked(s)).not.toContain('renove');
    for (const [u] of PROPERTIES[0].upgrades) s = act(s, { type: 'property', id: 'garage', upgrade: u });
    expect(unlocked(s)).toContain('renove');
    for (const x of PROPERTIES.slice(1)) s = act(s, { type: 'property', id: x.id });
    expect(unlocked(s)).toEqual(expect.arrayContaining(['dix-biens', 'vingt-biens']));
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
