import { describe, expect, it } from 'vitest';
import { applyAction, HUMAN, JOBS, newGame, rulesOf } from '../src/engine';
import { CAISSE, flow, isRight, MONEY, newClient, newParcel, newPipes, newTray, PLATEAU, PLOMBERIE, sway, turn } from '../src/ui/jeux/regles';

const dice = (seed: number) => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };

describe('petits boulots', () => {
  it('quatorze boulots, tous uniques, et chacun paie', () => {
    expect(new Set(JOBS.map((j) => j.id)).size).toBe(14);
    expect(JOBS.filter((j) => j.level === 1).length).toBeGreaterThanOrEqual(4);
    const s = newGame({ seed: 'boulots', mode: 'infini' });
    s.players[HUMAN].xp = 1e6;
    for (const j of JOBS) {
      expect(j.id.length).toBeLessThanOrEqual(16);
      const r = applyAction(s, HUMAN, { type: 'job', job: j.id, score: 80, tier: 1 });
      expect(r.outcome.ok).toBe(true);
      expect(r.state.players[HUMAN].tiers[j.id]).toBe(80 >= rulesOf(s).life.unlock ? 2 : undefined);
    }
  });
  it('caisse : la monnaie peut toujours être rendue avec le tiroir affiché', () => {
    for (const tier of [0, 1, 2, 3]) for (let i = 0; i < 400; i++) {
      const c = newClient(tier, dice(i + 1));
      expect(c.due).toBeGreaterThan(0);
      expect(c.prices.reduce((a, b) => a + b, 0) + c.due).toBe(c.gives);
      let rest = c.due;
      for (const m of MONEY.filter((n) => n >= CAISSE[tier].step)) rest %= m;
      expect(rest).toBe(0);
    }
  });
  it('plombier : jamais résolu d’avance, toujours faisable', () => {
    for (const { size } of PLOMBERIE) for (let i = 0; i < 60; i++) {
      const pipes = newPipes(size, dice(i + 7));
      expect(flow(pipes, size).done).toBe(false);
      // Recherche en profondeur : suivre l'eau en choisissant l'orientation de chaque tuyau traversé.
      const last = size * size - 1;
      const seek = (at: number, from: number, used: Set<number>): boolean => {
        for (let k = 0, m = pipes[at]; k < 4; k++, m = turn(m)) {
          if (!(m & from)) continue;
          if (at === last && m & 2) return true;
          for (const [d, dx, dy] of [[1, 0, -1], [2, 1, 0], [4, 0, 1], [8, -1, 0]]) {
            const x = (at % size) + dx; const y = Math.floor(at / size) + dy; const to = y * size + x;
            if (d === from || !(m & d) || x < 0 || y < 0 || x >= size || y >= size || used.has(to)) continue;
            if (seek(to, d === 1 ? 4 : d === 4 ? 1 : d === 2 ? 8 : 2, new Set(used).add(to))) return true;
          }
        }
        return false;
      };
      if (size <= 4) expect(seek(0, 8, new Set([0]))).toBe(true);
    }
  });
  it('tri : un colis urgent part du côté opposé', () => {
    const p = { ...newParcel(0, dice(3)), blue: true, urgent: false };
    expect(isRight(p, 0)).toBe(true);
    expect(isRight({ ...p, urgent: true }, 0)).toBe(false);
  });
  it('serveur : tenable avec des réflexes humains, perdu sans rien faire, et de plus en plus dur', () => {
    const play = (tier: number, seed: number, idle: boolean) => {
      const rnd = dice(seed); const t = newTray(rnd); const seen: number[] = []; let drops = 0; let hand = 0;
      for (let i = 0; i < 1800; i++) {
        seen.push(t.angle + t.speed * 0.35);
        // Le joueur réagit 250 ms plus tard, et ne change d'avis que six fois par seconde.
        const v = seen[i - 15] ?? 0;
        if (i % 10 === 0) hand = idle || Math.abs(v) < 0.12 ? 0 : -Math.sign(v);
        sway(t, hand, tier, 1 / 60, i / 60, rnd);
        if (Math.abs(t.angle) >= 1) { drops++; Object.assign(t, newTray(rnd), { until: i / 60 + 1 }); }
      }
      return drops;
    };
    const mean = (tier: number, idle = false) => Array.from({ length: 30 }, (_, i) => play(tier, i + 1, idle)).reduce((a, b) => a + b, 0) / 30;
    const drops = [0, 1, 2, 3].map((t) => mean(t));
    console.log('verres perdus', drops.map((d) => d.toFixed(1)).join(' '), 'sans rien faire', mean(0, true).toFixed(1));
    expect(drops[0]).toBeLessThan(PLATEAU[0].glasses / 2);
    expect(drops[1]).toBeLessThan(PLATEAU[1].glasses);
    expect(drops[3]).toBeGreaterThan(drops[0]);
    expect(mean(0, true)).toBeGreaterThan(PLATEAU[0].glasses);
  });
});
