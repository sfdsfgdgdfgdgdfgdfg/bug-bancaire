import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BALANCES } from '../src/config/balance';

import {
  activeBug, applyAction, businessPrice, countOf, endTitle, fortune, HUMAN, liquid, newGame, poolPrice, ranking, tick,
  vaultCapacity, type Action, type Bug, type GameState,
} from '../src/engine';
import { addSuspicion } from '../src/engine/actions';
import { tickMut } from '../src/engine/tick';

const me = (s: GameState) => s.players[HUMAN];
const act = (s: GameState, a: Action, who = HUMAN) => {
  const r = applyAction(s, who, a);
  if (!r.outcome.ok) throw new Error(r.outcome.message);
  return r.state;
};
const launch: Action = { type: 'launchCoin', name: 'Test', emoji: '🧪', slogan: '' };
const rich = (seed = 'riche', cash = 100_000) => {
  const s = newGame({ seed });
  me(s).cash = cash;
  return s;
};
const withBug = (s: GameState, over: Partial<Bug>): GameState => {
  s.bugs = [{ id: 1, kind: 'prix', trap: false, hint: 'vous', ticket: 1, startsAt: s.t, endsAt: s.t + 12, business: 'kebab', swapWith: s.players.map(() => 3), exploitedBy: [], ...over }];
  return s;
};
const skip = (s: GameState, n: number) => { for (let i = 0; i < n; i++) tickMut(s); return s; };

const BALANCE = BALANCES.rapide;
const TOTAL_SECONDS = 595;

describe('déterminisme et pureté', () => {
  const play = (seed: string) => {
    let s = newGame({ seed });
    while (!s.finished) {
      s = tick(s);
      if (s.t === 5) s = applyAction(s, 0, { type: 'buyBusiness', business: 'atm' }).state;
      if (s.t === 30) s = applyAction(s, 0, launch).state;
      if (s.t === 300) s = applyAction(s, 0, { type: 'rob', target: 3 }).state;
    }
    return s;
  };
  it('même seed et mêmes actions : même partie', () => expect(play('abc')).toEqual(play('abc')));
  it('seed différente : autre partie', () => expect(play('abc').cryptos).not.toEqual(play('abd').cryptos));
  it('une reprise après sauvegarde JSON donne la même suite', () => {
    let a = newGame({ seed: 'json' });
    skip(a, 200);
    let b = JSON.parse(JSON.stringify(a)) as GameState;
    skip(a, 395); skip(b, 395);
    expect(b).toEqual(a);
  });
  it('tick et applyAction ne modifient pas l’état reçu', () => {
    const s = skip(newGame({ seed: 'pur' }), 50);
    const before = JSON.stringify(s);
    tick(s);
    applyAction(s, 0, launch);
    expect(JSON.stringify(s)).toBe(before);
  });
  it('les actions du joueur ne changent pas les cours', () => {
    const a = skip(newGame({ seed: 'cours' }), 100);
    const b = skip(act(newGame({ seed: 'cours' }), launch), 100);
    expect(b.cryptos).toEqual(a.cryptos);
  });
  it('le moteur ne dépend ni de React, ni du navigateur, ni de l’horloge', () => {
    for (const f of readdirSync('src/engine')) {
      expect(readFileSync(`src/engine/${f}`, 'utf8'), f).not.toMatch(/from 'react|Math\.random|Date\.|new Date|window\.|document\.|localStorage/);
    }
  });
});

describe('marché', () => {
  it('achat puis revente immédiate : aucun gain ni perte', () => {
    let s = act(newGame({ seed: 'm' }), { type: 'buyCrypto', crypto: 'quiche', euros: 400 });
    expect(me(s).cash).toBeCloseTo(600);
    s = act(s, { type: 'sellCrypto', crypto: 'quiche', fraction: 1 });
    expect(me(s).cash).toBeCloseTo(1000);
    expect(me(s).suspicion).toBe(0);
  });
  it.each([NaN, -5, 0, Infinity, 1001])('refuse un achat de %s €', (euros) => {
    const s = newGame({ seed: 'm' });
    const r = applyAction(s, 0, { type: 'buyCrypto', crypto: 'quiche', euros });
    expect(r.outcome.ok).toBe(false);
    expect(r.state).toBe(s);
  });
  it('les stables bougent moins que les classiques, qui bougent moins que les volatiles', () => {
    const s = skip(newGame({ seed: 'vol' }), 590);
    const move = (id: string) => {
      const h = s.cryptos.find((c) => c.id === id)!.history;
      return h.slice(1).reduce((sum, p, i) => sum + Math.abs(Math.log(p / h[i])), 0);
    };
    expect(move('dodo')).toBeLessThan(move('quiche'));
    expect(move('quiche')).toBeLessThan(move('chaos'));
  });
});

describe('memecoin', () => {
  it('coûte 200 €, un seul par partie, produit constant', () => {
    const s = act(newGame({ seed: 'c' }), launch);
    const c = s.coins[0];
    expect(me(s).cash).toBeCloseTo(800);
    expect(c.euros * c.tokens).toBeCloseTo(1000 * 1_000_000, -1);
    expect(me(s).tokens[0].qty).toBeCloseTo(1_000_000 / 6, 0);
    expect(applyAction(s, 0, { ...launch }).outcome.ok).toBe(false);
  });
  it('on ne retire jamais plus que ce qui a été versé', () => {
    let s = act(rich(), launch);
    s = act(s, { type: 'buyCoin', coin: 0, euros: 5000 });
    const paid = 100_000 - me(s).cash;
    s = act(s, { type: 'sellCoin', coin: 0, fraction: 1 });
    // Au pire, le créateur récupère aussi ce que le public a versé, jamais plus.
    expect(me(s).cash).toBeLessThanOrEqual(100_000 + s.coins[0].crowd.euros + 1e-6);
    expect(paid).toBeCloseTo(5200);
    expect(s.coins[0].euros).toBeGreaterThanOrEqual(1000 - 1e-6);
  });
  it('vente de 50 % : honnête. Au-delà : +35 et réputation en chute', () => {
    const s = act(rich(), launch);
    expect(me(act(s, { type: 'sellCoin', coin: 0, fraction: 0.5 })).suspicion).toBe(0);
    const d = me(act(s, { type: 'sellCoin', coin: 0, fraction: 0.51 }));
    expect(d.suspicion).toBe(35);
    expect(d.reputation).toBe(10);
  });
  it('découper la vente ne permet pas d’éviter la sanction, attendre oui', () => {
    let s = act(rich(), launch);
    s = act(s, { type: 'sellCoin', coin: 0, fraction: 0.4 });
    expect(me(act(s, { type: 'sellCoin', coin: 0, fraction: 0.4 })).suspicion).toBe(35);
    skip(s, BALANCE.coin.dumpWindow + 1);
    expect(me(act(s, { type: 'sellCoin', coin: 0, fraction: 0.4 })).suspicion).toBe(0);
  });
  it('une rumeur ajoute 15 de suspicion et de la hype, un bon contrat demande de la réputation', () => {
    const s = act(rich(), launch);
    const r = act(s, { type: 'rumor' });
    expect(me(r).suspicion).toBe(15);
    expect(r.coins[0].hype).toBeGreaterThan(s.coins[0].hype);
    expect(applyAction(s, 0, { type: 'partner', tier: 2 }).outcome.ok).toBe(false);
    expect(me(act(s, { type: 'partner', tier: 0 })).suspicion).toBe(0);
  });
  it('la hype et la réputation attirent les bots', () => {
    let hot = 0; let cold = 0;
    for (let i = 0; i < 12; i++) {
      for (const good of [true, false]) {
        const s = act(rich(`h${i}`), launch);
        for (let k = 0; k < 80; k++) {
          s.coins[0].hype = good ? 90 : 5;
          me(s).reputation = good ? 90 : 10;
          tickMut(s);
        }
        const owners = s.players.filter((p) => p.id && p.tokens[0]).length;
        if (good) hot += owners; else cold += owners;
      }
    }
    expect(hot).toBeGreaterThan(cold * 3);
  });
});

describe('business et coffre', () => {
  it('sans business, pas de coffre', () => {
    expect(applyAction(newGame({ seed: 'b' }), 0, { type: 'deposit', euros: 10 }).outcome.ok).toBe(false);
  });
  it('le dépôt est limité par la capacité et le prix grimpe avec les exemplaires', () => {
    let s = act(newGame({ seed: 'b' }), { type: 'buyBusiness', business: 'atm' });
    expect(vaultCapacity(s, me(s))).toBe(500);
    expect(businessPrice(s, me(s), 'atm')).toBe(420);
    s = act(s, { type: 'deposit', euros: 700 });
    expect(me(s).vault).toBe(500);
    expect(me(s).cash).toBeCloseTo(200);
  });
  it('un distributeur rapporte son revenu sur une journée', () => {
    const s = act(newGame({ seed: 'b' }), { type: 'buyBusiness', business: 'atm' });
    me(s).reputation = 50;
    skip(s, 85);
    expect(me(s).stats.income).toBeCloseTo(BALANCE.businesses[0].income, 5);
  });
});

describe('suspicion', () => {
  it('100 : gel de 30 s, perte de 40 % du non protégé, coffre intact, retour à 40', () => {
    const s = rich();
    s.cryptos[2].price = 100;
    me(s).crypto.quiche = { qty: 10, cost: 1000 };
    me(s).cash = 1000; me(s).vault = 700; me(s).suspicion = 90;
    addSuspicion(s, me(s), 10);
    expect(me(s).cash).toBeCloseTo(600);
    expect(me(s).crypto.quiche.qty).toBeCloseTo(6);
    expect(me(s).vault).toBe(700);
    expect(applyAction(s, 0, { type: 'buyCrypto', crypto: 'quiche', euros: 10 }).outcome.ok).toBe(false);
    skip(s, 29);
    expect(me(s).suspicion).toBe(100);
    skip(s, 1);
    expect(me(s).suspicion).toBe(40);
    expect(applyAction(s, 0, { type: 'buyCrypto', crypto: 'quiche', euros: 10 }).outcome.ok).toBe(true);
  });
  it('journée sans action louche : -5, sinon rien', () => {
    const a = newGame({ seed: 's' });
    me(a).suspicion = 20;
    expect(me(skip(a, 85)).suspicion).toBe(15);
    const b = act(newGame({ seed: 's' }), launch);
    expect(me(skip(act(b, { type: 'rumor' }), 85)).suspicion).toBe(15);
  });
  it('braquage : +35 réussi ou raté, et il y a des deux', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const s = newGame({ seed: `r${i}` });
      s.players[2].vault = 1000;
      const r = applyAction(s, 0, { type: 'rob', target: 2 });
      expect(me(r.state).suspicion).toBe(35);
      const won = me(r.state).cash > 1000;
      expect(r.state.players[2].vault).toBeCloseTo(won ? 1000 * (1 - BALANCE.rob.lootRatio) : 1000);
      seen.add(won ? 'réussi' : 'raté');
    }
    expect(seen.size).toBe(2);
  });
  it('le coffre de l’humain est inviolable', () => {
    const s = newGame({ seed: 'r' });
    me(s).vault = 5000;
    expect(applyAction(s, 3, { type: 'rob', target: 0 }).outcome.ok).toBe(false);
  });
});

describe('bugs surprises', () => {
  it('1 ou 2 par jour, 10 à 15 s, jamais deux en même temps', () => {
    for (let g = 0; g < 200; g++) {
      const { bugs } = newGame({ seed: `bugs${g}` });
      bugs.forEach((b, i) => {
        expect(b.endsAt - b.startsAt).toBeGreaterThanOrEqual(10);
        expect(b.endsAt - b.startsAt).toBeLessThanOrEqual(15);
        if (i) expect(b.startsAt).toBeGreaterThan(bugs[i - 1].endsAt);
      });
      for (let d = 0; d < 7; d++) {
        const n = bugs.filter((b) => Math.floor(b.startsAt / 85) === d).length;
        expect(n, `seed bugs${g} jour ${d}`).toBeGreaterThanOrEqual(1);
        expect(n).toBeLessThanOrEqual(2);
      }
    }
  });
  it('prix cassé : +10, une seule fois', () => {
    const s = act(withBug(rich(), {}), { type: 'exploitBug' });
    expect(countOf(me(s), 'kebab')).toBe(1);
    expect(100_000 - me(s).cash).toBeCloseTo(1500 * BALANCE.bugs.discount);
    expect(me(s).suspicion).toBe(10);
    expect(applyAction(s, 0, { type: 'exploitBug' }).outcome.ok).toBe(false);
  });
  it('vente double', () => {
    let s = act(newGame({ seed: 'd' }), { type: 'buyCrypto', crypto: 'dodo', euros: 300 });
    s = act(withBug(s, { kind: 'double' }), { type: 'exploitBug', crypto: 'dodo' });
    expect(me(s).cash).toBeCloseTo(1300);
  });
  it('échange de soldes : aucune création d’argent', () => {
    const s = newGame({ seed: 'e' });
    s.players[3].cash = 1400;
    const r = act(withBug(s, { kind: 'echange' }), { type: 'exploitBug' });
    expect(me(r).cash).toBeCloseTo(1400);
    expect(r.players[3].cash).toBeCloseTo(1000);
  });
  it('piège : +25 et rien d’autre', () => {
    const s = act(withBug(rich(), { trap: true }), { type: 'exploitBug' });
    expect(me(s).suspicion).toBe(25);
    expect(me(s).cash).toBe(100_000);
    expect(countOf(me(s), 'kebab')).toBe(0);
  });
  it('plus rien à exploiter une fois le bug fini', () => {
    const s = withBug(rich(), {});
    s.t += 12;
    expect(activeBug(s)).toBeNull();
    expect(applyAction(s, 0, { type: 'exploitBug' }).outcome.ok).toBe(false);
  });
});

describe('parties complètes', () => {
  it('invariants sur 40 parties', () => {
    for (let g = 0; g < 40; g++) {
      const s = newGame({ seed: `inv${g}` });
      while (!s.finished) {
        tickMut(s);
        for (const p of s.players) {
          expect(p.cash).toBeGreaterThanOrEqual(-1e-6);
          expect(p.vault).toBeLessThanOrEqual(vaultCapacity(s, p) + 1e-6);
          expect(p.suspicion >= 0 && p.suspicion <= 100 && p.reputation >= 0 && p.reputation <= 100).toBe(true);
          expect(Number.isFinite(fortune(s, p))).toBe(true);
        }
        for (const c of s.coins) {
          expect(Math.abs((c.euros * c.tokens) / 1e9 - 1)).toBeLessThan(1e-6);
          expect(c.euros).toBeGreaterThanOrEqual(1000 - 1e-6);
          expect(poolPrice(c)).toBeGreaterThan(0);
        }
      }
      expect(s.t).toBe(TOTAL_SECONDS);
      const r = ranking(s);
      expect(r).toHaveLength(8);
      expect(r.every((p, i) => !i || r[i - 1].vault >= p.vault)).toBe(true);
      expect(r.every((p) => liquid(s, p) === 0 && endTitle(s, p).length > 0)).toBe(true);
    }
  });
});
