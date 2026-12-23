import type { Strategy } from './types';

export const DAY_NAMES = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];

export const BOT_CAST: { name: string; avatar: string; strategy: Strategy }[] = [
  { name: 'Mamie Levier', avatar: '👵', strategy: 'mixte' },
  { name: 'Kévin du Parking', avatar: '😎', strategy: 'filou' },
  { name: 'Zoé Zéro-Risque', avatar: '🤓', strategy: 'legale' },
  { name: 'Tonton Magouille', avatar: '🕶️', strategy: 'filou' },
  { name: 'Maître Tableur', avatar: '🧐', strategy: 'legale' },
  { name: 'Le Stagiaire', avatar: '😅', strategy: 'mixte' },
  { name: 'Sœur Dividende', avatar: '😇', strategy: 'legale' },
];

export const BOT_COINS = [
  { name: 'RaclettePlus', emoji: '🧀', slogan: 'Ça file, mais vers le haut.' },
  { name: 'SiesteCoin', emoji: '😴', slogan: 'Dors, ça monte.' },
  { name: 'Canardium', emoji: '🦆', slogan: 'Le seul coin qui dit coin.' },
  { name: 'BaguetteInu', emoji: '🥖', slogan: 'Croustillant dès l’ouverture.' },
  { name: 'PigeonPay', emoji: '🐦', slogan: 'Rejoins la volée.' },
  { name: 'Cornichon', emoji: '🥒', slogan: 'Croquant, vert, inutile.' },
  { name: 'Tractopelle', emoji: '🚜', slogan: 'On creuse, mais vers le haut.' },
  { name: 'MoussakaMoon', emoji: '🍆', slogan: 'Des couches et des couches de valeur.' },
];

export const CHAT = {
  banter: [
    '{other}, ton portefeuille ressemble à mon frigo le 28 du mois.',
    'Je ne panique pas. Je respire très vite, c’est différent.',
    '{other} a encore demandé où était le bouton « gagner ».',
    'J’ai une stratégie. Elle consiste à ne pas regarder.',
    'Si {other} achète, je vends. Ça marche à tous les coups.',
    'Mon coffre est plus rempli que l’agenda de {other}.',
    'Quelqu’un sait si le bug marche aussi sur les découverts ?',
    '{other}, on voit ta sueur depuis le classement.',
    'J’ai mis mon réveil dimanche à 19 h 59. Serein.',
    'La banque m’a appelé. J’ai fait la voix du répondeur.',
    'Conseil gratuit : ne suivez pas mes conseils.',
    '{other} confond « diversifier » et « s’éparpiller ».',
  ],
  launch: ['{coin} ? J’ai déjà eu des noms de chat plus sérieux.', 'Je mets 20 balles sur {coin}, pour le logo.', '{who} lance {coin}. Que Dieu nous garde.', 'Le slogan de {coin} m’a fait pleurer. De quoi, je ne sais pas.'],
  dump: ['{who} a tout vendu. J’avais confiance, moi !', 'Bravo {who}, tu viens de ruiner ma tante.', 'Quelqu’un a vu {who} ? Et mon argent ?', '{coin} : né pour monter, mort en 4 secondes.'],
  robbed: ['{who} vient de forcer mon coffre ! La plante verte a tout vu.', 'Rends-moi ça, {who}. J’avais mis une étiquette.', 'Braqué par {who}. L’humiliation est totale.'],
  robFail: ['{who} s’est coincé dans la porte de mon coffre.', '{who} a braqué mon coffre avec une cuillère. Touchant.', 'Alarme 1, {who} 0.'],
  freeze: ['{who} est gelé ! Quelqu’un a une couverture ?', 'La banque a rattrapé {who}. Je n’ai jamais connu cette personne.', 'Moment de silence pour le compte de {who}. Bon, au suivant.'],
  bug: ['Vous voyez ce que je vois ?', 'Ne touchez à rien. Enfin, vous. Moi je touche.', 'L’appli fait un bruit de grille-pain.', 'Est-ce que c’est légal ? Demande sérieuse. Enfin, demande.'],
  trap: ['{who} a cliqué sur le piège. Classique.', 'C’était écrit en gros que c’était faux, {who}.'],
  farm: ['{who} a une ferme de minage. L’électricité du quartier est en deuil.', 'Le compteur de {who} tourne si vite qu’il décolle.'],
  lastDay: ['Dimanche. Remplissez vos coffres, bande de cigales.', 'Il me reste une journée et zéro plan.'],
} as const;
