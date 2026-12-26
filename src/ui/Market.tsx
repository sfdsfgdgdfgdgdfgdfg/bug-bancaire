import { useState } from 'react';
import { rules } from '../config/balance';
import { cryptoRoom, friendRoom, HUMAN, cryptoSpec, poolPrice, quoteCoinSell, type Action, type GameState } from '../engine';
import { PriceChart, Spark } from './Chart';
import { percent, price } from './format';
import { Orders } from './MyCoin';
import type { RoomView } from './useRoom';
import { TradePanel } from './TradePanel';

const KIND = { stable: 'Stable', classique: 'Classique', volatile: 'Très volatile' } as const;
/** Variation récente et mini-courbe : 30 s en partie rapide, 10 min en temps réel. */
function recent(game: GameState, x: { history: number[]; long: number[] }, now?: number) {
  const h = rules(game).realTime ? [...x.history.slice(-60), now ?? x.history[x.history.length - 1]] : x.history.slice(-31);
  return { change: h[h.length - 1] / h[0] - 1, curve: rules(game).realTime ? h : x.history.slice(-60) };
}

export function Market({ game, act, frozen, start, second, room }: { room?: RoomView | null; game: GameState; act: (a: Action) => boolean; frozen: boolean; start?: string; second?: number }) {
  const me = game.players[HUMAN];
  const [selected, setSelected] = useState(start || 'quiche');
  const coins = game.coins.filter((c) => c.id !== HUMAN);
  const coin = coins.find((c) => `coin${c.id}` === selected);
  const shared = room?.coins.find((c) => c.key === selected);
  const [busy, setBusy] = useState(false);
  const send = (job: Promise<void>) => { setBusy(true); void job.finally(() => setBusy(false)); };
  const crypto = game.cryptos.find((c) => c.id === selected) ?? game.cryptos[2];
  const item = coin
    ? { name: `${coin.emoji} ${coin.name}`, sub: `Coin de ${game.players[coin.id].name}. ${coin.slogan}`, price: poolPrice(coin), src: coin }
    : { name: cryptoSpec(game, crypto.id).name, sub: KIND[cryptoSpec(game, crypto.id).kind], price: crypto.price, src: crypto };
  const pos = coin ? me.tokens[coin.id] : me.crypto[crypto.id];
  const value = !pos ? 0 : coin ? quoteCoinSell(coin, pos.qty) : pos.qty * crypto.price;
  const delta = recent(game, item.src, item.price).change;
  const choose = (id: string) => { setSelected(id); document.querySelector('main')?.scrollTo({ top: 0 }); };

  return (
    <>
      {shared && room && (
        <section className="quote">
          <div className="title">
            <div><h2>{shared.emoji} {shared.name}</h2><p>Coin de {shared.owner}, ton ami. {shared.slogan}</p></div>
            <div className="now"><strong>{price(poolPrice(shared))}</strong></div>
          </div>
          <p className="quiet">{shared.state === 'vide' ? `${shared.owner} a tout vendu, le public est parti.` : `Hype ${shared.hype} sur 100. Le prix bouge quand ${shared.owner} joue ou que quelqu’un achète.`}</p>
          <TradePanel key={shared.key} cash={me.cash} value={me.shares[shared.key] ? quoteCoinSell(shared, me.shares[shared.key].qty) : 0} cost={me.shares[shared.key]?.cost ?? 0} disabled={frozen || busy} max={friendRoom(me, shared.key, shared)}
            capNote={(max) => `Encore ${max} possibles dans ce coin.`} onBuy={(e) => send(room.buyCoin(shared, e))} onSell={(f) => send(room.sellCoin(shared, f))} />
        </section>
      )}
      {!shared && <section className="quote">
        <div className="title">
          <div><h2>{item.name}</h2><p>{item.sub}</p></div>
          <div className="now"><strong>{price(item.price)}</strong><span className={delta >= 0 ? 'up' : 'down'}>{delta >= 0 ? '▲' : '▼'} {percent(delta)}</span></div>
        </div>
        <PriceChart game={game} item={item.src} current={item.price} second={second} label={item.name} />
        <TradePanel key={selected} cash={me.cash} value={value} cost={pos?.cost ?? 0} disabled={frozen}
          max={coin ? undefined : cryptoRoom(game, me, crypto.id)} onBuy={(e) => act(coin ? { type: 'buyCoin', coin: coin.id, euros: e } : { type: 'buyCrypto', crypto: crypto.id, euros: e })}
          onSell={(fraction) => act(coin ? { type: 'sellCoin', coin: coin.id, fraction } : { type: 'sellCrypto', crypto: crypto.id, fraction })} />
        {coin && <div className="others"><h3>Derniers ordres</h3><Orders key={coin.id} coin={coin} /></div>}
      </section>}
      {room && (
        <section>
          <h2>Coins de tes amis</h2>
          {room.coins.length ? <ul className="list">{room.coins.map((c) => <Row key={c.key} on={c === shared} pick={() => choose(c.key)} badge={c.emoji} kind="meme" name={c.name} sub={me.shares[c.key] ? 'En portefeuille' : `Par ${c.owner}, hype ${c.hype}`} curve={c.history.length > 1 ? c.history : [c.history[0], c.history[0]]} change={c.history[c.history.length - 1] / c.history[0] - 1} price={poolPrice(c)} />)}</ul>
            : <p className="quiet">Aucun ami n’a encore de coin. Le tien apparaît chez eux dès que tu le lances.</p>}
        </section>
      )}

      <section>
        <h2>Cryptos</h2>
        {rules(game).realTime && <p className="quiet">Variations sur 10 minutes.</p>}
        <ul className="list">
          {game.cryptos.map((c) => {
            const spec = cryptoSpec(game, c.id);
            return <Row key={c.id} on={!coin && !shared && c.id === crypto.id} pick={() => choose(c.id)} badge={spec.symbol} kind={spec.kind} name={spec.name}
              sub={me.crypto[c.id] ? 'En portefeuille' : KIND[spec.kind]} {...recent(game, c, c.price)} price={c.price} />;
          })}
        </ul>
      </section>
      <section>
        <h2>Coins des autres</h2>
        {coins.length ? (
          <ul className="list">
            {coins.map((c) => <Row key={c.id} on={c === coin} pick={() => choose(`coin${c.id}`)} badge={c.emoji} kind="meme" name={c.name}
              sub={c.dumped ? 'Abandonné' : `Hype ${Math.round(c.hype)}, par ${game.players[c.id].name}`} {...recent(game, c)} price={poolPrice(c)} />)}
          </ul>
        ) : <p className="quiet">Aucun bot n’a encore lancé son coin.</p>}
      </section>
    </>
  );
}

function Row({ on, pick, badge, kind, name, sub, curve, change: d, price: p }: { on: boolean; pick: () => void; badge: string; kind: string; name: string; sub: string; curve: number[]; change: number; price: number }) {
  return (
    <li><button className="asset" aria-pressed={on} onClick={pick}>
      <span className={`badge ${kind}`}>{badge}</span>
      <span className="who"><b>{name}</b><small>{sub}</small></span>
      <Spark history={curve} />
      <span className="val"><b>{price(p)}</b><small className={d >= 0 ? 'up' : 'down'}>{percent(d)}</small></span>
    </button></li>
  );
}
