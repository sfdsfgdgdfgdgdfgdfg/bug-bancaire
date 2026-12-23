import { useState } from 'react';
import { rules } from '../config/balance';
import { BOT_COINS, creatorSoldShare, HUMAN, poolPrice, quoteCoinSell, realEuros, wouldDump, type Action, type GameState } from '../engine';
import { PriceChart } from './Chart';
import { euros, price, span } from './format';
import { TradePanel } from './TradePanel';

const EMOJIS = ['🐸', '🥐', '🐙', '🦄', '🧦', '🚽', '🍟', '🐐', '👽', '💅', '🧻', '🌭'];

export function MyCoin({ game, act, frozen }: { game: GameState; act: (a: Action) => boolean; frozen: boolean }) {
  const coin = game.coins.find((c) => c.id === HUMAN);
  return coin ? <Dashboard game={game} act={act} frozen={frozen} /> : <Creator game={game} act={act} frozen={frozen} />;
}

function Creator({ game, act, frozen }: { game: GameState; act: (a: Action) => boolean; frozen: boolean }) {
  const { coin: C } = rules(game);
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('🐸');
  const [slogan, setSlogan] = useState('');
  const poor = game.players[HUMAN].cash < C.launchCost;
  return (
    <section>
      <div className="token"><span>{emoji}</span><div><h2>{name || 'Ton coin'}</h2><p>{slogan || 'Un slogan inoubliable.'}</p></div></div>
      <form className="create" onSubmit={(e) => { e.preventDefault(); act({ type: 'launchCoin', name, emoji, slogan }); }}>
        <label htmlFor="coin-name">Nom</label>
        <input id="coin-name" maxLength={16} autoComplete="off" placeholder="Ex. GrenouilleCoin" value={name} onChange={(e) => setName(e.target.value)} />
        <fieldset><legend>Emoji</legend>
          <div className="emojis">{EMOJIS.map((x) => <label key={x}><input type="radio" name="emoji" value={x} checked={x === emoji} onChange={() => setEmoji(x)} /><span>{x}</span></label>)}</div>
        </fieldset>
        <label htmlFor="coin-slogan">Slogan</label>
        <input id="coin-slogan" maxLength={60} autoComplete="off" placeholder={`Ex. ${BOT_COINS[1].slogan}`} value={slogan} onChange={(e) => setSlogan(e.target.value)} />
        <button className="primary" disabled={frozen || poor || !name.trim()}>Lancer pour {euros(C.launchCost)}</button>
      </form>
      <p className="quiet">{poor ? `Il te manque ${euros(Math.ceil(C.launchCost - game.players[HUMAN].cash))} sur le compte.` : 'Ces 200 € achètent tes premiers jetons. Un seul coin par partie, alors choisis bien.'}</p>
    </section>
  );
}

function Dashboard({ game, act, frozen }: { game: GameState; act: (a: Action) => boolean; frozen: boolean }) {
  const { coin: C, hype: H, suspicion: S, tickSeconds, reputation: P } = rules(game);
  const lasts = (ticks: number) => span(ticks * tickSeconds);
  const me = game.players[HUMAN];
  const coin = game.coins.find((c) => c.id === HUMAN)!;
  const pos = me.tokens[HUMAN];
  const holders = game.players.filter((p) => p.id !== HUMAN && p.tokens[HUMAN]).length;
  const left = Math.max(0, C.dumpThreshold - creatorSoldShare(game, coin));
  const wait = (last: number, cooldown: number) => Math.max(0, last + cooldown - game.t);
  const partnerWait = wait(coin.lastPartner, H.partnerCooldown);
  const postWait = wait(coin.lastPost, H.post.cooldown);
  const rumorWait = wait(coin.lastRumor, H.rumor.cooldown);
  return (
    <>
      <section className="quote">
        <div className="title">
          <div><h2>{coin.emoji} {coin.name}</h2><p>{coin.slogan || 'Sans slogan, mais avec du cœur.'}</p></div>
          <div className="now"><strong>{price(poolPrice(coin))}</strong></div>
        </div>
        <PriceChart game={game} item={coin} current={poolPrice(coin)} label={coin.name} />
        <dl className="facts">
          <div><dt>Hype</dt><dd>{Math.round(coin.hype)}</dd></div>
          <div><dt>Bots acheteurs</dt><dd>{holders}</dd></div>
          <div><dt>Dans la réserve</dt><dd>{euros(realEuros(coin))}</dd></div>
        </dl>
        <TradePanel cash={me.cash} value={pos ? quoteCoinSell(coin, pos.qty) : 0} cost={pos?.cost ?? 0} disabled={frozen}
          onBuy={(e) => act({ type: 'buyCoin', coin: HUMAN, euros: e })}
          onSell={(fraction) => act({ type: 'sellCoin', coin: HUMAN, fraction })}
          sellNote={(f) => (wouldDump(game, coin, f) ? `+${S.dump} suspicion` : null)} />
        {pos && <p className="quiet">Tu peux encore vendre {Math.round(left * 100)} % de tes jetons sans alerter la banque. Le compteur se vide en {lasts(C.dumpWindow)}.</p>}
      </section>
      <section>
        <h2>Faire monter la hype</h2>
        <ul className="deals">
          <li><button disabled={frozen || postWait > 0} onClick={() => act({ type: 'post' })}>
            <span><b>Publier un post</b><small>Hype +{H.post.hype}, réputation +{H.post.reputation}</small></span><em>{postWait ? lasts(postWait) : 'Gratuit'}</em></button></li>
          {H.partners.map((d, tier) => {
            const locked = me.reputation < d.minReputation;
            return <li key={d.name}><button disabled={frozen || locked || partnerWait > 0 || me.cash < d.cost} onClick={() => act({ type: 'partner', tier })}>
              <span><b>{d.name}</b><small>{locked ? `Réputation ${d.minReputation} requise, tu as ${Math.round(me.reputation)}` : `Partenariat, hype +${d.hype}`}</small></span><em>{!locked && partnerWait ? lasts(partnerWait) : euros(d.cost)}</em></button></li>;
          })}
          <li><button className="shady" disabled={frozen || rumorWait > 0} onClick={() => act({ type: 'rumor' })}>
            <span><b>Lancer une fausse rumeur</b><small>Hype +{H.rumor.hype}, réputation {P.rumor}</small></span><em>{rumorWait ? lasts(rumorWait) : `+${S.rumor} suspicion`}</em></button></li>
        </ul>
      </section>
    </>
  );
}
