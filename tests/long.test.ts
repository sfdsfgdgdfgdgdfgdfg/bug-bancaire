import { describe, expect, it } from 'vitest';
import { BALANCES, type Mode, type SectorId } from '../src/config/balance';
import { firmDividend,
  ACHIEVEMENTS, atSecond, secondsSeries, demandOf, restockPrice, shopFactor, bankPrice, foundPrice, profit, levelOf, SETS, ranking, worth, activeBug, advance, applyAction, clock, countOf, dailyIncome, dayOf, eventContent, HUMAN, newGame, tick,
  unlocked, vaultCapacity, vaultComing, vaultRoom, type Action, type GameState,
} from '../src/engine';
import { HINTS } from '../src/engine/coinTalk';
import { aimScore, isOver, newAim, ROUNDS, stepAim, tapAim, type Aim } from '../src/ui/jeux/viseur';
import { hints, crowding, data, launchOdds, SECTORS, type Energie, type Immo, type Jeux, type Livraison, type Media, type Menage, type Pharma, type Spatial, type Transport, type Vetements } from '../src/engine';
import { EVENTS } from '../src/engine/eventsContent';
import { stakeFor } from '../src/engine/events';
import { tickMut } from '../src/engine/tick';
import { performMut } from '../src/engine/actions';
import { handValue, MINE_CHOICES, minesPays, PIGEONS, PLINKO, REELS, roulettePays, slotPays, type CasinoPlay } from '../src/engine';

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
  it('contrôle toutes les 24 h réelles : 25 % du non protégé, palier si l’objectif est au coffre', () => {
    for (const vault of [0, 2000]) {
      const s = game('infini');
      expect(clock(s, s.control!.nextAt)).toMatchObject({ day: 24, hour: 20, minute: 0 });
      me(s).vault = vault;
      const at = s.control!.nextAt;
      run(s, at - 1);
      s.missions = [];
      const cash = me(s).cash;
      run(s, 1);
      expect(me(s).cash).toBeCloseTo(cash * 0.75);
      expect(me(s).vault).toBe(vault);
      expect(s.control!.stage).toBe(vault ? 2 : 1);
      expect(s.control!.nextAt).toBe(at + DAY);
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
    // La paie seule : un objet en double revendu au passage fausserait le solde.
    const later = act(s, job(60));
    const { outcome } = applyAction(s, HUMAN, job(60));
    expect(outcome.ok && outcome.gain).toBeLessThan(first * 0.5);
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

describe('coin : le public', () => {
  const start = () => { const s = game('semaine', 'pub'); me(s).cash = 5000; return act(s, { type: 'launchCoin', name: 'Test', emoji: '🧪', slogan: '' }); };
  const placed = (s: GameState) => s.coins.find((c) => c.id === HUMAN)!;
  it('une pub amène des acheteurs tout de suite, puis dans l’heure', () => {
    const s = start();
    const before = placed(s).crowd.euros;
    const ad = act(s, { type: 'partner', tier: 0 });
    expect(placed(ad).crowd.euros).toBeGreaterThan(before);
    const quiet = placed(advance(s, HOUR)).crowd.euros;
    const later = advance(ad, HOUR);
    expect(placed(later).crowd.euros).toBeGreaterThan(quiet + 40);
    expect(placed(later).orders.length).toBeGreaterThan(3);
    expect(placed(later).history.at(-1)!).toBeGreaterThan(placed(s).history.at(-1)!);
  });
  it('le public repart quand la hype retombe ou que le créateur vend tout', () => {
    const hot = advance(act(start(), { type: 'partner', tier: 0 }), HOUR);
    const cold = structuredClone(hot);
    placed(cold).hype = 0;
    expect(placed(run(cold, HOUR)).crowd.euros).toBeLessThan(placed(hot).crowd.euros * 0.3);
    const gone = act(hot, { type: 'sellCoin', coin: HUMAN, fraction: 1 });
    expect(placed(advance(gone, gone.t + 60)).crowd.euros).toBeLessThan(5);
  });
  it('jamais plus d’euros retirés que versés, public compris', () => {
    let s = start();
    for (let i = 0; i < 8; i++) {
      if (i % 2 === 0) s = applyAction(s, 0, { type: 'partner', tier: 0 }).state;
      s = applyAction(s, 0, { type: 'sellCoin', coin: HUMAN, fraction: 0.4 }).state;
      s = advance(s, s.t + 3 * HOUR);
      expect(placed(s).euros).toBeGreaterThanOrEqual(1000 - 1e-6);
      expect((placed(s).euros * placed(s).tokens) / 1e9).toBeCloseTo(1, 5);
    }
  });
});

describe('casino', () => {
  const play = (s: GameState, p: CasinoPlay) => performMut(s, HUMAN, { type: 'casino', play: p });
  it('on peut miser tout son solde, mais pas plus, ni moins d’un euro', () => {
    const s = game(); me(s).cash = 1000.4;
    for (const bet of [0, -5, 0.5, NaN, 1001, 1e12]) expect(play(s, { game: 'slots', bet }).ok, String(bet)).toBe(false);
    const all = structuredClone(s);
    expect(play(all, { game: 'slots', bet: 1000 }).ok).toBe(true);
    expect(me(all).cash).toBeGreaterThanOrEqual(0);
    expect(play(s, { game: 'slots', bet: 100 }).ok).toBe(true);
    expect(play(s, { game: 'roulette', bet: 5, on: 37 }).ok).toBe(false);
    expect(play(s, { game: 'hit' }).ok).toBe(false);
  });
  it('la machine et la roulette rendent ce qui est annoncé', () => {
    const w = REELS.map((r) => r.weight); const total = w.reduce((a, b) => a + b, 0);
    let back = 0;
    for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) for (let c = 0; c < 6; c++) back += ((w[a] * w[b] * w[c]) / total ** 3) * slotPays([a, b, c]);
    expect(back).toBeCloseTo(0.927, 2);
    for (const on of ['rouge', 'noir', 'pair', 'impair', 'd1', 'd2', 'd3', 0, 17] as const) {
      expect(Array.from({ length: 37 }, (_, n) => roulettePays(on, n)).reduce((a, b) => a + b, 0) / 37).toBeCloseTo(36 / 37, 5);
    }
  });
  it('blackjack : as, règlement, et une main reste en cours après sauvegarde', () => {
    expect(handValue([1, 13])).toBe(21);
    expect(handValue([1, 1, 9])).toBe(21);
    expect(handValue([10, 5, 9])).toBe(24);
    const s = game('semaine', 'bj');
    let ends = 0;
    for (let i = 0; i < 200; i++) {
      me(s).cash = 1000;
      play(s, { game: 'deal', bet: 100 });
      const h = s.casino.hand!;
      if (!h.result) { expect(play(s, { game: 'deal', bet: 100 }).ok).toBe(false); expect(play(JSON.parse(JSON.stringify(s)), { game: 'stand' }).ok).toBe(true); play(s, { game: 'stand' }); }
      const delta = { gagne: 100, blackjack: 150, perdu: -100, saute: -100, egalite: 0 }[h.result!];
      expect(me(s).cash).toBeCloseTo(1000 + delta);
      ends++;
    }
    expect(ends).toBe(200);
  });
  it('fusée, mines, plinko et course : le retour moyen est celui annoncé, sans jamais enrichir à coup sûr', () => {
    const comb = (n: number, k: number) => { let r = 1; for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1); return r; };
    for (const [name, row] of Object.entries(PLINKO)) { const back = row.reduce((n, x, k) => n + (x * comb(10, k)) / 1024, 0); expect(back, name).toBeGreaterThan(0.95); expect(back, name).toBeLessThan(0.985); }
    expect(PIGEONS.reduce((n, x) => n + x.odds, 0)).toBeCloseTo(1);
    for (const x of PIGEONS) { expect(x.odds * x.pays).toBeGreaterThan(0.92); expect(x.odds * x.pays).toBeLessThan(0.97); }
    for (const bombs of MINE_CHOICES) for (let k = 1; k <= 25 - bombs; k++) expect(minesPays(bombs, k) * (comb(25 - bombs, k) / comb(25, k))).toBeCloseTo(0.97, 6);
    const s = game(); me(s).cash = 1e9;
    for (const at of [1.1, 2, 5]) { let back = 0; const n = 20000; for (let i = 0; i < n; i++) { play(s, { game: 'rocket', bet: 1 }); const r = play(s, { game: 'cashout', at }); back += (r.ok ? r.gain! : 0) + 1; } expect(back / n).toBeGreaterThan(0.9); expect(back / n).toBeLessThan(1.02); }
  });
  it('fusée et mines : une partie à la fois, argent juste, et reprise après sauvegarde', () => {
    let s = game(); me(s).cash = 1000;
    play(s, { game: 'rocket', bet: 1000 });
    expect(me(s).cash).toBe(0);
    expect(play(s, { game: 'rocket', bet: 1 }).ok).toBe(false);
    s = JSON.parse(JSON.stringify(s)); s.casino.rocket!.crash = 3;
    const late = structuredClone(s); play(late, { game: 'cashout', at: 3.01 }); expect(me(late).cash).toBe(0);
    for (const at of [NaN, 0.5, -1, 1e9]) { const x = structuredClone(s); play(x, { game: 'cashout', at }); expect(me(x).cash).toBe(0); }
    play(s, { game: 'cashout', at: 2.5 });
    expect(me(s).cash).toBe(2500);
    expect(play(s, { game: 'cashout', at: 2 }).ok).toBe(false);
    play(s, { game: 'mines', bet: 500, bombs: 3 });
    expect(play(s, { game: 'take' }).ok).toBe(false);
    expect(play(s, { game: 'mines', bet: 1, bombs: 3 }).ok).toBe(false);
    s.casino.mines!.bombs = [0, 1, 2];
    const boom = structuredClone(s); play(boom, { game: 'dig', cell: 1 }); expect(boom.casino.mines!.done).toBe('saute'); expect(me(boom).cash).toBe(2000);
    play(s, { game: 'dig', cell: 5 });
    for (const cell of [5, -1, 25, 1.5, NaN]) expect(play(s, { game: 'dig', cell }).ok).toBe(false);
    play(s, { game: 'dig', cell: 6 }); play(s, { game: 'take' });
    expect(me(s).cash).toBeCloseTo(2000 + 500 * minesPays(3, 2));
    for (const bombs of [0, 1, 25, NaN]) expect(play(s, { game: 'mines', bet: 1, bombs }).ok).toBe(false);
    for (const on of [-1, 5, 1.5]) expect(play(s, { game: 'race', bet: 1, on }).ok).toBe(false);
  });
  it('fermé en partie rapide', () => expect(play(newGame({ seed: 'r' }), { game: 'slots', bet: 5 }).ok).toBe(false));
});

describe('difficultés', () => {
  it('sous 40, pas de paie ; 70 ouvre la suivante ; plus dur paie plus', () => {
    const s = tick(game());
    const go = (tier: number, score: number, from = s) => applyAction(from, 0, { type: 'job', job: 'chasse', score, tier });
    expect(me(go(1, 39).state).cash).toBeCloseTo(me(s).cash);
    expect(go(2, 90).outcome.ok).toBe(false);
    expect(me(go(1, 69).state).tiers.chasse).toBeUndefined();
    const open = go(1, 70).state;
    expect(me(open).tiers.chasse).toBe(2);
    const later = tick(open);
    expect(me(go(2, 60, later).state).cash - me(later).cash).toBeGreaterThan((me(go(1, 60, later).state).cash - me(later).cash) * 1.8);
    for (const tier of [NaN, -1, 9]) expect(go(tier, 90).outcome.ok).toBe(false);
  });
});

describe('entreprises', () => {
  const rich = (mode: Mode = 'infini') => { const s = game(mode, 'boite'); me(s).cash = 1e7; return s; };
  const found = (s: GameState, sector: 'menage' | 'jeux' = 'menage') => act(s, { type: 'found', sector, name: 'Test SARL' });
  it('la création se paie, et la suivante coûte plus cher', () => {
    const poor = game('infini');
    expect(applyAction(poor, 0, { type: 'found', sector: 'menage', name: 'X' }).outcome.ok).toBe(false);
    const s = found(rich());
    expect(me(s).cash).toBe(1e7 - 4000);
    expect(foundPrice(s, me(s), 'menage')).toBe(5600);
    expect(applyAction(s, 0, { type: 'found', sector: 'menage', name: '  ' }).outcome.ok).toBe(false);
  });
  it('douze sociétés au plus, et aucune en partie rapide', () => {
    let s = rich();
    me(s).cash = 1e12;
    for (let i = 0; i < 12; i++) s = found(s);
    expect(applyAction(s, 0, { type: 'found', sector: 'menage', name: 'X' }).outcome.ok).toBe(false);
    const r = newGame({ seed: 'r' });
    r.players[0].cash = 1e6;
    expect(applyAction(r, 0, { type: 'found', sector: 'menage', name: 'X' }).outcome.ok).toBe(false);
  });
  it('un développement finit pendant une absence, et la société rapporte sans surveillance', () => {
    let s = act(found(rich()), { type: 'grow', company: 1 });
    s = advance(s, 2 * DAY);
    expect(me(s).companies[0].level).toBe(2);
    // Les contrôles de la banque ponctionnent le solde : on regarde ce qui a été gagné.
    expect(me(s).stats.income).toBeGreaterThan(0);
    expect(profit(s, me(s).companies[0])).toBeGreaterThan(0);
  });
  it('bourse à partir du niveau 10, une seule fois, contre une part des bénéfices', () => {
    const s = found(rich());
    expect(applyAction(s, 0, { type: 'list', company: 1 }).outcome.ok).toBe(false);
    me(s).companies[0].level = 10;
    const r = act(s, { type: 'list', company: 1 });
    expect(me(r).cash).toBeGreaterThan(me(s).cash);
    const gain = (x: GameState) => me(tick(x)).cash - me(x).cash;
    expect(gain(r)).toBeCloseTo(gain(s) * 0.65 + firmDividend(r, me(r).companies[0]) / BALANCES.infini.time.dayTicks);
    expect(applyAction(r, 0, { type: 'list', company: 1 }).outcome.ok).toBe(false);
  });
  it('le dépôt automatique prend aussi l’argent des sociétés', () => {
    const s = found(rich());
    me(s).sites = [{ id: 'club', level: 0 }];
    me(s).autoDeposit = true;
    const cash = me(s).cash;
    const r = tick(s);
    expect(me(r).cash).toBeCloseTo(cash);
    expect(me(r).vault).toBeGreaterThan(0);
  });
  it('revendre rend moins que ce qui a été investi', () => {
    const s = found(rich());
    expect(me(act(s, { type: 'sellCompany', company: 1 })).cash).toBe(1e7 - 2000);
  });
});

describe('rachat de la banque', () => {
  it('exige des sociétés, 1 % à la fois, prix croissant, et finit la partie à 100 %', () => {
    let s = game('infini', 'banque');
    me(s).cash = 1e15;
    expect(applyAction(s, 0, { type: 'buyBank' }).outcome.ok).toBe(false);
    for (let i = 0; i < 10; i++) s = act(s, { type: 'found', sector: 'menage', name: `S${i}` });
    for (const c of me(s).companies) c.level = 60;
    const first = bankPrice(s);
    s = act(s, { type: 'buyBank' });
    expect(s.bank.percent).toBe(1);
    expect(bankPrice(s)).toBeGreaterThan(first);
    expect(applyAction(s, 0, { type: 'buyBank' }).outcome.ok).toBe(false);
    s.bank.percent = 99;
    s.t += DAY;
    s = act(s, { type: 'buyBank' });
    expect(s.finished).toBe(true);
    expect(unlocked(s)).toContain('banque-100');
  });
  it('impossible à finir en moins de 80 jours, même avec un argent sans limite', () => {
    const { cooldown } = BALANCES.infini.bank;
    expect((99 * cooldown) / DAY).toBeGreaterThan(80);
  });
  it('pas de rachat en mode Semaine', () => { const s = game(); me(s).cash = 1e9; expect(applyAction(s, 0, { type: 'buyBank' }).outcome.ok).toBe(false); });
});

describe('salon du coin', () => {
  const start = (mode: Mode = 'semaine') => { const s = game(mode, 'salon'); me(s).cash = 3000; return act(s, { type: 'launchCoin', name: 'Test', emoji: '🧪', slogan: '' }); };
  const own = (s: GameState) => s.coins.find((c) => c.id === HUMAN)!;
  it('le public achète dans tous les modes, y compris en partie rapide', () => {
    for (const mode of ['rapide', 'semaine', 'infini'] as const) {
      const s = start(mode);
      const later = advance(s, s.t + 30);
      expect(own(later).crowd.euros, mode).toBeGreaterThan(25);
      expect(own(later).orders.length, mode).toBeGreaterThan(5);
    }
  });
  it('des ordres continuent d’arriver un jour après, même sans hype', () => {
    const s = advance(start(), 1.5 * DAY);
    const last = own(s).orders.at(-1)!.id;
    expect(own(advance(s, s.t + 60)).orders.at(-1)!.id).toBeGreaterThan(last + 10);
    expect(own(s).crowd.euros).toBeGreaterThan(10);
  });
  it('un post au bon thème fait monter, à côté il fait perdre, et l’envie change ensuite', () => {
    const s = start();
    own(s).hype = 30;
    const wish = own(s).wish;
    const good = act(s, { type: 'post', theme: wish });
    const bad = act(s, { type: 'post', theme: (wish + 1) % 3 });
    expect(own(good).hype).toBeGreaterThan(35);
    expect(own(bad).hype).toBeLessThan(30);
    expect(own(bad).audience).toBeLessThan(own(s).audience);
    expect(own(tick(good)).wish).not.toBe(wish);
    expect(applyAction(s, 0, { type: 'post', theme: 7 }).outcome.ok).toBe(false);
  });
  it('deux commentaires sur trois trahissent la bonne envie', () => {
    let s = start();
    for (let i = 0; i < 60; i++) {
      const list = hints(s, own(s)).map((x) => x.text);
      expect(new Set(list).size).toBe(3);
      expect(list.filter((x) => HINTS[own(s).wish].includes(x))).toHaveLength(2);
      s = advance(s, s.t + 40);
    }
  });
  it('trop en faire lasse : chaque action rapporte moins, puis le public se repose', () => {
    const s = start();
    own(s).hype = 20;
    const tired = structuredClone(s);
    own(tired).fatigue = 100;
    const gain = (x: GameState) => own(act(x, { type: 'live', score: 90 })).hype - 20;
    expect(gain(tired)).toBeLessThan(gain(s) * 0.4);
    expect(own(act(s, { type: 'live', score: 90 })).fatigue).toBeGreaterThan(20);
    expect(own(advance(tired, tired.t + 200)).fatigue).toBe(0);
  });
  it('en direct, spammer échoue, viser réussit, ne rien faire aussi échoue', () => {
    let n = 7;
    const random = () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
    const play = (when: (x: Aim) => boolean) => {
      let x = newAim(0.3, random); let time = 0;
      while (!isOver(x)) { if (when(x)) x = tapAim(x); x = stepAim(x, 0.02, 0.3, random); time += 0.02; }
      return { score: aimScore(x), time, hits: x.hits.length };
    };
    expect(play(() => true).score).toBe(0);
    expect(play(() => false)).toMatchObject({ score: 0, hits: ROUNDS });
    expect(play((x) => Math.abs(x.pos - x.zone) < 2).score).toBe(100);
    expect(play((x) => Math.abs(x.pos - x.zone) < 2).time).toBeLessThan(40);
  });
  it('questions, direct et destruction de jetons', () => {
    let s = advance(start(), 60);
    expect(own(s).question).toBeTruthy();
    const r = act(s, { type: 'answer', choice: 0 });
    expect(own(r).question).toBeNull();
    expect(applyAction(s, 0, { type: 'answer', choice: 9 }).outcome.ok).toBe(false);
    expect(own(act(s, { type: 'live', score: 90 })).audience).toBeGreaterThan(own(s).audience + 100);
    expect(own(act(s, { type: 'live', score: 10 })).hype).toBeLessThan(own(s).hype);
    expect(own(act(s, { type: 'live', score: 10 })).audience).toBeLessThan(own(s).audience);
    s = act(s, { type: 'live', score: 90 });
    expect(applyAction(s, 0, { type: 'live', score: 90 }).outcome.ok).toBe(false);
    const b = act(s, { type: 'burn', euros: 100 });
    expect(own(b).euros / own(b).tokens).toBeGreaterThan(own(s).euros / own(s).tokens);
    expect((own(b).euros * own(b).tokens) / 1e9).toBeCloseTo(1, 5);
    expect(me(b).tokens[HUMAN].qty).toBe(me(s).tokens[HUMAN].qty);
  });
});

describe('supprimer son coin', () => {
  it('efface les jetons de tous, coûte de la réputation, et permet d’en relancer un plus cher et moins suivi', () => {
    let s = game('semaine', 'sup');
    me(s).cash = 3000;
    const launch: Action = { type: 'launchCoin', name: 'Un', emoji: '🧪', slogan: '' };
    s = advance(act(s, launch), 200);
    const first = s.coins[0].audience;
    const { cash, reputation } = me(s);
    expect(applyAction(s, 0, launch).outcome.ok).toBe(false);
    s = act(s, { type: 'closeCoin' });
    expect(s.coins.some((c) => c.id === HUMAN)).toBe(false);
    expect(s.players.some((p) => p.tokens[HUMAN])).toBe(false);
    expect(me(s).cash).toBe(cash);
    expect(me(s).reputation).toBeCloseTo(reputation - 12);
    expect(applyAction(s, 0, { type: 'closeCoin' }).outcome.ok).toBe(false);
    s = act(s, { ...launch, name: 'Deux' });
    expect(me(s).cash).toBeCloseTo(cash - 300);
    expect(s.coins.find((c) => c.id === HUMAN)!.audience).toBeLessThan(first * 0.6);
    advance(s, s.t + 500);
  });
  it('lancer, vendre et supprimer en boucle ne rapporte rien', () => {
    let s = game('semaine', 'boucle');
    me(s).cash = 20_000;
    for (let i = 0; i < 6; i++) {
      s = act(s, { type: 'launchCoin', name: `C${i}`, emoji: '🧪', slogan: '' });
      s = advance(s, s.t + 120);
      s = act(s, { type: 'sellCoin', coin: HUMAN, fraction: 0.5 });
      s = act(s, { type: 'closeCoin' });
    }
    expect(me(s).cash).toBeLessThan(20_000 + 400);
  });
});

describe('activité des bots', () => {
  it('des bots lancent des coins dans l’heure, et s’échangent des jetons', () => {
    let coins = 0; let orders = 0;
    for (let g = 0; g < 8; g++) {
      const s = advance(game('semaine', `vie${g}`), HOUR);
      coins += s.coins.length;
      orders += s.feed.filter((f) => /achète|revend/.test(f.text)).length;
      expect(s.coins.every((c) => s.players[c.id].bot)).toBe(true);
    }
    expect(coins / 8).toBeGreaterThanOrEqual(2);
    expect(orders / 8).toBeGreaterThan(2);
  });
  it('le marché ne se vide pas : après 5 jours il reste des coins actifs, sans trop s’accumuler', () => {
    for (let g = 0; g < 4; g++) {
      const s = advance(game('infini', `vie${g}`), 5 * DAY);
      expect(s.coins.filter((c) => !c.dumped).length).toBeGreaterThanOrEqual(2);
      expect(s.coins.length).toBeLessThanOrEqual(7);
    }
  });
  it('les bots achètent aussi le coin du joueur, et ça se voit dans le fil', () => {
    let seen = 0;
    for (let g = 0; g < 6; g++) {
      let s = game('semaine', `moi${g}`);
      s = act(s, { type: 'launchCoin', name: 'MonCoin', emoji: '🧪', slogan: '' });
      s = advance(s, 4 * HOUR);
      seen += s.feed.filter((f) => /achète .*MonCoin/.test(f.text)).length;
    }
    expect(seen).toBeGreaterThanOrEqual(6);
  });
});

describe('gestion des boutiques', () => {
  const shop = () => { const s = game('semaine', 'gestion'); me(s).cash = 1e5; me(s).sites = [{ id: 'kebab', level: 0 }]; return tick(s); };
  it('le stock baisse, un stock vide coûte, le refaire se paie', () => {
    const s = shop();
    me(s).shops.kebab!.broken = false;
    const full = shopFactor(s, me(s), 'kebab');
    me(s).shops.kebab!.stock = 0;
    expect(shopFactor(s, me(s), 'kebab')).toBeLessThan(full * 0.75);
    const price = restockPrice(s, me(s), 'kebab');
    const r = act(s, { type: 'restock', business: 'kebab' });
    expect(me(r).cash).toBeCloseTo(me(s).cash - price);
    expect(me(r).shops.kebab!.stock).toBe(100);
    expect(applyAction(r, 0, { type: 'restock' }).outcome.ok).toBe(false);
    expect(me(advance(r, r.t + 10 * HOUR)).shops.kebab!.stock).toBe(0);
  });
  it('le bon prix dépend de la demande, qui change', () => {
    const s = shop();
    const at = (price: 0 | 1 | 2) => shopFactor(act(s, { type: 'setPrice', business: 'kebab', price }), me(act(s, { type: 'setPrice', business: 'kebab', price })), 'kebab');
    const d = demandOf(s, 'kebab').level;
    expect(at(d)).toBeGreaterThanOrEqual(Math.max(at(0), at(1), at(2)));
    const seen = new Set<number>();
    for (let i = 0; i < 40; i++) { seen.add(demandOf(s, 'kebab').level); s.t += 600; }
    expect(seen.size).toBe(3);
  });
  it('une panne se répare en payant ou soi-même, si le mini-jeu est réussi', () => {
    const s = shop();
    me(s).shops.kebab!.broken = true;
    expect(me(act(s, { type: 'repair', business: 'kebab' })).cash).toBeLessThan(me(s).cash);
    const failed = act(s, { type: 'repair', business: 'kebab', score: 20 });
    expect(me(failed).shops.kebab!.broken).toBe(true);
    const done = act(s, { type: 'repair', business: 'kebab', score: 70 });
    expect(me(done).shops.kebab!.broken).toBe(false);
    expect(me(done).cash).toBe(me(s).cash);
  });
  it('en absence, jamais plus de deux pannes, et les revenus ne tombent pas à zéro', () => {
    const s = game('infini', 'absent');
    me(s).sites = (['atm', 'laundry', 'kebab', 'truck', 'gym'] as const).map((id) => ({ id, level: 0 }));
    const r = advance(s, 6 * DAY);
    expect(Object.values(me(r).shops).filter((x) => x!.broken).length).toBeLessThanOrEqual(2);
    expect(dailyIncome(r, me(r))).toBeGreaterThan(1000);
  });
  it('rien à gérer pour les bots ni en partie rapide', () => {
    const r = newGame({ seed: 'r' });
    r.players[0].sites = [{ id: 'kebab', level: 0 }];
    expect(shopFactor(r, r.players[0], 'kebab')).toBe(1);
    const s = shop();
    expect(shopFactor(s, s.players[2], 'kebab')).toBe(1);
  });
});

describe('un métier par secteur', () => {
  const firm = (sector: SectorId, level = 1) => {
    let s = game('infini', `metier-${sector}`);
    me(s).cash = 1e9;
    s = act(s, { type: 'found', sector, name: 'Boite' });
    me(s).companies[0].level = level;
    return s;
  };
  const c = (s: GameState) => me(s).companies[0];
  const d = <T,>(s: GameState) => data<T>(c(s));
  const go = (s: GameState, what: string, a = 0, b = 0) => act(s, { type: 'firm', company: 1, act: what, a, b });
  const fails = (s: GameState, what: string, a = 0, b = 0) => !applyAction(s, 0, { type: 'firm', company: 1, act: what, a, b }).outcome.ok;
  const all = Object.keys(SECTORS) as SectorId[];

  it('chaque secteur rapporte en absence, reste rejouable et refuse les ordres absurdes', () => {
    for (const id of all) {
      const s = firm(id, 8);
      const r = advance(s, 2 * DAY);
      expect(me(r).stats.income, id).toBeGreaterThan(me(s).stats.income);
      expect(JSON.stringify(advance(s, 2 * DAY)), id).toBe(JSON.stringify(r));
      for (const what of ['', 'nimporte', 'buy', 'price', 'fund', 'show', 'crew', 'check', 'launch', 'send']) for (const [a, b] of [[-1, -1], [99, 99], [1.5, 0.5]]) {
        const x = applyAction(r, 0, { type: 'firm', company: 1, act: what, a, b });
        expect(Number.isFinite(me(x.state).cash), `${id} ${what}`).toBe(true);
      }
    }
  });
  it('nettoyage : des équipes bien placées rapportent plus', () => {
    let s = firm('menage');
    d<Menage>(s).clients.forEach((x) => { x.need = 1; x.crew = 0; });
    const idle = advance(s, s.t + 30);
    for (let i = 0; i < 4; i++) s = go(s, 'crew', i, 1);
    expect(fails(s, 'crew', 0, 1)).toBe(true);
    expect(me(advance(s, s.t + 30)).cash).toBeGreaterThan(me(idle).cash);
  });
  it('livraison : le camion part, paie à l’arrivée et redevient libre', () => {
    let s = go(go(firm('livraison'), 'send', 0), 'send', 0);
    expect(fails(s, 'send', 0)).toBe(true);
    s = advance(s, s.t + 120);
    expect(d<Livraison>(s).trucks.every((x) => x.route < 0)).toBe(true);
  });
  it('immobilier : acheter, rénover, louer, libérer, vendre', () => {
    let s = go(firm('immo'), 'buy', 0);
    expect(d<Immo>(s).homes).toHaveLength(2);
    s = advance(go(s, 'works', 1), s.t + 121);
    expect(d<Immo>(s).homes[1].fresh).toBe(true);
    s = go(s, 'rent', 1);
    expect(fails(s, 'sell', 1)).toBe(true);
    const r = go(go(s, 'rent', 1), 'sell', 1);
    expect(me(r).cash).toBeGreaterThan(me(s).cash);
    expect(d<Immo>(r).homes).toHaveLength(1);
  });
  it('immobilier : acheter et revendre aussitôt au prix fort ne rapporte rien', () => {
    const s = firm('immo');
    d<Immo>(s).offers[0].rate = 1;
    const r = go(go(s, 'buy', 0), 'sell', 1);
    expect(me(r).cash).toBeCloseTo(me(s).cash, 2);
  });
  it('jeux vidéo : trop tôt refusé, corriger les bugs améliore la note, les ventes suivent', () => {
    let s = go(firm('jeux'), 'start', 1);
    expect(fails(s, 'release')).toBe(true);
    s = advance(s, s.t + 215);
    d<Jeux>(s).game!.bugs = 8;
    const dirty = go(s, 'release');
    const clean = go(go(s, 'fix', 100), 'release');
    expect(d<Jeux>(clean).shelf[0].score).toBeGreaterThan(d<Jeux>(dirty).shelf[0].score);
    expect(d<Jeux>(advance(clean, clean.t + 60)).shelf[0].earned).toBeGreaterThan(0);
  });
  it('vêtements : une collection à la fois, mise en vente après la couture', () => {
    let s = go(firm('mode'), 'launch', 0, 1);
    expect(fails(s, 'launch', 1, 1)).toBe(true);
    s = advance(s, s.t + 91);
    expect(d<Vetements>(s).sales).toHaveLength(1);
  });
  it('transport : baisser le prix remplit, les lignes sont limitées par le niveau', () => {
    const s = firm('transport');
    expect(crowding(go(s, 'price', 0, -1), c(go(s, 'price', 0, -1)), 0)).toBeGreaterThan(crowding(s, c(s), 0));
    expect(fails(s, 'open')).toBe(true);
    expect(d<Transport>(go(firm('transport', 5), 'open')).lines).toHaveLength(3);
  });
  it('énergie : vendre vide les batteries, puis la recharge reprend seule', () => {
    let s = firm('energie');
    d<Energie>(s).charge = 60;
    s = go(s, 'toggle');
    expect(d<Energie>(advance(s, s.t + 6)).charge).toBeLessThan(60);
    s = advance(s, s.t + 40);
    expect(d<Energie>(s).selling).toBe(false);
  });
  it('médicaments : phase par phase, licence ou poursuite', () => {
    let s = go(firm('pharma'), 'fund', 0, 0);
    expect(fails(s, 'next', 0)).toBe(true);
    d<Pharma>(s).labs[0] = { name: 'Test', risk: 0, phase: 1, until: 0 };
    s = structuredClone(s);
    const sold = go(s, 'license', 0);
    expect(me(sold).cash).toBeGreaterThan(me(s).cash);
    expect(d<Pharma>(sold).labs[0]).toBeNull();
    expect(d<Pharma>(go(s, 'next', 0)).labs[0]!.until).toBeGreaterThan(s.t);
  });
  it('fusées : les vérifications augmentent les chances, puis il faut remonter une fusée', () => {
    let s = firm('spatial');
    const before = launchOdds(s, c(s));
    const heavy = go(s, 'payload');
    expect(launchOdds(heavy, c(heavy))).toBeLessThan(before);
    d<Spatial>(s).checks = [0, 1, 2, 3];
    expect(launchOdds(s, c(s))).toBeGreaterThan(before);
    s = go(s, 'launch');
    expect(fails(s, 'launch')).toBe(true);
    expect(d<Spatial>(s).flights + d<Spatial>(s).lost).toBe(1);
  });
  it('télévision : changer de programme, mais pas sans arrêt', () => {
    const s = advance(firm('media'), 30);
    const r = go(s, 'show', 0, 1);
    expect(d<Media>(r).grid[0].show).toBe(1);
    expect(fails(r, 'show', 0, 2)).toBe(true);
  });
});

describe('absence', () => {
  it('en Carrière, les bots ralentissent quand le joueur est parti, pas quand il est là', () => {
    const gains = [0, 1, 2, 3].map((n) => {
      const s = advance(game('infini', `absence${n}`), 60);
      const live = structuredClone(s);
      while (live.t < 60 + 2 * DAY) tickMut(live);
      const away = advance(s, 60 + 2 * DAY);
      const total = (g: GameState) => g.players.filter((p) => p.bot).reduce((a, p) => a + worth(g, p), 0);
      return total(away) / total(live);
    });
    expect(gains.reduce((a, b) => a + b, 0) / 4).toBeLessThan(0.7);
  });
});

describe('cryptos à la seconde', () => {
  it('les prix bougent chaque seconde et rejoignent exactement le battement suivant', () => {
    const s = advance(game(), 500);
    const at = (n: number) => atSecond(s, n).cryptos[4].price;
    const seen = new Set(Array.from({ length: 10 }, (_, k) => at(k)));
    expect(seen.size).toBe(10);
    expect(at(0)).toBe(s.cryptos[4].price);
    expect(tick(s).cryptos[4].price).toBe(s.cryptos[4].next);
    expect(at(3)).toBe(atSecond(JSON.parse(JSON.stringify(s)), 3).cryptos[4].price);
    const series = secondsSeries(s, s.cryptos[4], 6, 4);
    expect(series).toHaveLength(65);
    expect(series.at(-1)).toBeCloseTo(at(4), 10);
  });
  it('acheter au prix de la seconde ne change pas la suite du marché', () => {
    const s = advance(game(), 500);
    const bought = act(atSecond(s, 6), { type: 'buyCrypto', crypto: 'goeland', euros: 100 });
    expect(me(bought).crypto.goeland.qty).toBeCloseTo(100 / atSecond(s, 6).cryptos[4].price);
    expect(advance(bought, 900).cryptos.map((c) => c.price)).toEqual(advance(s, 900).cryptos.map((c) => c.price));
  });
  it('une crypto volatile varie de plusieurs pour cent en dix minutes, un stable presque pas', () => {
    const s = game();
    const span = (i: number) => { const h = s.cryptos[i].history.slice(-60); return Math.max(...h) / Math.min(...h) - 1; };
    let wild = 0; let calm = 0;
    for (let k = 0; k < 60; k++) { run(s, 60); wild += span(4) / 60; calm += span(0) / 60; }
    expect(wild).toBeGreaterThan(0.06);
    expect(calm).toBeLessThan(0.006);
  });
  it('le placement est plafonné selon les revenus', () => {
    const s = game();
    me(s).cash = 1e6;
    const r = act(s, { type: 'buyCrypto', crypto: 'goeland', euros: 1e6 });
    expect(1e6 - me(r).cash).toBeCloseTo(1500);
  });
});

describe('un jour du jeu dure une heure en Carrière', () => {
  it('l’horloge avance de 24 h en une heure réelle, les revenus aussi', () => {
    const s = game('infini', 'heure');
    me(s).sites = [{ id: 'kebab', level: 0 }];
    const c = clock(s, 0);
    const later = clock(s, HOUR);
    expect(later.day).toBe(c.day + 1);
    expect(later.hour).toBe(c.hour);
    const perDay = dailyIncome(s, me(s));
    const earned = me(advance(s, HOUR)).stats.income;
    expect(earned).toBeGreaterThan(perDay * 0.6);
    expect(earned).toBeLessThan(perDay * 1.6);
  });
  it('la Semaine garde ses vraies journées', () => {
    const s = game('semaine', 'heure');
    expect(clock(s, HOUR).hour).toBe(clock(s, 0).hour + 1);
  });
  it('les bugs durent moins qu’une journée de jeu et restent espacés', () => {
    const s = game('infini', 'bugsvite');
    const seen = new Map<number, number>();
    for (let i = 0; i < 24 * HOUR; i++) { tickMut(s); for (const b of s.bugs) seen.set(b.id, b.endsAt - b.startsAt); }
    expect(seen.size).toBeGreaterThan(5);
    for (const d of seen.values()) expect(d).toBeLessThanOrEqual(90);
  });
});

describe('faire baisser la suspicion', () => {
  const hot = () => { const s = tick(game('infini')); me(s).suspicion = 85; me(s).cash = 10_000; return s; };
  it('l’avocat retire 20, se paie, et n’est pas libre tout de suite', () => {
    const s = hot();
    const r = act(s, { type: 'lawyer' });
    expect(me(r).suspicion).toBe(65);
    expect(me(r).cash).toBe(me(s).cash - 200);
    expect(applyAction(r, 0, { type: 'lawyer' }).outcome.ok).toBe(false);
    r.t += 720;
    expect(applyAction(r, 0, { type: 'lawyer' }).outcome.ok).toBe(true);
  });
  it('refusé sans argent, sans suspicion et en partie rapide', () => {
    const s = hot();
    me(s).cash = 100;
    expect(applyAction(s, 0, { type: 'lawyer' }).outcome.ok).toBe(false);
    const clean = hot(); me(clean).suspicion = 0;
    expect(applyAction(clean, 0, { type: 'lawyer' }).outcome.ok).toBe(false);
    const quick = newGame({ seed: 'r' }); quick.players[0].suspicion = 50;
    expect(applyAction(quick, 0, { type: 'lawyer' }).outcome.ok).toBe(false);
  });
  it('un boulot réussi retire 2, un raté rien', () => {
    const s = hot();
    expect(me(act(s, { type: 'job', job: 'chasse', score: 60 })).suspicion).toBe(83);
    expect(me(act(s, { type: 'job', job: 'chasse', score: 20 })).suspicion).toBe(85);
  });
  it('les chantiers annoncent leur place au coffre', () => {
    const s = act(hot(), { type: 'buyBusiness', business: 'gym' });
    expect(vaultCapacity(s, me(s))).toBe(0);
    expect(vaultComing(s, me(s))).toBe(8000);
  });
});
