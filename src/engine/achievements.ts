import { estateCount } from './estate';
import { PROPERTIES } from './estateContent';
import { fullSets } from './items';
import { levelOf } from './levels';
import { countOf, ranking, worth } from './selectors';
import { HUMAN } from './state';
import type { GameState, Player } from './types';

export interface Achievement { id: string; name: string; text: string; test: (s: GameState, p: Player) => boolean }

const rank = (s: GameState) => ranking(s).findIndex((p) => p.id === HUMAN) + 1;
const won = (s: GameState, p: Player) => s.finished && s.total !== null && p.vault > 0 && rank(s) === 1;
const shady = (p: Player) => p.stats.bugs + p.stats.traps + p.stats.rumors + p.stats.dumps + p.stats.robs + p.stats.robFails;

/** Conservés d'une partie à l'autre par l'interface. Chaque test se lit sur l'état seul. */
export const ACHIEVEMENTS: Achievement[] = [
  { id: 'premier-business', name: 'Petit patron', text: 'Ouvrir ton premier business.', test: (_, p) => p.sites.length >= 1 },
  { id: 'cinq-business', name: 'Zone commerciale', text: 'Posséder 5 business à la fois.', test: (_, p) => p.sites.length >= 5 },
  { id: 'douze-business', name: 'Promoteur', text: 'Posséder 12 business à la fois.', test: (_, p) => p.sites.length >= 12 },
  { id: 'premiere-amelioration', name: 'Premiers travaux', text: 'Améliorer un business.', test: (_, p) => p.stats.upgraded >= 1 },
  { id: 'niveau-max', name: 'Au maximum', text: 'Pousser un business au niveau maximum.', test: (_, p) => p.sites.some((x) => x.level >= 3) },
  { id: 'baron', name: 'Trois kebabs', text: 'Posséder 3 kebabs.', test: (_, p) => countOf(p, 'kebab') >= 3 },
  { id: 'ferme', name: 'Mineur', text: 'Ouvrir une ferme de minage.', test: (_, p) => p.sites.some((x) => x.id === 'farm') },
  { id: 'club', name: 'Patron de nuit', text: 'Ouvrir une boîte de nuit.', test: (_, p) => p.sites.some((x) => x.id === 'club') },
  { id: 'casino', name: 'Patron de casino', text: 'Ouvrir un casino en ligne.', test: (_, p) => p.sites.some((x) => x.id === 'casino') },
  { id: 'coin', name: 'Fondateur', text: 'Lancer ton coin.', test: (s) => s.coins.some((c) => c.id === HUMAN) },
  { id: 'coin-populaire', name: 'Coin suivi', text: 'Avoir 5 bots acheteurs de ton coin en même temps.', test: (s) => s.players.filter((p) => p.bot && p.tokens[HUMAN]).length >= 5 },
  { id: 'hype', name: 'En tendance', text: 'Atteindre 95 de hype.', test: (s) => s.coins.some((c) => c.id === HUMAN && c.hype >= 95) },
  { id: 'dump', name: 'Parti avec la caisse', text: 'Vendre tes jetons d’un coup.', test: (_, p) => p.stats.dumps >= 1 },
  { id: 'cinquante-trades', name: 'Trader', text: 'Faire 50 achats ou ventes de crypto dans une partie.', test: (_, p) => p.stats.trades >= 50 },
  { id: 'gros-coup', name: 'Gros coup', text: 'Gagner 1000 € en un seul coup.', test: (_, p) => (p.best?.gain ?? 0) >= 1000 },
  { id: 'bug', name: 'Premier bug', text: 'Exploiter un bug.', test: (_, p) => p.stats.bugs >= 1 },
  { id: 'cinq-bugs', name: 'Chasseur de bugs', text: 'Exploiter 5 bugs dans une partie.', test: (_, p) => p.stats.bugs >= 5 },
  { id: 'piege', name: 'Piégé', text: 'Tomber dans un piège de la banque.', test: (_, p) => p.stats.traps >= 1 },
  { id: 'braquage', name: 'Braqueur', text: 'Réussir un braquage.', test: (_, p) => p.stats.robs >= 1 },
  { id: 'braquage-rate', name: 'Mauvaise porte', text: 'Rater un braquage.', test: (_, p) => p.stats.robFails >= 1 },
  { id: 'gel', name: 'Compte gelé', text: 'Avoir un compte gelé.', test: (_, p) => p.stats.freezes >= 1 },
  { id: 'reputation', name: 'Irréprochable', text: 'Atteindre 100 de réputation.', test: (_, p) => p.reputation >= 100 },
  { id: 'coffre-10k', name: 'Coffre garni', text: 'Mettre 10 000 € à l’abri.', test: (_, p) => p.vault >= 10_000 },
  { id: 'coffre-50k', name: 'Gros coffre', text: 'Mettre 50 000 € à l’abri.', test: (_, p) => p.vault >= 50_000 },
  { id: 'fortune-250k', name: 'Quart de million', text: 'Atteindre 250 000 € de patrimoine.', test: (s, p) => s.mode !== 'rapide' && worth(s, p) >= 250_000 },
  { id: 'dix-choix', name: 'Décideur', text: 'Répondre à 10 événements dans une partie.', test: (_, p) => p.stats.choices >= 10 },
  { id: 'dix-missions', name: 'Dix missions', text: 'Réussir 10 missions dans une partie.', test: (_, p) => p.stats.missions >= 10 },
  { id: 'victoire', name: 'Premier', text: 'Finir premier d’une partie.', test: won },
  { id: 'victoire-propre', name: 'Premier sans tricher', text: 'Finir premier sans aucune action louche.', test: (s, p) => won(s, p) && shady(p) === 0 },
  { id: 'semaine', name: 'Semaine terminée', text: 'Terminer une partie Semaine avec de l’argent au coffre.', test: (s, p) => s.finished && s.mode === 'semaine' && p.vault > 0 },
  { id: 'palier-5', name: 'Palier 5', text: 'Atteindre le palier 5 du mode infini.', test: (s) => (s.control?.stage ?? 0) >= 5 },
  { id: 'palier-10', name: 'Palier 10', text: 'Atteindre le palier 10 du mode infini.', test: (s) => (s.control?.stage ?? 0) >= 10 },
  { id: 'boulots', name: 'Intérimaire', text: 'Finir 25 petits boulots dans une partie.', test: (_, p) => p.stats.jobs >= 25 },
  { id: 'boulots-100', name: 'Bourreau de travail', text: 'Finir 100 petits boulots dans une partie.', test: (_, p) => p.stats.jobs >= 100 },
  { id: 'rue', name: 'Commerçant', text: 'Récolter 300 pourboires dans la rue.', test: (_, p) => p.stats.tips >= 300 },
  { id: 'rue-2000', name: 'Rue commerçante', text: 'Récolter 2000 pourboires dans la rue.', test: (_, p) => p.stats.tips >= 2000 },
  { id: 'duel', name: 'Premier duel', text: 'Gagner un duel contre un bot.', test: (_, p) => p.stats.duels >= 1 },
  { id: 'dix-duels', name: 'Dix duels', text: 'Gagner 10 duels dans une partie.', test: (_, p) => p.stats.duels >= 10 },
  { id: 'niveau-10', name: 'Niveau 10', text: 'Atteindre le niveau 10.', test: (s, p) => s.mode !== 'rapide' && levelOf(s, p) >= 10 },
  { id: 'niveau-20', name: 'Niveau 20', text: 'Atteindre le niveau 20.', test: (s, p) => s.mode !== 'rapide' && levelOf(s, p) >= 20 },
  { id: 'collection', name: 'Collectionneur', text: 'Compléter une collection.', test: (_, p) => fullSets(p) >= 1 },
  { id: 'toutes-collections', name: 'Six collections', text: 'Compléter les six collections.', test: (_, p) => fullSets(p) >= 6 },
  { id: 'infernal', name: 'Infernal', text: 'Ouvrir la difficulté infernale sur un boulot.', test: (_, p) => Object.values(p.tiers).some((t) => t === 3) },
  { id: 'casino-perdu', name: 'Interdit de casino', text: 'Perdre 500 € au casino.', test: (_, p) => p.stats.casinoNet <= -500 },
  { id: 'societe', name: 'Chef d’entreprise', text: 'Créer une société.', test: (_, p) => p.stats.founded >= 1 },
  { id: 'cinq-societes', name: 'Groupe', text: 'Posséder 5 sociétés à la fois.', test: (_, p) => p.companies.length >= 5 },
  { id: 'dix-societes', name: 'Conglomérat', text: 'Posséder 10 sociétés à la fois.', test: (_, p) => p.companies.length >= 10 },
  { id: 'niveau-25', name: 'Grande entreprise', text: 'Amener une société au niveau 25.', test: (_, p) => p.companies.some((c) => c.level >= 25) },
  { id: 'niveau-60', name: 'Multinationale', text: 'Amener une société au niveau 60.', test: (_, p) => p.companies.some((c) => c.level >= 60) },
  { id: 'bourse', name: 'Première cotation', text: 'Faire entrer une société en bourse.', test: (_, p) => p.companies.some((c) => c.listed) },
  { id: 'banque-10', name: 'Actionnaire', text: 'Posséder 10 % de la banque.', test: (s) => s.bank.percent >= 10 },
  { id: 'banque-50', name: 'Majorité', text: 'Posséder 50 % de la banque.', test: (s) => s.bank.percent >= 50 },
  { id: 'banque-100', name: 'Propriétaire de la banque', text: 'Racheter toute la banque.', test: (s) => s.bank.percent >= 100 },
  { id: 'proprio', name: 'Propriétaire', text: 'Acheter un bien immobilier.', test: (_, p) => estateCount(p) >= 1 },
  { id: 'renove', name: 'Tout refait', text: 'Installer toutes les améliorations d’un bien.', test: (_, p) => PROPERTIES.some((x) => p.estate[x.id]?.length === x.upgrades.length) },
  { id: 'dix-biens', name: 'Rentier', text: 'Posséder 10 biens.', test: (_, p) => estateCount(p) >= 10 },
  { id: 'vingt-biens', name: 'Jusqu’à la Lune', text: 'Posséder les 20 biens.', test: (_, p) => estateCount(p) >= PROPERTIES.length },
  { id: 'gerant', name: 'Bon gérant', text: 'Régler 30 stocks ou pannes dans une partie.', test: (_, p) => (p.stats.managed ?? 0) >= 30 },
  { id: 'contrats', name: 'Sens des affaires', text: 'Réussir 10 opérations dans tes sociétés.', test: (_, p) => (p.stats.contracts ?? 0) >= 10 },
];

export const unlocked = (s: GameState): string[] => ACHIEVEMENTS.filter((a) => a.test(s, s.players[HUMAN])).map((a) => a.id);
