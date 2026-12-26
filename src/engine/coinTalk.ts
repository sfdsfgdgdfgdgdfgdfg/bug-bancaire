/** Messages du public d'un coin. Chaque réponse a un effet fixe, révélé après coup. */
export interface CoinEffect { hype?: number; reputation?: number; people?: number; text: string }
export interface CoinQuestion { id: string; who: string; text: string; answers: [string, CoinEffect][] }

export const THEMES = ['Mème', 'Annonce', 'Coulisses'] as const;
/** Commentaires qui trahissent ce que le public attend, dans l'ordre de `THEMES`. */
export const HINTS: string[][] = [
  ['c’est devenu super sérieux ici', 'je me suis abonné pour rigoler moi', 'on s’endort un peu non ?', 'le post avec la chèvre me manque', 'mon cousin est plus drôle que vous', 'détendez-vous un peu'],
  ['bon et la suite c’est quoi ?', 'y a une date ou pas', 'ça fait longtemps qu’il s’est rien passé', 'je veux savoir où on va', 'ils préparent un truc ou ils dorment', 'du concret svp'],
  ['c’est qui derrière tout ça ?', 'vous bossez vraiment dessus ?', 'on voit jamais personne', 'j’aimerais voir vos bureaux', 'comment vous fabriquez tout ça', 'montrez vos têtes'],
];
export const FANS = ['lulu_69', 'JeanMi', 'nadia.b', 'momo93', 'Sylvie R.', 'papa_de_lea', 'cam.ille', 'tonton_crypto', 'Rachid', 'marie-jo', 'la_mouette', 'sam_bzh', 'Yanis'];

export const QUESTIONS: CoinQuestion[] = [
  { id: 'pourquoi', who: 'nadia.b', text: 'il sert à quoi ton coin en vrai ?', answers: [['À rien, et c’est écrit', { hype: 8, reputation: 3, text: 'La franchise plaît.' }], ['À changer le monde', { hype: 4, reputation: -3, text: 'Personne n’y croit.' }], ['Bonne question', { hype: 2, text: 'Ça fait sourire.' }]] },
  { id: 'baisse', who: 'JeanMi', text: 'ça baisse, je vends ?', answers: [['Fais comme tu le sens', { reputation: 4, text: 'Il reste, il te fait confiance.' }], ['Surtout pas !', { hype: 5, reputation: -4, text: 'Ça sent la panique.' }], ['Je rachète, moi', { hype: 9, text: 'D’autres suivent.' }]] },
  { id: 'logo', who: 'cam.ille', text: 'je peux refaire le logo gratuitement ?', answers: [['Oui, vas-y', { hype: 7, people: 60, text: 'Elle le partage à tous ses amis.' }], ['Je te paie', { reputation: 6, people: 30, text: 'Elle en parle partout.' }], ['Non merci', { hype: -3, text: 'Dommage.' }]] },
  { id: 'arnaque', who: 'prof_de_svt', text: 'c’est une arnaque ou pas ?', answers: [['Montrer les comptes', { reputation: 7, people: 40, text: 'Il change d’avis en public.' }], ['Le bloquer', { reputation: -6, hype: -4, text: 'Capture d’écran partagée 300 fois.' }], ['Répondre par une blague', { hype: 6, text: 'La blague passe bien.' }]] },
  { id: 'concours', who: 'dylan4000', text: 'tu fais un concours ??', answers: [['Oui, ce soir', { hype: 11, people: 80, text: 'Les gens invitent leurs amis.' }], ['Pas pour l’instant', { hype: -2, text: 'Il repassera.' }], ['Demande à ta mère', { hype: 5, reputation: -4, text: 'Ça fait rire la moitié du salon.' }]] },
  { id: 'journal', who: 'Corinne', text: 'je suis journaliste, je peux vous poser des questions ?', answers: [['Accepter', { people: 120, reputation: 2, text: 'L’article sort dans l’heure.' }], ['Demander à relire', { people: 40, reputation: -2, text: 'Elle le précise dans l’article.' }], ['Refuser', { hype: -4, text: 'Elle écrit que tu as refusé.' }]] },
  { id: 'lune', who: 'xX_Enzo_Xx', text: 'quand est ce que ça fait x100', answers: [['Peut-être jamais', { reputation: 5, hype: -2, text: 'Au moins c’est clair.' }], ['Demain', { hype: 12, reputation: -7, text: 'Tout le monde a noté la date.' }], ['Achète et tu verras', { hype: 6, reputation: -2, text: 'Il achète.' }]] },
  { id: 'tshirt', who: 'Fatou', text: 'y aura des t-shirts ?', answers: [['Oui !', { hype: 8, people: 30, text: 'Dix personnes en veulent un.' }], ['Envoyez vos dessins', { hype: 10, people: 50, text: 'Le salon se remplit de dessins.' }], ['Non', { text: 'Pas grave.' }]] },
  { id: 'combien', who: 'tonton_crypto', text: 'tu possèdes combien de jetons toi ?', answers: [['Donner le chiffre', { reputation: 7, text: 'Il apprécie.' }], ['Pas tes affaires', { reputation: -5, hype: -3, text: 'Le doute s’installe.' }], ['Moins que toi', { hype: 5, text: 'Il vérifie, il rit.' }]] },
  { id: 'panne', who: 'le_vrai_Gégé', text: 'j’arrive pas à acheter, c’est normal ?', answers: [['L’aider en direct', { reputation: 5, people: 40, text: 'Il achète, et son voisin aussi.' }], ['Redémarre', { hype: 2, text: 'Ça a marché.' }], ['Ignorer', { reputation: -3, text: 'Il achète ailleurs.' }]] },
  { id: 'copie', who: 'momo93', text: 'y a une copie de ton coin qui circule', answers: [['Prévenir tout le monde', { reputation: 7, hype: 3, text: 'Ils te remercient.' }], ['En rire', { hype: 7, text: 'La copie te fait de la pub.' }], ['Ne rien dire', { reputation: -6, text: 'Certains se font avoir.' }]] },
  { id: 'anniv', who: 'marie-jo', text: 'c’est l’anniversaire de mon fils, un petit mot ?', answers: [['Lui écrire', { reputation: 6, hype: 4, text: 'Toute la famille achète.' }], ['Lui offrir des jetons', { hype: 9, people: 30, text: 'La vidéo tourne.' }], ['Pas le temps', { reputation: -4, text: 'Bon.' }]] },
];
