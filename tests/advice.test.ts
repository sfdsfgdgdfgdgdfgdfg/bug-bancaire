import { describe, expect, it } from 'vitest';
import { applyAction, data, firmTodo, HUMAN, newGame, tick, type GameState, type Menage } from '../src/engine';
import type { SectorId } from '../src/config/balance';
import { PITCH } from '../src/ui/FirmPanels';
import { firmAdvice } from '../src/ui/advice';

const SECTORS = Object.keys(PITCH) as SectorId[];
function withFirm(sector: SectorId): GameState {
  const s = newGame({ seed: `avis-${sector}`, mode: 'infini' });
  s.players[HUMAN].cash = 1e9;
  s.open = ['marche', 'societes', 'biens'];
  return applyAction(s, HUMAN, { type: 'found', sector, name: 'Essai' }).state;
}

describe('consignes des sociétés', () => {
  it.each(SECTORS)('%s : une consigne lisible, exactement quand le nombre rouge est là', (sector) => {
    let s = withFirm(sector);
    expect(s.players[HUMAN].companies).toHaveLength(1);
    let seen = 0;
    for (let i = 0; i < 900; i++) {
      const c = s.players[HUMAN].companies[0];
      const advice = firmAdvice(s, c);
      expect(!!advice).toBe(!!firmTodo(s, c));
      if (advice) { seen++; expect(advice.text).not.toMatch(/undefined|NaN|: $/); expect(advice.text.length).toBeGreaterThan(8); }
      s = tick(s);
    }
    expect(seen).toBeGreaterThan(0);
  });
  it('nettoyage : nomme les clients qui manquent d’équipe', () => {
    const s = withFirm('menage');
    const c = s.players[HUMAN].companies[0];
    data<Menage>(c).clients.forEach((x, i) => { x.need = i === 2 ? 2 : 1; x.crew = 1; });
    data<Menage>(c).clients[0].crew = 0;
    data<Menage>(c).clients[0].need = 1;
    expect(firmAdvice(s, c)!.marks).toEqual([0, 2]);
    expect(firmAdvice(s, c)!.text).toContain(data<Menage>(c).clients[2].name);
  });
});
