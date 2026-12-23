import { describe, expect, it } from 'vitest';
import { BALANCES, type Mode } from '../src/config/balance';
import {
  ACHIEVEMENTS, levelOf, SETS, ranking, worth, activeBug, advance, applyAction, clock, countOf, dailyIncome, dayOf, eventContent, HUMAN, newGame, tick,
  unlocked, vaultCapacity, vaultRoom, type Action, type GameState,
} from '../src/engine';
import { EVENTS } from '../src/engine/eventsContent';
import { stakeFor } from '../src/engine/events';
import { tickMut } from '../src/engine/tick';

const DAY = 8640; const HOUR = 360;
const W = BALANCES.semaine;
const game = (mode: Mode = 'semaine', seed = 'long', hour = 9) => newGame({ seed, mode, start: { weekday: 2, hour, minute: 30 } });
const me = (s: GameState) => s.players[HUMAN];
const act = (s: GameState, a: Action) => {
  const r = applyAction(s, HUMAN, a);
  if (!r.outcome.ok) throw new Error(r.outcome.message);
  return r.state;
};
const run = (s: GameState, n: number) => { for (let i = 0; i < n; i++) tickMut(s); return s; };

describe('vraie semaine', () => {
  it.each([[0, 0], [9, 30], [19, 59], [23, 50]])('départ à %i h %i : fin le septième jour à 20 h', (hour, minute) => {
    const s = newGame({ seed: 'fin', mode: 'semaine', start: { weekday: 2, hour, minute } });
    const c = clock(s, s.total!);
    expect([c.day, c.hour, c.minute]).toEqual([6, 20, 0]);
    expect(c.dayName).toBe('Mardi');
    expect(clock(s, 0)).toMatchObject({ day: 0, dayName: 'Mercredi', hour, minute });
  });
  it('rattraper une absence donne le même résultat que rester devant', () => {
    let a = act(game(), { type: 'buyBusiness', business: 'atm' });
    const b = advance(a, 3000);
    for (let i = 0; i < 3000; i++) a = tick(a);
    expect(b).toEqual(a);
  });
  it('advance ne modifie pas l’état reçu et s’arrête à la fin', () => {
    const s = game();
    const before = JSON.stringify(s);
    const end = advance(s, 10 * DAY);
    expect(JSON.stringify(s)).toBe(before);
    expect(end.finished).toBe(true);
    expect(end.t).toBe(s.total);
  });
  it('la sauvegarde reste légère', () => {
    expect(JSON.stringify(advance(game(), 6 * DAY)).length).toBeLessThan(600_000);
  });
  it('les bugs tombent en journée et durent 2 à 3 h', () => {
    const s = game();
    const seen = new Map<number, [number, number]>();
    while (!s.finished) { tickMut(s); for (const b of s.bugs) seen.set(b.id, [b.startsAt, b.endsAt]); }
    expect(seen.size).toBeGreaterThanOrEqual(5);
    for (const [from, to] of seen.values()) {
      expect(clock(s, from).hour).toBeGreaterThanOrEqual(8);
      expect(to - from).toBeGreaterThanOrEqual(2 * HOUR);
      expect(to - from).toBeLessThanOrEqual(3 * HOUR);
    }
  });
});

describe('chantiers', () => {
  it('un business ne rapporte et n’ouvre son coffre qu’une fois construit', () => {
    const s = act(game(), { type: 'buyBusiness', business: 'atm' });
    expect(vaultCapacity(s, me(s))).toBe(0);
    expect(countOf(me(s), 'atm')).toBe(1);
    run(s, W.businesses[0].build - 1);
    expect(dailyIncome(s, me(s))).toBe(0);
    run(s, 1);
    expect(vaultCapacity(s, me(s))).toBe(500);
    expect(dailyIncome(s, me(s))).toBeGreaterThan(0);
    expect(me(s).works).toHaveLength(0);
  });
  it('deux chantiers à la fois, un troisième à 6 business', () => {
    let s = game();
    me(s).cash = 1e6;
    for (let i = 0; i < 2; i++) s = act(s, { type: 'buyBusiness', business: 'atm' });
    expect(applyAction(s, 0, { type: 'buyBusiness', business: 'atm' }).outcome.ok).toBe(false);
    me(s).sites = Array.from({ length: 6 }, () => ({ id: 'atm' as const, level: 0 }));
    expect(applyAction(s, 0, { type: 'buyBusiness', business: 'atm' }).outcome.ok).toBe(true);
  });
  it('une amélioration augmente revenu et coffre, trois fois au plus, sans arrêter le business', () => {
    let s = game();
    me(s).cash = 1e6;
    me(s).sites = [{ id: 'kebab', level: 0 }];
    const base = dailyIncome(s, me(s));
    for (let level = 1; level <= 3; level++) {
      s = act(s, { type: 'upgrade', site: 0 });
      expect(dailyIncome(s, me(s))).toBeGreaterThan(0);
      expect(applyAction(s, 0, { type: 'upgrade', site: 0 }).outcome.ok).toBe(false);
      s = advance(s, me(s).works[0].endsAt);
      expect(me(s).sites[0].level).toBe(level);
    }
    me(s).reputation = 50; me(s).boosts = [];
    expect(dailyIncome(s, me(s))).toBeCloseTo(base * 2.5);
    expect(applyAction(s, 0, { type: 'upgrade', site: 0 }).outcome.ok).toBe(false);
  });
});

describe('événements à choix', () => {
  it('une vingtaine, bien formés : probabilités à 1, une sortie toujours abordable', () => {
    expect(EVENTS.length).toBeGreaterThanOrEqual(20);
    expect(new Set(EVENTS.map((e) => e.id)).size).toBe(EVENTS.length);
    for (const e of EVENTS) {
      expect(e.choices.length, e.id).toBeGreaterThanOrEqual(2);
      for (const c of e.choices) expect(c.outcomes.reduce((n, o) => n + (o.p ?? 1), 0), e.id).toBeCloseTo(1);
      expect(e.choices.some((c) => c.outcomes.length > 1 || (c.outcomes[0].cash ?? 0) >= 0 || (c.outcomes[0].cash ?? 0) >= -0.2), e.id).toBe(true);
    }
  });
  it('ils arrivent, attendent la réponse et ne s’empilent pas au-delà de 3', () => {
    const s = advance(game(), 3 * DAY);
    expect(s.events).toHaveLength(3);
    expect(new Set(s.events.map((e) => e.key)).size).toBe(3);
  });
  it('chaque choix de chaque événement se résout sans casser l’état', () => {
    for (const e of EVENTS) e.choices.forEach((_, i) => {
      for (let k = 0; k < 6; k++) {
        const s = game('semaine', `ev${k}`);
        me(s).sites = [{ id: 'kebab', level: 0 }];
        me(s).works = [{ id: 'atm', site: null, startsAt: 0, endsAt: 99 }];
        s.events = [{ key: 1, id: e.id, stake: 100, at: 0 }];
        const r = act(s, { type: 'choose', event: 1, choice: i });
        expect(r.events).toHaveLength(0);
        expect(me(r).cash).toBeGreaterThanOrEqual(0);
        expect(me(r).suspicion).toBeGreaterThanOrEqual(0);
        expect(applyAction(r, 0, { type: 'choose', event: 1, choice: i }).outcome.ok).toBe(false);
      }
    });
  });
  it('la prime termine le chantier, un effet temporaire s’arrête', () => {
    let s = act(game(), { type: 'buyBusiness', business: 'atm' });
    s.events = [{ key: 1, id: 'chantier', stake: 100, at: 0 }, { key: 2, id: 'greve', stake: 100, at: 0 }];
    s = act(s, { type: 'choose', event: 1, choice: 0 });
    expect(me(s).sites).toHaveLength(1);
    s = act(s, { type: 'choose', event: 2, choice: 0 });
    expect(me(s).boosts).toHaveLength(1);
    expect(me(run(s, 12 * HOUR + 1)).boosts).toHaveLength(0);
  });
  it('aucun événement ni mission en partie rapide', () => {
    const s = advance(newGame({ seed: 'r' }), 500);
    expect(s.events).toHaveLength(0);
    expect(s.missions).toHaveLength(0);
    expect(eventContent('fisc')).toBeTruthy();
  });
});

describe('missions', () => {
  it('trois à la fois, remplacées dès qu’elles sont payées, une seule fois', () => {
    let s = tick(game());
    expect(s.missions).toHaveLength(3);
    s.missions[0] = { id: 'trades', target: 2, base: me(s).stats.trades, reward: { kind: 'cash', amount: 70 }, done: false, claimed: false };
    expect(applyAction(s, 0, { type: 'claim', mission: 0 }).outcome.ok).toBe(false);
    s = act(s, { type: 'buyCrypto', crypto: 'dodo', euros: 10 });
    s = act(s, { type: 'sellCrypto', crypto: 'dodo', fraction: 1 });
    s = tick(s);
    expect(s.missions[0].done).toBe(true);
    const cash = me(s).cash;
    s = act(s, { type: 'claim', mission: 0 });
    expect(me(s).cash).toBeCloseTo(cash + 70);
    expect(s.missions).toHaveLength(3);
    expect(s.missions[0].id).not.toBe('trades');
    expect(applyAction(s, 0, { type: 'claim', mission: 0 }).outcome.ok).toBe(false);
    expect(s.today.missions).toBe(1);
    s = advance(s, DAY);
    expect(dayOf(s, s.t)).toBe(1);
    expect(s.today.missions).toBe(0);
    expect(s.missions).toHaveLength(3);
  });
  it('« journée sage » est jugée à minuit et une récompense oubliée est versée', () => {
    for (const shady of [false, true]) {
      const s = tick(game());
      s.missions = [{ id: 'sage', target: 1, base: 0, reward: { kind: 'cash', amount: 50 }, done: false, claimed: false }];
      me(s).shadyToday = shady;
      expect(me(advance(s, DAY)).stats.missions).toBeGreaterThanOrEqual(shady ? 0 : 1);
    }
  });
  it('la mise suit la fortune sans exploser', () => {
    const s = game();
    me(s).cash = 1e7;
    expect(stakeFor(s, me(s))).toBe(50);
  });
});

describe('mode infini', () => {
  it('contrôle tous les 3 jours à 20 h : 25 % du non protégé, palier si l’objectif est au coffre', () => {
    for (const vault of [0, 2000]) {
      const s = game('infini');
      expect(clock(s, s.control!.nextAt)).toMatchObject({ day: 3, hour: 20, minute: 0 });
      me(s).vault = vault;
      const at = s.control!.nextAt;
      run(s, at - 1);
      s.missions = [];
      const cash = me(s).cash;
      run(s, 1);
      expect(me(s).cash).toBeCloseTo(cash * 0.75);
      expect(me(s).vault).toBe(vault);
      expect(s.control!.stage).toBe(vault ? 2 : 1);
      expect(s.control!.nextAt).toBe(at + 3 * DAY);
    }
  });
  it('on peut retirer du coffre avec 10 % de frais, seulement ici', () => {
    const s = game('infini');
    me(s).vault = 500;
    const r = act(s, { type: 'withdraw', euros: 200 });
    expect(me(r).vault).toBe(300);
    expect(me(r).cash).toBeCloseTo(1180);
    const w = game();
    me(w).vault = 500;
    expect(applyAction(w, 0, { type: 'withdraw', euros: 200 }).outcome.ok).toBe(false);
  });
  it('ne finit que si le joueur l’arrête', () => {
    const s = advance(game('infini'), 15 * DAY);
    expect(s.finished).toBe(false);
    expect(act(s, { type: 'retire' }).finished).toBe(true);
    expect(applyAction(game(), 0, { type: 'retire' }).outcome.ok).toBe(false);
  });
});

describe('succès', () => {
  it('une trentaine, uniques, aucun au départ', () => {
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(30);
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length);
    expect(unlocked(newGame({ seed: 'x' }))).toEqual([]);
    const s = game();
    me(s).sites = [{ id: 'casino', level: 3 }];
    expect(unlocked(s)).toEqual(expect.arrayContaining(['premier-business', 'casino', 'niveau-max']));
  });
});

describe('invariants des longs modes', () => {
  it.each(['semaine', 'infini'] as const)('%s : rien de négatif, coffre dans sa limite', (mode) => {
    for (let g = 0; g < 3; g++) {
      const s = game(mode, `inv${g}`);
      const end = s.total ?? 8 * DAY;
      while (s.t < end) {
        tickMut(s);
        if (s.t % 50) continue;
        for (const p of s.players) {
          if (p.cash < -1e-6 || p.vault > vaultCapacity(s, p) + 1e-6 || p.suspicion > 100 || !Number.isFinite(p.cash) || p.works.length > 4 || vaultRoom(s, p) < 0) throw new Error(`${p.name} à ${s.t}`);
        }
        if (activeBug(s) && s.bugs.length > 8) throw new Error('trop de bugs gardés');
      }
      expect(s.players.some((p) => p.vault > 0)).toBe(true);
    }
  });
});

describe('dépôt automatique et patrimoine', () => {
  it('les revenus vont au coffre, le solde ne bouge pas', () => {
    let s = game();
    me(s).sites = [{ id: 'atm', level: 0 }];
    s = act(s, { type: 'autoDeposit', on: true });
    const cash = me(s).cash;
    s = advance(s, HOUR);
    expect(me(s).cash).toBeCloseTo(cash);
    expect(me(s).vault).toBeCloseTo(me(s).stats.income);
    expect(me(advance(s, 5 * DAY)).vault).toBeLessThanOrEqual(500);
  });
  it('sans date de fin, investir ne fait pas reculer au classement comme une dépense pure', () => {
    const s = game('infini');
    me(s).cash = 0;
    me(s).sites = [{ id: 'casino', level: 3 }];
    expect(worth(s, me(s))).toBeGreaterThan(14_000);
    expect(ranking(s)[0].id).toBe(HUMAN);
  });
});

describe('vie de quartier', () => {
  const job = (score: number): Action => ({ type: 'job', job: 'chasse', score });
  it('un boulot paie selon le score, sans limite mais moins après dix par jour', () => {
    let s = tick(game());
    const first = me(act(s, job(60))).cash - me(s).cash;
    expect(first).toBeGreaterThan(12);
    expect(me(act(s, job(100))).cash - me(s).cash).toBeGreaterThan(first);
    for (let i = 0; i < 10; i++) s = tick(act(s, job(60)));
    const a = me(s).cash;
    const later = act(s, job(60));
    expect(me(later).cash - a).toBeLessThan(first * 0.5);
    expect(me(later).stats.jobs).toBe(11);
  });
  it('scores truqués : bornés, et deux boulots en dix secondes mal payés', () => {
    const s = tick(game());
    expect(me(act(s, job(1e9))).cash).toBeCloseTo(me(act(s, job(100))).cash);
    expect(me(act(s, job(NaN))).cash).toBeCloseTo(me(s).cash);
    const one = act(s, job(50)); const two = act(one, job(50));
    expect(me(two).cash - me(one).cash).toBeCloseTo((me(one).cash - me(s).cash) / 4, 0);
    expect(me(act(s, { type: 'street', tips: 1e6, vips: 1e6 })).stats.tips).toBe(60);
    expect(applyAction(s, 0, { type: 'job', job: 'code', score: 100 }).outcome.ok).toBe(false);
  });
  it('un bon boulot avance les chantiers et peut les finir', () => {
    let s = tick(game());
    me(s).works = [{ id: 'gym', site: null, startsAt: s.t, endsAt: s.t + 300 }];
    const end = me(s).works[0].endsAt;
    s = act(s, job(80));
    expect(me(s).works[0].endsAt).toBeLessThan(end);
    me(s).works[0] = { id: 'gym', site: null, startsAt: s.t - 298, endsAt: s.t + 2 };
    s.lastJobAt = -1;
    s = act(s, job(80));
    expect(me(s).works).toHaveLength(0);
    expect(me(s).sites).toHaveLength(1);
  });
  it('les niveaux proposent trois atouts, un choix par niveau, avec effet', () => {
    let s = game();
    me(s).xp = 120;
    s = tick(s);
    expect(levelOf(s, me(s))).toBe(3);
    expect(s.offer).toHaveLength(3);
    expect(applyAction(s, 0, { type: 'perk', id: 'inconnu' }).outcome.ok).toBe(false);
    s = act(s, { type: 'perk', id: s.offer[0] });
    expect(s.offer).toHaveLength(3);
    s = act(s, { type: 'perk', id: s.offer[0] });
    expect(s.offer).toHaveLength(0);
    me(s).sites = [{ id: 'kebab', level: 0 }];
    me(s).perks = {};
    const base = dailyIncome(s, me(s));
    me(s).perks = { vitrine: 2 };
    expect(dailyIncome(s, me(s))).toBeCloseTo(base * 1.08);
  });
  it('une collection complète augmente les revenus de 3 %', () => {
    const s = game();
    me(s).sites = [{ id: 'kebab', level: 0 }];
    const base = dailyIncome(s, me(s));
    me(s).items = Object.fromEntries(SETS[0].items.map(([id]) => [id, 1]));
    expect(dailyIncome(s, me(s))).toBeCloseTo(base * 1.03);
  });
  it('un duel arrive, attend la réponse, et l’argent change de poche sans se créer', () => {
    const s = advance(game(), 2 * HOUR);
    const d = s.duel!;
    expect(d).toBeTruthy();
    const total = (x: GameState) => me(x).cash + x.players[d.bot].cash;
    for (const score of [100, 0]) {
      const r = act(s, { type: 'duel', score });
      expect(total(r)).toBeCloseTo(total(s));
      expect(me(r).cash > me(s).cash).toBe(score === 100);
      expect(r.duel).toBeNull();
    }
  });
  it('gros coup : l’adresse fait la différence', () => {
    const wins = (skill: number) => {
      let n = 0;
      for (let i = 0; i < 60; i++) {
        const s = game('semaine', `coup${i}`);
        s.players[2].vault = 1000;
        n += me(act(s, { type: 'rob', target: 2, skill })).stats.robs;
      }
      return n;
    };
    expect(wins(100)).toBeGreaterThan(wins(0) + 20);
  });
  it('flash info : annonce vraie environ deux fois sur trois', () => {
    let right = 0; let all = 0;
    for (let g = 0; g < 6; g++) {
      const s = game('semaine', `flash${g}`);
      let last = 0;
      for (let i = 0; i < 2 * DAY; i++) {
        tickMut(s);
        if (s.flash && s.flash.until !== last) { last = s.flash.until; all++; if (s.flash.push > 0 === s.flash.up) right++; }
      }
    }
    expect(all).toBeGreaterThan(200);
    expect(right / all).toBeGreaterThan(0.58);
    expect(right / all).toBeLessThan(0.78);
  });
  it('rien de tout cela en partie rapide', () => {
    const s = newGame({ seed: 'r' });
    expect(applyAction(s, 0, job(50)).outcome.ok).toBe(false);
    expect(advance(s, 300)).toMatchObject({ duel: null, flash: null, offer: [] });
  });
});
