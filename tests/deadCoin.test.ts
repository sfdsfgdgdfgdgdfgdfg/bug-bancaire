import { expect, it } from 'vitest';
import { advance, applyAction, newGame, type Action, type GameState } from '../src/engine';

it('un coin vidé d’un coup ne remonte plus jamais, mais on peut le supprimer et en relancer un', () => {
  const act = (s: GameState, a: Action) => { const r = applyAction(s, 0, a); if (!r.outcome.ok) throw new Error(r.outcome.message); return r.state; };
  let s = newGame({ seed: 'rug', mode: 'infini', start: { weekday: 1, hour: 9, minute: 0 } });
  s.players[0].cash = 1e6; s.players[0].reputation = 100;
  s = act(s, { type: 'launchCoin', name: 'Rug', emoji: '🐸', slogan: '' });
  s = act(advance(s, 30), { type: 'sellCoin', coin: 0, fraction: 1 });
  const coin = () => s.coins.find((c) => c.id === 0)!;
  expect([coin().dumped, coin().hype]).toEqual([true, 0]);
  coin().hype = 60; coin().question = 'logo';
  s = advance(s, 400);
  expect([coin().hype, coin().question]).toEqual([0, null]);
  s.players[0].frozenUntil = 0;
  const tries: Action[] = [{ type: 'post', theme: 0 }, { type: 'post' }, { type: 'live', score: 100 }, { type: 'partner', tier: 0 }, { type: 'rumor' }, { type: 'burn', euros: 100 }, { type: 'answer', choice: 0 }, { type: 'buyCoin', coin: 0, euros: 100 }];
  for (const a of tries) expect(applyAction(s, 0, a).outcome.message).toContain('mort');
  s = act(s, { type: 'closeCoin' });
  s = act(s, { type: 'launchCoin', name: 'Deux', emoji: '🐙', slogan: '' });
  expect(coin().hype).toBeGreaterThan(0);
});
