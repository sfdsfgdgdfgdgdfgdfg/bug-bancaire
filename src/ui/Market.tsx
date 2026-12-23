import { useState } from 'react';
import { HUMAN, coinsValue, cryptoSpec, poolPrice, quoteCoinSell, type Action, type GameState } from '../engine';
import { Chart, Spark } from './Chart';
import { percent, price } from './format';
import { TradePanel } from './TradePanel';

const KIND = { stable: 'Stable', classique: 'Classique', volatile: 'Très volatile' } as const;
const LOOK = 30;
const change = (h: number[]) => h[h.length - 1] / (h[h.length - 1 - LOOK] ?? h[0]) - 1;

export function Market({ game, act, frozen }: { game: GameState; act: (a: Action) => boolean; frozen: boolean }) {
  const me = game.players[HUMAN];
  const [selected, setSelected] = useState('quiche');
  const [week, setWeek] = useState(false);
  const coins = game.coins.filter((c) => c.id !== HUMAN);
  const coin = coins.find((c) => `coin${c.id}` === selected);
  const crypto = game.cryptos.find((c) => c.id === selected) ?? game.cryptos[2];
  const item = coin
    ? { name: `${coin.emoji} ${coin.name}`, sub: `Coin de ${game.players[coin.id].name}. ${coin.slogan}`, price: poolPrice(coin), history: coin.history, from: coin.launchedAt }
    : { name: cryptoSpec(crypto.id).name, sub: KIND[cryptoSpec(crypto.id).kind], price: crypto.price, history: crypto.history, from: 0 };
  const pos = coin ? me.tokens[coin.id] : me.crypto[crypto.id];
  const value = !pos ? 0 : coin ? quoteCoinSell(coin, pos.qty) : pos.qty * crypto.price;
  const delta = change(item.history);
  const choose = (id: string) => { setSelected(id); document.querySelector('main')?.scrollTo({ top: 0 }); };

  return (
    <>
      <section className="quote">
        <div className="title">
          <div><h2>{item.name}</h2><p>{item.sub}</p></div>
          <div className="now"><strong>{price(item.price)}</strong><span className={delta >= 0 ? 'up' : 'down'}>{delta >= 0 ? '▲' : '▼'} {percent(delta)}</span></div>
        </div>
        <Chart history={item.history} from={item.from} span={week ? 700 : 86} label={item.name} />
        <div className="range" role="group" aria-label="Période">
          <button aria-pressed={!week} onClick={() => setWeek(false)}>1 jour</button>
          <button aria-pressed={week} onClick={() => setWeek(true)}>Semaine</button>
        </div>
        <TradePanel key={selected} cash={me.cash} value={value} cost={pos?.cost ?? 0} disabled={frozen}
          onBuy={(e) => act(coin ? { type: 'buyCoin', coin: coin.id, euros: e } : { type: 'buyCrypto', crypto: crypto.id, euros: e })}
          onSell={(fraction) => act(coin ? { type: 'sellCoin', coin: coin.id, fraction } : { type: 'sellCrypto', crypto: crypto.id, fraction })} />
      </section>

      <section>
        <h2>Cryptos</h2>
        <ul className="list">
          {game.cryptos.map((c) => {
            const spec = cryptoSpec(c.id);
            return <Row key={c.id} on={!coin && c.id === crypto.id} pick={() => choose(c.id)} badge={spec.symbol} kind={spec.kind} name={spec.name}
              sub={me.crypto[c.id] ? 'En portefeuille' : KIND[spec.kind]} history={c.history} price={c.price} />;
          })}
        </ul>
      </section>
      <section>
        <h2>Coins des autres</h2>
        {coins.length ? (
          <ul className="list">
            {coins.map((c) => <Row key={c.id} on={c === coin} pick={() => choose(`coin${c.id}`)} badge={c.emoji} kind="meme" name={c.name}
              sub={c.dumped ? 'Créateur parti avec la caisse' : `Hype ${Math.round(c.hype)}, par ${game.players[c.id].name}`} history={c.history} price={poolPrice(c)} />)}
          </ul>
        ) : <p className="quiet">Aucun bot n’a encore lancé son coin.</p>}
        {coinsValue(game, me) > 0 && <p className="quiet">Un coin peut s’effondrer si son créateur vend tout. Garde un œil sur sa hype.</p>}
      </section>
    </>
  );
}

function Row({ on, pick, badge, kind, name, sub, history, price: p }: { on: boolean; pick: () => void; badge: string; kind: string; name: string; sub: string; history: number[]; price: number }) {
  const d = change(history);
  return (
    <li><button className="asset" aria-pressed={on} onClick={pick}>
      <span className={`badge ${kind}`}>{badge}</span>
      <span className="who"><b>{name}</b><small>{sub}</small></span>
      <Spark history={history} />
      <span className="val"><b>{price(p)}</b><small className={d >= 0 ? 'up' : 'down'}>{percent(d)}</small></span>
    </button></li>
  );
}
