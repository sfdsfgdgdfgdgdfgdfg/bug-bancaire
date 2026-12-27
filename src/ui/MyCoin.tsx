import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { rules } from '../config/balance';
import { BOT_COINS, creatorSoldShare, crowdAppetite, HUMAN, launchPrice, poolPrice, QUESTIONS, quoteCoinSell, THEMES, freshness, hints, wouldDump, type Action, type Coin, type GameState, type Outcome } from '../engine';
import { PriceChart } from './Chart';
import { AdOffer } from './Ads';
import { Direct } from './Direct';
import { euros, price, span } from './format';
import { TradePanel } from './TradePanel';

const EMOJIS = ['🐸', '🥐', '🐙', '🦄', '🧦', '🚽', '🍟', '🐐', '👽', '💅', '🧻', '🌭'];

interface Props { game: GameState; act: (a: Action) => boolean; quiet: (a: Action) => Outcome | null; frozen: boolean }

export function MyCoin({ game, act, frozen, quiet }: Props) {
  const coin = game.coins.find((c) => c.id === HUMAN);
  return coin ? <Dashboard game={game} act={act} frozen={frozen} quiet={quiet} /> : <Creator game={game} act={act} frozen={frozen} />;
}

function Creator({ game, act, frozen }: { game: GameState; act: (a: Action) => boolean; frozen: boolean }) {
  const me = game.players[HUMAN];
  const cost = launchPrice(game, me);
  const again = me.stats.coinsClosed ?? 0;
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('🐸');
  const [slogan, setSlogan] = useState('');
  const poor = me.cash < cost;
  return (
    <section>
      <div className="token"><span>{emoji}</span><div><h2>{name || 'Ton coin'}</h2><p>{slogan || 'Slogan'}</p></div></div>
      <form className="create" onSubmit={(e) => { e.preventDefault(); act({ type: 'launchCoin', name, emoji, slogan }); }}>
        <label htmlFor="coin-name">Nom</label>
        <input id="coin-name" maxLength={16} autoComplete="off" placeholder="Ex. GrenouilleCoin" value={name} onChange={(e) => setName(e.target.value)} />
        <fieldset><legend>Emoji</legend>
          <div className="emojis">{EMOJIS.map((x) => <label key={x}><input type="radio" name="emoji" value={x} checked={x === emoji} onChange={() => setEmoji(x)} /><span>{x}</span></label>)}</div>
        </fieldset>
        <label htmlFor="coin-slogan">Slogan</label>
        <input id="coin-slogan" maxLength={60} autoComplete="off" placeholder={`Ex. ${BOT_COINS[1].slogan}`} value={slogan} onChange={(e) => setSlogan(e.target.value)} />
        <button className="primary" disabled={frozen || poor || !name.trim()}>Lancer pour {euros(cost)}</button>
      </form>
      <p className="quiet">{poor ? `Il te manque ${euros(Math.ceil(cost - me.cash))} sur le compte.` : `${again ? 'Après une suppression, le lancement coûte plus cher et le public se méfie. ' : ''}Cette somme achète tes premiers jetons.`}</p>
    </section>
  );
}

/** Les ordres d'un battement arrivent ensemble du moteur : on les égrène pour voir vivre le marché. */
export function Orders({ coin }: { coin: Coin }) {
  const [seen, setSeen] = useState(() => coin.orders[coin.orders.length - 1]?.id ?? 0);
  const last = coin.orders[coin.orders.length - 1]?.id ?? 0;
  useEffect(() => {
    if (seen >= last) return;
    const id = setTimeout(() => setSeen(Math.max(seen + 1, last - 5)), 900 + Math.random() * 1600);
    return () => clearTimeout(id);
  }, [seen, last]);
  const shown = coin.orders.filter((o) => o.id <= seen && (!coin.dumped || o.euros < 0)).slice(-5).reverse();
  if (!shown.length) return coin.dumped ? null : <p className="quiet">Les premiers ordres arrivent.</p>;
  return <ul className="orders">{shown.map((o) => <li key={o.id}><span>{o.who}</span><b className={o.euros > 0 ? 'up' : 'down'}>{o.euros > 0 ? 'achète' : 'vend'} {euros(Math.max(1, Math.abs(o.euros)))}</b></li>)}</ul>;
}

/** Dit en clair pourquoi le public achète, attend ou vend. */
function verdict(game: GameState, coin: Coin): { title: string; advice: string; tone: string } {
  const want = crowdAppetite(game, coin);
  const gap = want - coin.crowd.euros;
  const reputation = game.players[HUMAN].reputation;
  const weak = coin.fatigue > 55 ? `Le public sature : tout rapporte ${Math.round((1 - freshness(game, coin)) * 100)} % de moins. Laisse-le souffler.` : coin.audience < 1000 ? 'Peu de gens connaissent ton coin : fais une pub ou un bon direct.' : coin.hype < 35 ? 'La hype est basse : publie, réponds, passe en direct.' : reputation < 45 ? 'Ta réputation fait hésiter : évite de tricher et réponds honnêtement.' : 'Tout est bon, garde le rythme.';
  if (coin.dumped) return { title: 'Plus personne n’achète', advice: 'Tu as tout vendu d’un coup, le public est parti pour de bon. Ni post, ni direct, ni pub ne le fera revenir.', tone: 'down' };
  if (gap > 12) return { title: `Ça achète : encore ${euros(gap)} prêts à entrer`, advice: weak, tone: 'up' };
  if (gap < -12) return { title: `Ça vend : ${euros(-gap)} veulent sortir`, advice: weak, tone: 'down' };
  return { title: 'Ça s’équilibre : autant d’achats que de ventes', advice: weak, tone: '' };
}

function Dashboard({ game, act, frozen, quiet }: Props) {
  const { coin: C, hype: H, suspicion: S, tickSeconds, reputation: P } = rules(game);
  const lasts = (ticks: number) => span(ticks * tickSeconds);
  const me = game.players[HUMAN];
  const coin = game.coins.find((c) => c.id === HUMAN)!;
  /** Numéro du direct en cours, 0 quand il n'y en a pas. */
  const [live, setLive] = useState(0);
  const [closing, setClosing] = useState(false);
  const pos = me.tokens[HUMAN];
  const holders = game.players.filter((p) => p.id !== HUMAN && p.tokens[HUMAN]).length;
  const left = Math.max(0, C.dumpThreshold - creatorSoldShare(game, coin));
  const wait = (last: number, cooldown: number) => Math.max(0, last + cooldown - game.t);
  const partnerWait = wait(coin.lastPartner, H.partnerCooldown);
  const postWait = wait(coin.lastPost, H.post.cooldown);
  const rumorWait = wait(coin.lastRumor, H.rumor.cooldown);
  const liveWait = wait(coin.lastLive, C.talk.liveCooldown);
  const v = verdict(game, coin);
  const question = QUESTIONS.find((q) => q.id === coin.question);
  const burn = Math.floor(Math.max(10, me.cash * 0.1));
  return (
    <>
      <section className="quote">
        <div className="title">
          <div><h2>{coin.emoji} {coin.name}</h2><p>{coin.slogan || 'Sans slogan'}</p></div>
          <div className="now"><strong>{price(poolPrice(coin))}</strong></div>
        </div>
        <PriceChart game={game} item={coin} current={poolPrice(coin)} label={coin.name} />
        <p className="mood"><b className={v.tone}>{v.title}</b>{v.advice}</p>
        <dl className="meters">
          {([['Public', Math.round(coin.audience).toLocaleString('fr-FR'), Math.min(100, Math.sqrt(coin.audience / 5000) * 100)], ['Hype', String(Math.round(coin.hype)), coin.hype], ['Réputation', String(Math.round(me.reputation)), me.reputation], ['Lassitude', `${Math.round(coin.fatigue)} %`, coin.fatigue]] as const).map(([n, t, w]) => <div key={n}><dt>{n}</dt><dd>{t}</dd><div className="gauge"><i style={{ width: `${w}%` }} /></div></div>)}
        </dl>
        <Orders coin={coin} />
        <p className="quiet">Le public a {euros(coin.crowd.euros)} dans ton coin{holders > 0 && `, et ${holders} rival${holders > 1 ? 's' : ''} en ${holders > 1 ? 'ont' : 'a'}`}.</p>
      </section>
      {question && !coin.dumped && (
        <section className="ask"><h2>{question.who}</h2><p>« {question.text} »</p>
          <div>{question.answers.map((_, k) => (k + coin.nextQuestionAt) % question.answers.length).map((i) => <button key={i} disabled={frozen} onClick={() => act({ type: 'answer', choice: i })}>{question.answers[i][0]}</button>)}</div></section>
      )}
      {!coin.dumped && <section>
        <h2>Que veut le public ?</h2>
        <ul className="hints">{hints(game, coin).map((x) => <li key={x.who + x.text}><b>{x.who}</b> {x.text}</li>)}</ul>
        <p className="quiet">{postWait ? `Prochain post dans ${lasts(postWait)}.` : 'Lis les commentaires, un des trois trompe. Un post à côté fait fuir des gens.'}</p>
        <div className="themes">{THEMES.map((n, i) => <button key={n} disabled={frozen || postWait > 0} onClick={() => act({ type: 'post', theme: i })}>{n}</button>)}</div>
        <button className="golive" disabled={frozen || liveWait > 0} onClick={() => setLive(1)}>{liveWait ? `Direct possible dans ${lasts(liveWait)}` : 'Passer en direct'}</button>
        <AdOffer place="direct" />
      </section>}
      {(pos || !coin.dumped) && <section>
        <h2>{coin.dumped ? 'Vendre ce qui reste' : 'Vendre et racheter'}</h2>
        <TradePanel cash={me.cash} value={pos ? quoteCoinSell(coin, pos.qty) : 0} cost={pos?.cost ?? 0} disabled={frozen} sellOnly={coin.dumped}
          onBuy={(e) => act({ type: 'buyCoin', coin: HUMAN, euros: e })}
          onSell={(fraction) => act({ type: 'sellCoin', coin: HUMAN, fraction })}
          sellNote={(f) => (wouldDump(game, coin, f) ? `+${S.dump} suspicion` : null)} />
        {pos && !coin.dumped && <p className="quiet">Encore {Math.round(left * 100)} % vendables sans alerte. Remis à zéro après {lasts(C.dumpWindow)}.</p>}
        {!coin.dumped && <button className="burn" disabled={frozen || me.cash < burn} onClick={() => act({ type: 'burn', euros: burn })}>Détruire {euros(burn)} de jetons<small>Fait monter le prix et la hype, l’argent est perdu</small></button>}
      </section>}
      {!coin.dumped && <section>
        <h2>Publicité</h2>
        <ul className="deals">
          {H.partners.map((d, tier) => {
            const locked = me.reputation < d.minReputation;
            return <li key={d.name}><button disabled={frozen || locked || partnerWait > 0 || me.cash < d.cost} onClick={() => act({ type: 'partner', tier })}>
              <span><b>{d.name}</b><small>{locked ? `Réputation ${d.minReputation} requise, tu as ${Math.round(me.reputation)}` : `Environ ${Math.round(d.audience / 100) * 100} personnes, hype +${d.hype}`}</small></span><em>{!locked && partnerWait ? lasts(partnerWait) : euros(d.cost)}</em></button></li>;
          })}
          <li><button className="shady" disabled={frozen || rumorWait > 0} onClick={() => act({ type: 'rumor' })}>
            <span><b>Fausse rumeur</b><small>Hype +{H.rumor.hype}, réputation {P.rumor}</small></span><em>{rumorWait ? lasts(rumorWait) : `+${S.rumor} suspicion`}</em></button></li>
        </ul>
      </section>}
      <section>
        {closing ? <div className="closing"><p>Supprimer {coin.name} ? Tu perds tes jetons{pos ? ` (${euros(quoteCoinSell(coin, pos.qty))})` : ''} et le public perd les siens. Réputation {C.closeReputation}. Tu pourras relancer un autre coin.</p>
          <div className="duo"><button onClick={() => setClosing(false)}>Garder</button><button className="danger" disabled={frozen} onClick={() => act({ type: 'closeCoin' })}>Supprimer</button></div></div>
          : <button className={coin.dumped ? 'primary wide' : 'link closecoin'} onClick={() => setClosing(true)}>{coin.dumped ? 'Supprimer et repartir à zéro' : 'Supprimer ce coin'}</button>}
      </section>
      {live > 0 && createPortal(<Direct key={live} ready={liveWait === 0} onAgain={() => setLive(live + 1)} emoji={coin.emoji} name={coin.name} hard={Math.min(1, coin.audience / 8000)} onClose={() => setLive(0)} onEnd={(score) => quiet({ type: 'live', score })?.message ?? ''} />, document.querySelector('.app.play') ?? document.body)}
    </>
  );
}
