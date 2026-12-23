import { Face } from './Face';
import { clock, type GameState } from '../engine';

export function FeedList({ game, limit }: { game: GameState; limit: number }) {
  return (
    <ul className="feed">
      {game.feed.slice(-limit).reverse().map((f) => {
        const who = f.who === null ? null : game.players[f.who];
        const c = clock(game, f.t);
        return (
          <li key={f.id} className={f.tone}>
            {who ? <Face id={who.id} size={32} /> : <span />}
            <p><b>{who?.name ?? 'Infos'}</b><time>{c.dayName} {c.label}</time><br />{f.text}</p>
          </li>
        );
      })}
    </ul>
  );
}
