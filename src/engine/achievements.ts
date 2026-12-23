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
  { id: 'douze-business', name: 'Le maire t’appelle « chef »', text: 'Posséder 12 business à la fois.', test: (_, p) => p.sites.length >= 12 },
  { id: 'premiere-amelioration', name: 'Travaux finis', text: 'Améliorer un business.', test: (_, p) => p.stats.upgraded >= 1 },
  { id: 'niveau-max', name: 'Plus rien à visser', text: 'Pousser un business au niveau maximum.', test: (_, p) => p.sites.some((x) => x.level >= 3) },
  { id: 'baron', name: 'Baron de la broche', text: 'Posséder 3 kebabs.', test: (_, p) => countOf(p, 'kebab') >= 3 },
  { id: 'ferme', name: 'Chauffage gratuit', text: 'Ouvrir une ferme de minage.', test: (_, p) => p.sites.some((x) => x.id === 'farm') },
  { id: 'club', name: 'Sur la liste', text: 'Ouvrir une boîte de nuit.', test: (_, p) => p.sites.some((x) => x.id === 'club') },
  { id: 'casino', name: 'La maison gagne', text: 'Ouvrir un casino en ligne.', test: (_, p) => p.sites.some((x) => x.id === 'casino') },
  { id: 'coin', name: 'Fondateur visionnaire', text: 'Lancer ton coin.', test: (s) => s.coins.some((c) => c.id === HUMAN) },
  { id: 'coin-populaire', name: 'Ils sont tous dedans', text: 'Avoir 5 bots acheteurs de ton coin en même temps.', test: (s) => s.players.filter((p) => p.bot && p.tokens[HUMAN]).length >= 5 },
  { id: 'hype', name: 'Tendance numéro 1', text: 'Atteindre 95 de hype.', test: (s) => s.coins.some((c) => c.id === HUMAN && c.hype >= 95) },
  { id: 'dump', name: 'Parti sans laisser d’adresse', text: 'Vendre tes jetons d’un coup.', test: (_, p) => p.stats.dumps >= 1 },
  { id: 'cinquante-trades', name: 'Pouce musclé', text: 'Faire 50 achats ou ventes de crypto dans une partie.', test: (_, p) => p.stats.trades >= 50 },
  { id: 'gros-coup', name: 'Du flair', text: 'Gagner 1000 € en un seul coup.', test: (_, p) => (p.best?.gain ?? 0) >= 1000 },
  { id: 'bug', name: 'Ce n’est pas un bug', text: 'Exploiter un bug.', test: (_, p) => p.stats.bugs >= 1 },
  { id: 'cinq-bugs', name: 'Dresseur de bugs', text: 'Exploiter 5 bugs dans une partie.', test: (_, p) => p.stats.bugs >= 5 },
  { id: 'piege', name: 'Il vouvoyait, pourtant', text: 'Tomber dans un piège de la banque.', test: (_, p) => p.stats.traps >= 1 },
  { id: 'braquage', name: 'Serrurier amateur', text: 'Réussir un braquage.', test: (_, p) => p.stats.robs >= 1 },
  { id: 'braquage-rate', name: 'Mauvaise porte', text: 'Rater un braquage.', test: (_, p) => p.stats.robFails >= 1 },
  { id: 'gel', name: 'Il fait froid ici', text: 'Avoir un compte gelé.', test: (_, p) => p.stats.freezes >= 1 },
  { id: 'reputation', name: 'Gendre idéal', text: 'Atteindre 100 de réputation.', test: (_, p) => p.reputation >= 100 },
  { id: 'coffre-10k', name: 'Le coffre grince', text: 'Mettre 10 000 € à l’abri.', test: (_, p) => p.vault >= 10_000 },
  { id: 'coffre-50k', name: 'Il faut un deuxième coffre', text: 'Mettre 50 000 € à l’abri.', test: (_, p) => p.vault >= 50_000 },
  { id: 'fortune-250k', name: 'Erreur en ta faveur', text: 'Atteindre 250 000 € de patrimoine.', test: (s, p) => s.mode !== 'rapide' && worth(s, p) >= 250_000 },
  { id: 'dix-choix', name: 'Décideur', text: 'Répondre à 10 événements dans une partie.', test: (_, p) => p.stats.choices >= 10 },
  { id: 'dix-missions', name: 'Employé du mois', text: 'Réussir 10 missions dans une partie.', test: (_, p) => p.stats.missions >= 10 },
  { id: 'victoire', name: 'Braqueur de statistiques', text: 'Finir premier d’une partie.', test: won },
  { id: 'victoire-propre', name: 'Saint patron du livret A', text: 'Finir premier sans aucune action louche.', test: (s, p) => won(s, p) && shady(p) === 0 },
  { id: 'semaine', name: 'Sept jours plus tard', text: 'Terminer une partie Semaine avec de l’argent au coffre.', test: (s, p) => s.finished && s.mode === 'semaine' && p.vault > 0 },
  { id: 'palier-5', name: 'Client à surveiller', text: 'Atteindre le palier 5 du mode infini.', test: (s) => (s.control?.stage ?? 0) >= 5 },
  { id: 'palier-10', name: 'La banque, c’est toi', text: 'Atteindre le palier 10 du mode infini.', test: (s) => (s.control?.stage ?? 0) >= 10 },
  { id: 'boulots', name: 'Intérimaire de choc', text: 'Finir 25 petits boulots dans une partie.', test: (_, p) => p.stats.jobs >= 25 },
  { id: 'boulots-100', name: 'Bourreau de travail', text: 'Finir 100 petits boulots dans une partie.', test: (_, p) => p.stats.jobs >= 100 },
  { id: 'rue', name: 'Maire officieux', text: 'Récolter 300 pourboires dans la rue.', test: (_, p) => p.stats.tips >= 300 },
  { id: 'rue-2000', name: 'Pouce en feu', text: 'Récolter 2000 pourboires dans la rue.', test: (_, p) => p.stats.tips >= 2000 },
  { id: 'duel', name: 'Gant jeté', text: 'Gagner un duel contre un bot.', test: (_, p) => p.stats.duels >= 1 },
  { id: 'dix-duels', name: 'Terreur du quartier', text: 'Gagner 10 duels dans une partie.', test: (_, p) => p.stats.duels >= 10 },
  { id: 'niveau-10', name: 'Personne à connaître', text: 'Atteindre le niveau 10.', test: (s, p) => s.mode !== 'rapide' && levelOf(s, p) >= 10 },
  { id: 'niveau-20', name: 'Légende locale', text: 'Atteindre le niveau 20.', test: (s, p) => s.mode !== 'rapide' && levelOf(s, p) >= 20 },
  { id: 'collection', name: 'Collectionneur', text: 'Compléter une collection.', test: (_, p) => fullSets(p) >= 1 },
  { id: 'toutes-collections', name: 'Brocanteur suprême', text: 'Compléter les six collections.', test: (_, p) => fullSets(p) >= 6 },
];

export const unlocked = (s: GameState): string[] => ACHIEVEMENTS.filter((a) => a.test(s, s.players[HUMAN])).map((a) => a.id);
