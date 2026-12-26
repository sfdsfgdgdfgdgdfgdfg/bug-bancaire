import { recordMove } from './actions';
import { newPool, quoteBuy, quoteSell, type Pool } from './amm';
import { isFrozen } from './selectors';
import { pushFeed } from './state';
import type { Action, GameState, Outcome, Player } from './types';

/**
 * Coins des amis. Chacun fait vivre le sien dans sa partie ; un achat d'ami est un ordre envoyé au créateur.
 * `applyTrade` est la seule façon de passer un ordre : le créateur et ceux qui regardent retombent sur le même prix.
 */
export interface FriendTrade { /** Positif : achat en euros. Négatif : jetons vendus. */ euros: number; qty: number }
const eur = (n: number) => `${Math.round(n).toLocaleString('fr-FR')} €`;
const no = (message: string): Outcome => ({ ok: false, message });
const fine = (n: number) => Number.isFinite(n) && n > 0;

export function applyTrade(pool: Pool, t: FriendTrade): Pool {
  if (t.euros > 0) return { euros: pool.euros + t.euros, tokens: pool.tokens - quoteBuy(pool, t.euros) };
  const paid = quoteSell(pool, t.qty);
  return { euros: pool.euros - paid, tokens: pool.tokens + t.qty };
}
/** Placement maximal dans le coin d'un ami : autant que ce qu'il contient, pour qu'un riche ne fasse pas tout exploser d'un coup. */
export const friendRoom = (p: Player, key: string, pool: Pool) => Math.max(0, pool.euros - (p.shares[key]?.cost ?? 0));
export const shareKey = (owner: string, born: number) => `${owner}/${born}`;
export const friendQty = (pool: Pool, euros: number) => quoteBuy(pool, euros);

type FriendAction = Extract<Action, { type: 'buyShare' | 'sellShare' | 'friendTrade' | 'shareValues' }>;
export function friendCoinAction(s: GameState, p: Player, a: FriendAction): Outcome {
  switch (a.type) {
    case 'buyShare': {
      if (isFrozen(s, p)) return no('Ton compte est gelé.');
      if (!fine(a.euros) || !fine(a.pool.euros) || !fine(a.pool.tokens)) return no('Montant invalide.');
      if (a.euros > p.cash + 1e-6) return no('Pas assez d’argent sur le compte.');
      const room = friendRoom(p, a.key, a.pool);
      if (a.euros > room + 1e-6) return no(`Au plus ${eur(room)} de plus dans ce coin.`);
      const euros = Math.min(a.euros, p.cash);
      const old = p.shares[a.key];
      const qty = (old?.qty ?? 0) + quoteBuy(a.pool, euros);
      p.cash -= euros;
      p.stats.trades++;
      p.shares[a.key] = { name: a.name.slice(0, 24), qty, cost: (old?.cost ?? 0) + euros, value: quoteSell(applyTrade(a.pool, { euros, qty: 0 }), qty) };
      return { ok: true, tone: 'good', message: `${eur(euros)} de ${a.name} achetés.` };
    }
    case 'sellShare': {
      const own = p.shares[a.key];
      if (isFrozen(s, p)) return no('Ton compte est gelé.');
      if (!own || !(a.fraction > 0 && a.fraction <= 1)) return no('Tu n’en possèdes pas.');
      const qty = own.qty * a.fraction;
      const cost = own.cost * a.fraction;
      const paid = quoteSell(a.pool, qty);
      if (!Number.isFinite(paid)) return no('Montant invalide.');
      p.cash += paid;
      p.stats.trades++;
      p.stats.tradeGain += Math.max(0, paid - cost);
      recordMove(s, p, `Vente de ${own.name}`, paid - cost);
      if (a.fraction === 1) delete p.shares[a.key];
      else p.shares[a.key] = { ...own, qty: own.qty - qty, cost: own.cost - cost, value: Math.max(0, own.value - paid) };
      return { ok: true, tone: paid >= cost ? 'good' : 'bad', gain: paid - cost, message: `Vendu ${eur(paid)}, ${paid >= cost ? 'gain' : 'perte'} de ${eur(Math.abs(paid - cost))}.` };
    }
    case 'friendTrade': {
      // Reçu par le créateur. L'heure du serveur garantit qu'un ordre ne passe jamais deux fois.
      const c = s.coins.find((x) => x.id === p.id);
      if (!c || c.launchedAt !== a.born) return no('Ce coin n’existe plus.');
      if (a.at <= c.until) return no('Ordre déjà passé.');
      c.until = a.at;
      const buy = a.euros > 0;
      if (buy ? !Number.isFinite(a.euros) || a.euros > c.euros * 1.5 : !fine(a.qty) || a.qty > newPool().tokens * 2) return { ok: true, tone: 'info', message: '' };
      const next = applyTrade(c, { euros: a.euros, qty: a.qty });
      const euros = next.euros - c.euros;
      c.euros = next.euros;
      c.tokens = next.tokens;
      const who = a.who.slice(0, 16);
      c.orders = [...c.orders, { id: (c.orders.at(-1)?.id ?? 0) + 1, t: s.t, who, euros }].slice(-16);
      pushFeed(s, null, `${who} ${buy ? 'achète' : 'vend'} ${eur(Math.abs(euros))} de ${c.emoji} ${c.name}.`, buy ? 'good' : 'bad');
      return { ok: true, tone: buy ? 'good' : 'bad', message: `${who} ${buy ? 'achète' : 'vend'} ${eur(Math.abs(euros))} de ton coin.` };
    }
    case 'shareValues': {
      // Un coin supprimé par son créateur ne vaut plus rien.
      for (const [key, value] of Object.entries(a.values)) {
        const own = p.shares[key];
        if (!own) continue;
        if (value === null) { recordMove(s, p, `${own.name} supprimé`, -own.cost); delete p.shares[key]; } else if (Number.isFinite(value)) own.value = Math.max(0, value);
      }
      return { ok: true, tone: 'info', message: '' };
    }
  }
}
/** Valeur des coins d'amis au dernier prix reçu. */
export const sharesWorth = (p: Player) => Object.values(p.shares).reduce((n, x) => n + x.value, 0);
