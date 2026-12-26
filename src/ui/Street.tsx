import { useCallback, useEffect, useRef, useState } from 'react';
import { clock, HUMAN, tipValue, type Action, type BusinessId, type GameState, type Outcome } from '../engine';
import { Face } from './Face';
import { euros } from './format';
import { BusinessArt } from './icons';
import { calm, roll, useLoop } from './jeux/outils';

type Kind = 'client' | 'presse' | 'vip' | 'voleur' | 'agent' | 'rival';
interface Walker { id: number; kind: Kind; x: number; dir: 1 | -1; speed: number; row: number; look: number; rival: number; line: string; until: number }
interface Pop { id: number; x: number; row: number; text: string; bad?: boolean }

const LOT = 124;
const SKIN = ['#ffd9b8', '#e8b088', '#b97a50', '#7a4a2e'];
const CLOTH = ['#e23d32', '#1467d6', '#0a8f7a', '#f7b916', '#ff8fc0', '#6b4fa8', '#ff7a2e'];
const LINES = ['C’est ouvert ?', 'Je suis pressé là', 'Vous prenez la carte ?', 'C’est où la gare ?', 'Encore en travaux…', 'Il reste des kebabs ?', 'On mange quoi ?', 'Salut chef', 'C’est cher ici', 'Je repasse demain'];
const TAUNTS = ['Pas mal, ta rue.', 'Je suis devant toi au classement.', 'Je fais juste un tour.', 'T’as combien au coffre ?', 'On se fait un duel ?'];
const WALL: Record<BusinessId, [string, string, string]> = {
  atm: ['#f3d27a', '#5a2355', 'BILLETS'], laundry: ['#b9d3f7', '#2b5fa8', 'LAVERIE'], kebab: ['#f4a58f', '#a8321f', 'KEBAB'], truck: ['#8fd6c8', '#076b5b', 'FOOD'],
  gym: ['#f79fb6', '#9c1f45', 'MUSCU'], farm: ['#a9dfe6', '#a92f2a', 'MINAGE'], club: ['#4a2a86', '#ff2f92', 'LE CLUB'], casino: ['#157a62', '#f7b916', 'CASINO'],
};

function Facade({ id, level }: { id: BusinessId; level: number }) {
  const [wall, trim, sign] = WALL[id];
  const top = 34 - level * 9;
  return (
    <svg viewBox="0 0 124 176" aria-hidden="true">
      <path d={`M8 ${top + 8}h108v168H8z`} fill={wall} /><path d={`M98 ${top + 8}h18v168H98z`} fill="#0002" /><path d={`M3 ${top}h118v10H3z`} fill={trim} />
      {Array.from({ length: 3 }, (_, i) => <g key={i}><rect x={18 + i * 32} y={top + 18} width="22" height={18 + level * 4} rx="2" fill="#2b0c2999" /><rect className="lit" x={20 + i * 32} y={top + 20} width="18" height={14 + level * 4} rx="1" fill="#ffe9ad" /></g>)}
      <rect x="8" y="80" width="108" height="20" fill={trim} /><text x="62" y="95.5" fontSize="15" fontWeight="800" textAnchor="middle" fill="#fff">{sign}</text>
      <path d="M8 100h108l5 15H3z" fill="#fff" />{[0, 1, 2, 3].map((i) => <path key={i} d={`M${10 + i * 29} 100h14l${-3 + i * 1.5} 15h-15z`} fill={trim} />)}
      <rect x="16" y="121" width="54" height="40" rx="3" fill="#2b0c29" /><g transform="translate(23 121) scale(.526)"><BusinessArt id={id} /></g>
      <rect x="80" y="120" width="28" height="56" rx="3" fill={trim} /><rect x="84" y="125" width="20" height="26" rx="2" fill="#bfe9ee" /><circle cx="103" cy="156" r="2.5" fill="#fff" />
      {Array.from({ length: level }, (_, i) => <path key={i} d="M0-7l2 5 5 .4-4 3.5 1.3 5L0 4l-4.3 2.9 1.3-5-4-3.5 5-.4z" transform={`translate(${46 + i * 16} ${top - 7})`} fill="#f7b916" />)}
    </svg>
  );
}

function Site({ share }: { share: number }) {
  return (
    <svg viewBox="0 0 124 176" aria-hidden="true">
      <path d="M12 176V78h100v98" fill="none" stroke="#b97a3c" strokeWidth="5" /><path d="M12 126h100M12 78l100 48M112 78L12 126M62 78v98" stroke="#b97a3c" strokeWidth="3" />
      <path d="M20 14v64M20 14h84M20 24l12-10M88 14v26" stroke="#f7b916" strokeWidth="6" fill="none" /><rect x="78" y="40" width="20" height="13" fill="#a8482a" />
      <rect x="6" y="142" width="112" height="34" fill="#f7b916" />{[0, 1, 2, 3].map((i) => <path key={i} d={`M${10 + i * 30} 176l16-34h12l-16 34z`} fill="#2b0c29" />)}
      <rect x="22" y="104" width="80" height="13" rx="6.5" fill="#fff" /><rect x="24" y="106" width={Math.max(4, 76 * share)} height="9" rx="4.5" fill="#0a8f7a" />
    </svg>
  );
}

function Person({ w }: { w: Walker }) {
  const skin = SKIN[w.look % 4]; const cloth = w.kind === 'agent' ? '#3a3f52' : w.kind === 'voleur' ? '#14051f' : w.kind === 'vip' ? '#f7b916' : CLOTH[w.look % 7];
  return (
    <svg viewBox="0 0 44 78" aria-hidden="true" style={{ transform: `scaleX(${w.dir})` }}>
      <ellipse cx="22" cy="75" rx="15" ry="3" fill="#0003" />
      <g className="legs" stroke={w.kind === 'agent' ? '#23273a' : '#2b0c29'} strokeWidth="7" strokeLinecap="round"><path d="M18 52v19" /><path d="M26 52v19" /></g>
      <path d="M10 34c0-9 5-12 12-12s12 3 12 12v22H10z" fill={cloth} /><path d="M27 23c5 1 7 5 7 11v22h-7z" fill="#0002" />
      {w.kind === 'agent' && <><path d="M20 24l3 5 3-5-3-2z" fill="#fff" /><path d="M22 29h3l1 11-3 3-2-3z" fill="#e23d32" /><rect x="29" y="46" width="14" height="11" rx="2" fill="#7a4a2e" /></>}
      <circle cx="22" cy="13" r="10.5" fill={skin} />
      {w.kind === 'voleur' ? <><path d="M12 10h21v6H12z" fill="#14051f" /><path d="M18 13h3M26 13h3" stroke="#fff" strokeWidth="2.5" /><path d="M11 8c1-8 20-8 22 0z" fill="#14051f" /><path d="M36 38c8 0 8 16 0 17s-9-15 0-17z" fill="#b97a3c" /></>
        : <><circle cx="25" cy="13" r="1.7" fill="#14051f" /><circle cx="30" cy="13" r="1.7" fill="#14051f" /><path d="M25 18q3 2 5 0" stroke="#14051f" strokeWidth="1.5" fill="none" />
          {w.kind === 'vip' ? <path d="M12 5l3-7 5 4 3-6 4 6 5-3 0 7z" fill="#ffd55c" stroke="#dd9200" /> : w.look % 3 === 0 ? <path d="M11 12C9 0 34-2 33 9c-7-2-14-3-18 0z" fill="#2b0c29" /> : w.look % 3 === 1 ? <path d="M11 10c1-10 21-10 22 0zM31 8h8v3h-8z" fill={CLOTH[(w.look + 3) % 7]} /> : <path d="M11 24C6 4 14 1 22 1s13 5 11 9c-8-3-14 0-15 14z" fill="#8a3b1e" />}</>}
    </svg>
  );
}

/** Le casino du quartier, ouvert à tous. Celui que l'on construit est un site en ligne. */
const Hall = () => (
  <svg viewBox="0 0 138 176" aria-hidden="true"><path d="M4 40h130v136H4z" fill="#7d1a22" /><path d="M112 40h22v136h-22z" fill="#5c1118" /><path d="M0 34h138v10H0z" fill="#d9a520" /><path d="M22 34l47-30 47 30z" fill="#9b232d" /><circle cx="69" cy="22" r="7" fill="#d9a520" />
    <rect x="12" y="56" width="114" height="28" fill="#14051f" /><text x="69" y="77" fontSize="20" fontWeight="800" textAnchor="middle" fill="#ffd55c">CASINO</text>{Array.from({ length: 10 }, (_, i) => <circle key={i} cx={18 + i * 11.3} cy="89" r="2.2" fill="#ffd55c" />)}
    {[16, 34, 98, 116].map((x) => <rect key={x} x={x} y="96" width="7" height="80" fill="#e9dcc0" />)}<rect x="47" y="104" width="44" height="72" fill="#2b0c29" /><path d="M69 104v72" stroke="#d9a520" strokeWidth="2" /><circle cx="64" cy="142" r="2.5" fill="#d9a520" /><circle cx="74" cy="142" r="2.5" fill="#d9a520" /><path d="M40 170h58v6H40z" fill="#c22b22" /></svg>
);

let uid = 1;

interface Props { game: GameState; quiet: (a: Action) => Outcome | null; say: (text: string) => void; paused: boolean; casino: () => void; /** Début guidé : passants faciles, un seul terrain, pas de casino. */ guide?: { tap: (x: number, y: number) => void; build?: { price: string; run: () => void }; share?: number; hint: boolean } }

/** La rue du joueur : ses business, ses chantiers et des passants à attraper. Toujours en mouvement. */
export function Street({ game, quiet, say, paused, casino, guide }: Props) {
  const me = game.players[HUMAN];
  const box = useRef<HTMLDivElement>(null);
  const [walkers, setWalkers] = useState<Walker[]>([]);
  const [pops, setPops] = useState<Pop[]>([]);
  const [combo, setCombo] = useState(1);
  const nodes = useRef(new Map<number, HTMLButtonElement>());
  const live = useRef<Walker[]>([]);
  const next = useRef(0.2);
  const now = useRef(0);
  const lastTap = useRef(-9);
  const pending = useRef({ tips: 0, vips: 0 });
  const still = useRef(calm());

  // Au plus 14 façades : les mieux équipées d'abord.
  const sites = me.sites.map((x, i) => ({ ...x, i })).sort((a, b) => b.level - a.level || a.i - b.i).slice(0, 14).sort((a, b) => a.i - b.i);
  const works = me.works.filter((w) => w.site === null);
  const lots = guide ? Math.max(1, sites.length + works.length) : Math.max(2, sites.length + works.length + 1);
  const width = (lots + 1) * LOT + 34;
  const hour = clock(game, game.t).hour;
  const sky = hour < 7 || hour >= 21 ? 'nuit' : hour < 9 ? 'aube' : hour >= 18 ? 'soir' : 'jour';
  const value = tipValue(game, me);

  const flush = useCallback(() => {
    const { tips, vips } = pending.current;
    if (!tips && !vips) return;
    pending.current = { tips: 0, vips: 0 };
    const r = quiet({ type: 'street', tips, vips });
    if (r?.ok && r.message) say(r.message);
  }, [quiet, say]);
  useEffect(() => { const id = setInterval(flush, 2500); return () => { clearInterval(id); flush(); }; }, [flush]);

  useLoop((dt, t) => {
    if (paused) return;
    now.current += dt;
    const el = box.current;
    if (!el) return;
    const seen = el.clientWidth; const from = el.scrollLeft;
    let list = live.current;
    if (now.current > next.current && list.length < 9) {
      next.current = now.current + 0.5 + Math.random() * 0.8;
      const r = Math.random();
      const kind: Kind = guide ? 'client' : r < 0.6 ? 'client' : r < 0.72 ? 'presse' : r < 0.8 ? 'vip' : r < 0.88 ? 'voleur' : r < 0.96 ? 'agent' : 'rival';
      const dir = Math.random() < 0.5 ? 1 : -1;
      const speed = (kind === 'presse' || kind === 'voleur' ? 105 : kind === 'vip' ? 70 : 34 + Math.random() * 26);
      const bots = game.players.filter((p) => p.bot);
      const w: Walker = {
        id: uid++, kind, dir, speed, row: roll(3), look: roll(84), rival: bots[roll(bots.length)].id,
        x: still.current ? from + 20 + Math.random() * (seen - 70) : dir > 0 ? from - 46 : from + seen + 4,
        line: kind === 'client' && Math.random() < 0.2 ? LINES[roll(LINES.length)] : '', until: now.current + 5,
      };
      list = [...list, w];
    }
    const kept = list.filter((w) => {
      if (still.current) return now.current < w.until;
      w.x += w.dir * w.speed * dt;
      return w.x > from - 120 && w.x < from + seen + 120;
    });
    if (!still.current) for (const w of kept) { const n = nodes.current.get(w.id); if (n) n.style.transform = `translateX(${w.x}px)`; }
    if (kept.length !== live.current.length || kept.some((w, i) => w !== live.current[i])) { live.current = kept; setWalkers(kept); }
    if (combo > 1 && now.current - lastTap.current > 3) setCombo(1);
    void t;
  });

  const pop = (w: Walker, text: string, bad = false) => {
    const p = { id: uid++, x: w.x, row: w.row, text, bad };
    setPops((x) => [...x.slice(-7), p]);
    setTimeout(() => setPops((x) => x.filter((y) => y.id !== p.id)), 1100);
  };
  const tap = (w: Walker, at?: { clientX: number; clientY: number }) => {
    if (!live.current.includes(w) || (guide && !guide.hint)) return;
    live.current = live.current.filter((x) => x !== w);
    setWalkers(live.current);
    if (guide) { const b = nodes.current.get(w.id)?.getBoundingClientRect(); guide.tap(at?.clientX || (b?.left ?? 0) + 20, at?.clientY || (b?.top ?? 0) + 20); return; }
    if (w.kind === 'agent') { setCombo(1); lastTap.current = -9; pop(w, 'Papiers !', true); return; }
    if (w.kind === 'rival') { say(`${game.players[w.rival].name} : « ${TAUNTS[roll(TAUNTS.length)]} »`); }
    const units = (w.kind === 'presse' ? 3 : w.kind === 'voleur' ? 4 : w.kind === 'vip' ? 5 : w.kind === 'rival' ? 2 : 1) * Math.min(3, 1 + Math.floor((combo - 1) / 5));
    pending.current.tips += units;
    if (w.kind === 'vip') pending.current.vips++;
    lastTap.current = now.current;
    setCombo(combo + 1);
    const gain = value * units;
    pop(w, `+${gain >= 10 ? euros(gain) : `${gain.toFixed(1).replace('.', ',')} €`}`);
  };

  const label: Record<Kind, string> = { client: 'Client', presse: 'Client pressé', vip: 'Client important', voleur: 'Voleur', agent: 'Inspecteur, à éviter', rival: 'Rival' };
  return (
    <div className={`street ${sky} ${guide ? 'guide' : ''}`}>
      <div className="strip" ref={box}>
        <div className="world" style={{ width: `max(100%, ${width}px)` }}>
          <div className="hills" aria-hidden="true" />
          <div className="row">
            {/* Toujours en tête : les constructions ne doivent pas le pousser hors de l’écran. */}
            {!guide && <button className="lot hall" onClick={casino} aria-label="Entrer au casino"><Hall /></button>}
            {sites.map((x) => <div key={x.i} className="lot"><Facade id={x.id} level={x.level} /></div>)}
            {works.map((w, i) => <div key={`w${i}`} className="lot"><Site share={guide?.share ?? (game.t - w.startsAt) / Math.max(1, w.endsAt - w.startsAt)} /></div>)}
            {guide?.build ? <button className="lot vide build" onClick={guide.build.run}><span>Distributeur<b>{guide.build.price}</b></span></button> : Array.from({ length: lots - sites.length - works.length }, (_, i) => <div key={`v${i}`} className="lot vide"><span>À construire</span></div>)}
          </div>
          <div className="walk" aria-hidden="true" />
          {walkers.map((w) => (
            <button key={w.id} ref={(n) => { if (n) nodes.current.set(w.id, n); else nodes.current.delete(w.id); }} className={`walker r${w.row} ${w.kind} ${guide?.hint ? 'hint' : ''}`} style={{ transform: `translateX(${w.x}px)` }}
              onPointerDown={(e) => tap(w, e)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && tap(w)} aria-label={label[w.kind]}>
              {w.line && <q>{w.line}</q>}
              {w.kind === 'rival' && <span className="tag"><Face id={w.rival} /></span>}
              <Person w={w} />
            </button>
          ))}
          {pops.map((p) => <b key={p.id} className={`pop r${p.row} ${p.bad ? 'bad' : ''}`} style={{ left: p.x }}>{p.text}</b>)}
        </div>
      </div>
      {combo > 2 && <p className="combo">Série {combo - 1}{combo > 5 && <b> ×{Math.min(3, 1 + Math.floor((combo - 1) / 5))}</b>}</p>}
    </div>
  );
}
