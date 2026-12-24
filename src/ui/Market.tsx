import { useState } from 'react';
import { rules } from '../config/balance';
import { cryptoRoom, HUMAN, cryptoSpec, poolPrice, quoteCoinSell, type Action, type GameState } from '../engine';
import { PriceChart, Spark } from './Chart';
import { percent, price, span } from './format';
import { Orders } from './MyCoin';
import { TradePanel } from './TradePanel';

const KIND = { stable: 'Stable', classique: 'Classique', volatile: 'Très volatile' } as const;
/** Variation récente et mini-courbe : 30 s en partie rapide, 10 min en temps réel. */
function recent(game: GameState, x: { history: number[]; long: number[] }, now?: number) {
  const h = rules(game).realTime ? [...x.history.slice(-60), now ?? x.history[x.history.length - 1]] : x.history.slice(-31);
  return { change: h[h.length - 1] / h[0] - 1, curve: rules(game).realTime ? h : x.history.slice(-60) };
}

export function Market({ game, act, frozen, start, second }: { game: GameState; act: (a: Action) => boolean; frozen: boolean; start?: string; second?: number }) {
  const me = game.players[HUMAN];
  const [selected, setSelected] = useState(start || 'quiche');
  const coins = game.coins.filter((c) => c.id !== HUMAN);
  const coin = coins.find((c) => `coin${c.id}` === selected);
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
      {game.flash && <button className="flash slim" onClick={() => choose(game.flash!.crypto)}><b>Flash info : {cryptoSpec(game, game.flash.crypto).name} devrait {game.flash.up ? 'grimper' : 'chuter'}</b><small>{span((game.flash.until - game.t) * rules(game).tickSeconds)} restantes. Vrai deux fois sur trois.</small></button>}
      <section className="quote">
        <div className="title">
          <div><h2>{item.name}</h2><p>{item.sub}</p></div>
          <div className="now"><strong>{price(item.price)}</strong><span className={delta >= 0 ? 'up' : 'down'}>{delta >= 0 ? '▲' : '▼'} {percent(delta)}</span></div>
        </div>
        <PriceChart game={game} item={item.src} current={item.price} second={second} label={item.name} />
        <TradePanel key={selected} cash={me.cash} value={value} cost={pos?.cost ?? 0} disabled={frozen}
          max={coin ? undefined : cryptoRoom(game, me, crypto.id)} onBuy={(e) => act(coin ? { type: 'buyCoin', coin: coin.id, euros: e } : { type: 'buyCrypto', crypto: crypto.id, euros: e })}
          onSell={(fraction) => act(coin ? { type: 'sellCoin', coin: coin.id, fraction } : { type: 'sellCrypto', crypto: crypto.id, fraction })} />
        {coin && <div className="others"><h3>Derniers ordres</h3><Orders key={coin.id} coin={coin} /></div>}
      </section>

      <section>
        <h2>Cryptos</h2>
        {rules(game).realTime && <p className="quiet">Variations sur 10 minutes.</p>}
        <ul className="list">
          {game.cryptos.map((c) => {
            const spec = cryptoSpec(game, c.id);
            return <Row key={c.id} on={!coin && c.id === crypto.id} pick={() => choose(c.id)} badge={spec.symbol} kind={spec.kind} name={spec.name}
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
