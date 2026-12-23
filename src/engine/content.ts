import type { Strategy } from './types';

export const DAY_NAMES = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];

export const BOT_CAST: { name: string; strategy: Strategy }[] = [
  { name: 'Mamie Levier', strategy: 'mixte' },
  { name: 'Kévin du Parking', strategy: 'filou' },
  { name: 'Zoé Zéro-Risque', strategy: 'legale' },
  { name: 'Tonton Magouille', strategy: 'filou' },
  { name: 'Maître Tableur', strategy: 'legale' },
  { name: 'Le Stagiaire', strategy: 'mixte' },
  { name: 'Sœur Dividende', strategy: 'legale' },
];

export const BOT_COINS = [
  { name: 'Raclette', emoji: '🧀', slogan: 'Le coin de l’hiver' },
  { name: 'Sieste', emoji: '😴', slogan: 'On verra demain' },
  { name: 'Canardium', emoji: '🦆', slogan: 'Garanti sans pain' },
  { name: 'Baguette', emoji: '🥖', slogan: 'Pas trop cuite' },
  { name: 'PigeonPay', emoji: '🐦', slogan: 'Accepté sur les bancs' },
  { name: 'Cornichon', emoji: '🥒', slogan: 'Bocal limité' },
  { name: 'Tractopelle', emoji: '🚜', slogan: 'Gros volumes' },
  { name: 'Moussaka', emoji: '🍆', slogan: 'Recette de famille' },
  { name: 'Trottinette', emoji: '🛴', slogan: 'Garée n’importe où' },
  { name: 'Raviole', emoji: '🥟', slogan: 'Fourré main' },
  { name: 'Chaussette', emoji: '🧦', slogan: 'Vendu à l’unité' },
  { name: 'Homard', emoji: '🦞', slogan: 'Réservé aux pinces' },
  { name: 'Parpaing', emoji: '🧱', slogan: 'Du solide' },
  { name: 'Moustique', emoji: '🦟', slogan: 'On ne dort plus' },
];

export const CHAT = {
  banter: [
    '{other} t’es encore en négatif ?',
    'j’ai revendu trop tôt',
    '{other} arrête de demander des conseils ici',
    'qui a compris la ferme de minage ?',
    'je touche plus à la Chaosette',
    'quelqu’un a déjà payé la laverie ?',
    'la banque m’a appelé, j’ai pas répondu',
    '{other} je te rattrape',
    'faut que j’arrête la machine à sous',
    'j’ai mis une alarme pour la fin',
    'ok j’ai tout perdu sur un coin avec un canard',
    '{other} tu me dois toujours 20 balles',
    'le kebab rapporte plus que mon vrai travail',
    'vous dormez jamais vous',
  ],
  launch: ['{coin}, sérieux ?', 'je prends 20 balles de {coin} pour voir', '{who} qui lance un coin, on aura tout vu', 'le nom {coin} je dis oui'],
  dump: ['{who} a tout vendu', 'merci {who}, j’étais dedans', 'je savais qu’il fallait pas écouter {who}', '{coin} c’est fini'],
  robbed: ['{who} m’a braqué', '{who} rends l’argent', 'bon bah changement de serrure'],
  robFail: ['{who} a essayé d’ouvrir mon coffre', 'raté {who}', '{who} t’as laissé ta perceuse'],
  freeze: ['{who} s’est fait geler', 'compte bloqué pour {who}', 'ça devait arriver, {who}'],
  bug: ['y a un truc bizarre là', 'l’appli déconne chez vous aussi ?', 'personne touche, je regarde', 'encore un bug'],
  trap: ['{who} est tombé dans le panneau', 'c’était un faux, {who}'],
  farm: ['{who} a une ferme, y a plus de courant dans la rue', '{who} a acheté une ferme'],
  lastDay: ['dernier jour, videz vos comptes', 'il reste une journée'],
} as const;
