import { useState } from 'react';
import { rules } from '../config/balance';
import { assetDividend, cryptoRoom, marketDividends, yieldOf, friendRoom, HUMAN, cryptoSpec, poolPrice, quoteCoinSell, type Action, type GameState } from '../engine';
import { PriceChart, Spark } from './Chart';
import { euros, percent, price } from './format';
import { Orders } from './MyCoin';
import type { RoomView } from './useRoom';
import { TradePanel } from './TradePanel';

const KIND = { stable: 'Stable', classique: 'Classique', volatile: 'Très volatile', action: 'Action' } as const;
const rate = (n: number) => `${(n * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`;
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
  const spec = cryptoSpec(game, crypto.id);
  const stock = spec.kind === 'action';
  const stocks = game.cryptos.filter((c) => cryptoSpec(game, c.id).kind === 'action');
  const earned = marketDividends(game, me);
  const item = coin
    ? { name: `${coin.emoji} ${coin.name}`, sub: `Coin de ${game.players[coin.id].name}. ${coin.slogan}`, price: poolPrice(coin), src: coin }
    : { name: spec.name, sub: spec.about ?? KIND[spec.kind], price: crypto.price, src: crypto };
  const pos = coin ? me.tokens[coin.id] : me.crypto[crypto.id];
  const value = !pos ? 0 : coin ? quoteCoinSell(coin, pos.qty) : pos.qty * crypto.price;
  const delta = recent(game, item.src, item.price).change;
  const choose = (id: string) => { setSelected(id); document.querySelector('main')?.scrollTo({ top: 0 }); };

  const asset = (c: GameState['cryptos'][number]) => {
    const x = cryptoSpec(game, c.id);
    const mine = assetDividend(game, me, c.id);
    return <Row key={c.id} on={!coin && !shared && c.id === crypto.id} pick={() => choose(c.id)} badge={x.symbol} kind={x.kind === 'action' ? 'action' : 'crypto'} color={x.color} name={x.name}
      sub={mine >= 1 ? `Te verse ${euros(mine)} par jour` : `${me.crypto[c.id] ? 'À toi, ' : ''}${rate(x.dividend)} par jour`} {...recent(game, c, c.price)} price={c.price} />;
  };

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
        {!coin && <p className="yield">Dividende : <b>{rate(yieldOf(game, crypto.id))} par jour</b>{assetDividend(game, me, crypto.id) >= 1 && <>, soit <b className="up">{euros(assetDividend(game, me, crypto.id))}</b> pour toi</>}</p>}
        <TradePanel key={selected} cash={me.cash} value={value} cost={pos?.cost ?? 0} disabled={frozen}
          max={coin ? undefined : cryptoRoom(game, me, crypto.id)} capNote={stock ? (max) => `Plafond par action : encore ${max}. Il monte avec tes revenus.` : undefined} onBuy={(e) => act(coin ? { type: 'buyCoin', coin: coin.id, euros: e } : { type: 'buyCrypto', crypto: crypto.id, euros: e })}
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

      {earned >= 1 && <p className="payout">Tes placements te versent <b className="up">{euros(earned)}</b> par jour.</p>}
      {rules(game).realTime && <p className="quiet payout">Variations sur 10 minutes, dividendes par jour de jeu.</p>}
      {stocks.length > 0 && <section><h2>Actions</h2><ul className="list">{stocks.map(asset)}</ul></section>}
      <section><h2>Cryptos</h2><ul className="list">{game.cryptos.filter((c) => !stocks.includes(c)).map(asset)}</ul></section>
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

function Row({ on, pick, badge, kind, color, name, sub, curve, change: d, price: p }: { on: boolean; pick: () => void; badge: string; kind: string; color?: string; name: string; sub: string; curve: number[]; change: number; price: number }) {
  return (
    <li><button className="asset" aria-pressed={on} onClick={pick}>
      <span className={`badge ${kind}`} style={color ? { background: color } : undefined}>{badge}</span>
      <span className="who"><b>{name}</b><small>{sub}</small></span>
      <Spark history={curve} />
      <span className="val"><b>{price(p)}</b><small className={d >= 0 ? 'up' : 'down'}>{percent(d)}</small></span>
    </button></li>
  );
}
