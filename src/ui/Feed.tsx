import { clock, type GameState } from '../engine';

export function FeedList({ game, limit }: { game: GameState; limit: number }) {
  return (
    <ul className="feed">
      {game.feed.slice(-limit).reverse().map((f) => {
        const who = f.who === null ? null : game.players[f.who];
        const c = clock(game, f.t);
        return (
          <li key={f.id} className={f.tone}>
            <span className="face" aria-hidden="true">{who?.avatar ?? '📰'}</span>
            <p><b>{who?.name ?? 'Flash info'}</b><time>{c.dayName} {c.label}</time><br />{f.text}</p>
          </li>
        );
      })}
    </ul>
  );
}
