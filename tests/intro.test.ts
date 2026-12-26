import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { activeBug, advance, applyAction, HUMAN, newGame, nextGoal, tick, type Action, type GameState } from '../src/engine';

const me = (s: GameState) => s.players[HUMAN];
const act = (s: GameState, a: Action) => { const r = applyAction(s, 0, a); if (!r.outcome.ok) throw new Error(r.outcome.message); return r.state; };
const did = (s: GameState, what: Extract<Action, { type: 'intro' }>['did']) => act(s, { type: 'intro', did: what });
const refused = (s: GameState, a: Action) => !applyAction(s, 0, a).outcome.ok;
const start = (seed = 'debut') => newGame({ seed, mode: 'infini', intro: true, start: { weekday: 2, hour: 23, minute: 50 } });
const toBug = (s = start()) => { s = did(s, 'virement'); for (let i = 0; i < 3; i++) s = did(s, 'passant'); return did(did(s, 'distributeur'), 'chantier'); };

describe('début guidé', () => {
  it('se déroule en entier, chaque étape par son action, avec toujours assez d’argent', () => {
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
      let s = start(seed);
      expect(s.open).toEqual([]);
      expect(nextGoal(s)).toBeNull();
      expect(s.intro).toEqual({ step: 'virement', count: 0 });
      expect(refused(s, { type: 'intro', did: 'passant' })).toBe(true);
      s = did(s, 'virement');
      for (let i = 0; i < 3; i++) { expect(s.intro!.step).toBe('passants'); s = did(s, 'passant'); }
      expect(me(s).cash).toBe(1030);
      s = did(s, 'distributeur');
      expect(me(s).cash).toBe(730);
      s = did(s, 'chantier');
      expect(me(s).sites.map((x) => x.id)).toEqual(['atm']);
      const bug = activeBug(s)!;
      expect(bug).toMatchObject({ kind: 'prix', trap: false, business: 'laundry' });
      s = act(s, { type: 'exploitBug' });
      expect(me(s).cash).toBe(330);
      expect(me(s).suspicion).toBeGreaterThan(0);
      expect(s.intro!.step).toBe('suspicion');
      expect(activeBug(s)).toBeNull();
      s = did(s, 'jauge');
      const before = me(s).suspicion;
      s = act(s, { type: 'lawyer' });
      expect(me(s).suspicion).toBeLessThan(before);
      expect(me(s).cash).toBeGreaterThanOrEqual(0);
      expect(s.intro!.step).toBe('rival');
      s = did(s, 'reponse');
      expect(s.intro).toBeNull();
      expect(s.open).toEqual(['marche']);
      expect(s.news).toEqual([{ kind: 'open', what: 'marche' }]);
      expect(nextGoal(s)).toMatchObject({ have: 1, need: 3 });
    }
  });
  it('fermer le jeu à n’importe quelle étape ne bloque rien, même deux jours', () => {
    let s = did(start(), 'virement');
    for (let i = 0; i < 3; i++) s = did(s, 'passant');
    s = did(s, 'distributeur');
    // Le chantier finit sans l'écran, et le bug attend le joueur.
    const back = advance(JSON.parse(JSON.stringify(s)), s.t + 2 * 8640);
    expect(back.intro!.step).toBe('bug');
    expect(activeBug(back)!.business).toBe('laundry');
    expect(back.tax.bill).toBeNull();
    expect(me(back).cash).toBeGreaterThanOrEqual(me(s).cash);
    expect(act(back, { type: 'exploitBug' }).intro!.step).toBe('suspicion');
    expect(advance(back, back.t + 300).events).toHaveLength(0);
  });
  it('le premier bug est pour le joueur seul', () => {
    const s = toBug();
    const later = advance(s, s.t + 40);
    expect(activeBug(later)!.exploitedBy).not.toContain(HUMAN);
    expect(later.players.filter((p) => p.bot && p.sites.some((x) => x.id === 'laundry') && p.stats.bugs > 0)).toHaveLength(0);
  });
  it('se passe à tout moment, et le marché ouvre quand même', () => {
    let s = start();
    for (let i = 0; i < 3; i++) {
      const r = did(s, 'passer');
      expect(r.intro).toBeNull();
      expect(r.open).toEqual(['marche']);
      s = i ? did(s, 'passant') : did(s, 'virement');
    }
    expect(refused(did(s, 'passer'), { type: 'intro', did: 'passer' })).toBe(true);
  });
  it('sociétés à trois boutiques, immobilier à 800 €, une fête à la fois', () => {
    let s = did(start(), 'passer');
    s = act(s, { type: 'news' });
    me(s).cash = 5000;
    expect(advance(s, s.t + 20).open).toEqual(['marche']);
    me(s).sites = (['atm', 'laundry', 'kebab'] as const).map((id) => ({ id, level: 0 }));
    s = tick(s);
    expect(s.open).toEqual(['marche', 'societes']);
    s = advance(s, s.t + 5);
    expect(s.open).toHaveLength(2);
    s = tick(act(s, { type: 'news' }));
    expect(s.open).toEqual(['marche', 'societes', 'biens']);
    expect(refused(s, { type: 'property', id: 'garage' })).toBe(false);
  });
  it('sans début guidé, tout est ouvert : simulations, Semaine et Rapide', () => {
    for (const mode of ['infini', 'semaine', 'rapide'] as const) { const s = newGame({ seed: 'x', mode }); expect(s.intro).toBeNull(); expect(s.open).toHaveLength(3); }
  });
});

describe('conversion d’une ancienne partie', () => {
  const store = new Map<string, string>();
  beforeEach(() => {
    store.clear();
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
  });
  const old = () => JSON.parse(readFileSync(new URL('./data/partie-v11.json', import.meta.url), 'utf8'));
  it('garde tout, rembourse les anciens biens et l’explique, sans début guidé', async () => {
    const { load, save } = await import('../src/ui/storage');
    const before = old();
    store.set('bug-bancaire/partie/infini', JSON.stringify({ game: before, startedAt: 5, savedAt: 6 }));
    const { game } = load('infini')!;
    const paid = Math.round(before.players[0].homes.reduce((n: number, h: { paid: number }) => n + h.paid, 0));
    expect(paid).toBeGreaterThan(0);
    expect(game.intro).toBeNull();
    expect(game.open).toHaveLength(3);
    expect(game.news).toEqual([{ kind: 'immo', count: 2, euros: paid }]);
    expect(me(game)).toMatchObject({ cash: before.players[0].cash, vault: before.players[0].vault, sites: before.players[0].sites, estate: {} });
    expect(me(game).companies.map((c) => [c.name, c.level])).toEqual(before.players[0].companies.map((c: { name: string; level: number }) => [c.name, c.level]));
    expect(game.coins).toHaveLength(before.coins.length);
    expect('homes' in me(game) || 'agency' in game).toBe(false);
    // Une longue absence et un contrôle ne mangent pas l'argent rendu ; il n'est versé qu'une fois.
    const later = advance(game, game.t + 9000);
    const got = act(later, { type: 'news' });
    expect(me(got).cash).toBeCloseTo(me(later).cash + paid);
    expect(refused(got, { type: 'news' })).toBe(true);
    save({ game: got, startedAt: 5, savedAt: 7 });
    expect(load('infini')!.game.news).toEqual([]);
  });
  it('sans ancien bien, aucun message', async () => {
    const { load } = await import('../src/ui/storage');
    const before = old();
    before.players[0].homes = [];
    store.set('bug-bancaire/partie/infini', JSON.stringify({ game: before, startedAt: 5, savedAt: 6 }));
    expect(load('infini')!.game.news).toEqual([]);
  });
});
