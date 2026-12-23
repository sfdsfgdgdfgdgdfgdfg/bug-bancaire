import { CHAT } from './content';
import { pick, rand } from './rng';
import { pushFeed } from './state';
import type { GameState } from './types';

type Vars = { who?: string; coin?: string };

/** Fait parler un bot. Utilise son propre hasard, sans effet sur la partie. */
export function say(s: GameState, topic: keyof typeof CHAT, vars: Vars = {}, speaker?: number, except: number[] = []): void {
  const bots = s.players.filter((p) => p.bot && !except.includes(p.id));
  if (!bots.length) return;
  const by = speaker !== undefined && s.players[speaker].bot ? s.players[speaker] : pick(s.rng, 'chat', bots);
  const other = pick(s.rng, 'chat', s.players.filter((p) => p.id !== by.id && p.bot));
  const text = pick<string>(s.rng, 'chat', CHAT[topic])
    .replace('{who}', vars.who ?? '').replace('{coin}', vars.coin ?? '').replace('{other}', other.name);
  pushFeed(s, by.id, text, 'chat');
}

export const chance = (s: GameState, p: number) => rand(s.rng, 'chat') < p;
