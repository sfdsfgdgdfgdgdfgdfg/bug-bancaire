import { describe, expect, it } from 'vitest';
import { adReady, adsLeft, advance, applyAction, dailyIncome, newGame, shopIncome, tick, type Action, type AdPlace, type GameState } from '../src/engine';

const me = (s: GameState) => s.players[0];
const act = (s: GameState, a: Action) => { const r = applyAction(s, 0, a); if (!r.outcome.ok) throw new Error(r.outcome.message); return r.state; };
const base = () => { const s = newGame({ seed: 'pub', mode: 'infini', start: { weekday: 1, hour: 9, minute: 0 } }); s.players[0].cash = 1e6; s.players[0].sites = [{ id: 'kebab', level: 0 }]; return tick(s); };
const PLACES: AdPlace[] = ['revenus', 'chantiers', 'societe', 'direct', 'boulots', 'impots'];

describe('bonus contre une pub', () => {
  it('rien n’est proposé quand le bonus ne sert à rien, ni en partie rapide', () => {
    const s = base();
    expect(PLACES.filter((x) => adReady(s, x, 1))).toEqual(['revenus']);
    const r = newGame({ seed: 'r' });
    expect([...PLACES, 'absence' as const].some((x) => adReady(r, x))).toBe(false);
  });
  it('boost de revenus temporaire, puis délai avant le suivant', () => {
    const s = base();
    const r = act(s, { type: 'ad', place: 'revenus' });
    expect(shopIncome(r, me(r))).toBeCloseTo(shopIncome(s, me(s)) * 1.5);
    expect(adReady(r, 'revenus')).toBe(false);
    expect(adReady(advance(r, r.t + 270), 'revenus')).toBe(true);
    expect(me(advance(r, r.t + 100)).boosts).toHaveLength(0);
  });
  it('chantiers et développements avancent, sans finir dans le passé', () => {
    let s = act(base(), { type: 'buyBusiness', business: 'gym' });
    s = act(s, { type: 'found', sector: 'menage', name: 'X' });
    s = act(s, { type: 'grow', company: 1 });
    const [work, grow] = [me(s).works[0].endsAt, me(s).companies[0].growth!.endsAt];
    let r = act(s, { type: 'ad', place: 'chantiers' });
    expect(me(r).works[0].endsAt).toBe(Math.max(s.t + 1, work - 180));
    r = act(r, { type: 'ad', place: 'societe', company: 1 });
    expect(me(r).companies[0].growth!.endsAt).toBe(Math.max(s.t + 1, grow - 360));
  });
  it('impôts, boulots, direct et absence', () => {
    const s = base();
    s.tax.bill = { amount: 1000, due: s.t + 500 };
    expect(act(s, { type: 'ad', place: 'impots' }).tax.bill!.amount).toBe(850);
    s.today.jobs = 10;
    expect(act(s, { type: 'ad', place: 'boulots' }).today.jobs).toBe(5);
    let c = act(s, { type: 'launchCoin', name: 'C', emoji: '🐸', slogan: '' });
    c = act(c, { type: 'live', score: 80 });
    expect(applyAction(c, 0, { type: 'live', score: 80 }).outcome.ok).toBe(false);
    expect(applyAction(act(c, { type: 'ad', place: 'direct' }), 0, { type: 'live', score: 80 }).outcome.ok).toBe(true);
    expect(me(act(s, { type: 'ad', place: 'absence', gained: 1000 })).cash).toBeCloseTo(me(s).cash + 300);
    const cheat = me(act(s, { type: 'ad', place: 'absence', gained: 1e15 })).cash - me(s).cash;
    expect(cheat).toBeLessThanOrEqual(dailyIncome(s, me(s)) * 48 * 0.3 + 1);
    expect(me(act(s, { type: 'ad', place: 'absence', gained: NaN })).cash).toBe(me(s).cash);
  });
  it('dix par jour réel au plus', () => {
    let s = base();
    for (let i = 0; i < 10; i++) { s = act(s, { type: 'ad', place: 'revenus' }); s = advance(s, s.t + 270); }
    expect(adsLeft(s)).toBe(0);
    expect(adReady(s, 'revenus')).toBe(false);
    expect(adsLeft(advance(s, s.t + 8640))).toBe(10);
  });
});
