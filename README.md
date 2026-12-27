# Bug Empire

Jeu web solo en français, pensé pour le téléphone. Une banque a crédité 1000 € fictifs à tout le monde par erreur. Fais-les grossir et mets-les au coffre, face à 7 bots.

Argent 100 % fictif : aucune vraie crypto, aucun paiement, aucun compte, aucun serveur.

## Modes

| Mode | Durée | Particularités |
|---|---|---|
| **Semaine** | 7 vrais jours, fin le septième à 20 h | Le jeu continue appli fermée |
| **Carrière** (`infini` dans le code) | Plusieurs mois | Un jour du jeu dure une vraie heure. But : racheter 100 % de la banque. Contrôle toutes les 24 h réelles, retraits du coffre avec 10 % de frais, score selon le patrimoine |
| **Rapide** | Environ 10 minutes | La partie d'origine : 3 business, ni chantier, ni événement, ni mission |

Une partie par mode peut être en cours. Les succès sont gardés d'une partie à l'autre.

## Quoi faire dans Semaine et Carrière

- **Ma rue** : tes business prennent vie et des passants défilent en continu. Tape-les pour leurs pourboires, enchaîne les séries, évite les inspecteurs.
- **6 petits boulots** jouables à l'infini : chasse aux bugs, coup de feu au kebab, faux billets, livraison, trading éclair, code du coffre. Ils paient, donnent de l'expérience et accélèrent les chantiers. Quatre difficultés, de Facile à Infernal : 70 sur 100 ouvre la suivante, et sous 40 on n'est pas payé.
- **Casino** : fusée, mines, plinko, course de pigeons, machine à sous, roulette et blackjack, avec de l'argent fictif. On peut miser tout son solde, jamais l'argent au coffre. Retour moyen affiché en jeu, de 93 à 98 € pour 100 € joués.
- **Coin** : un public achète et vend en continu selon la taille du public, la hype et la réputation, et l'écran dit pourquoi. On publie en devinant l'envie du public dans ses commentaires, et la lassitude freine ceux qui en font trop, on répond aux questions, on passe en direct (arrêter le curseur dans la zone, douze fois, `src/ui/jeux/viseur.ts`), on détruit des jetons, on paie des pubs. On peut supprimer son coin et en relancer un autre, plus cher et avec moins de public. Existe aussi en partie rapide. Les bots lancent aussi les leurs dès les premières minutes, s'en échangent les jetons et achètent le tien.
- **Sociétés** : jusqu'à 12, dans 10 secteurs qui se jouent chacun différemment (équipes à répartir, camions, immobilier, création de jeux, mode, lignes de transport, revente d'énergie, recherche, lancements, grille télé). Une société rapporte un peu seule et environ trois fois plus si on s'en occupe. Développement par niveaux, bourse dès le niveau 10.
- **Gestion des boutiques** : stock à refaire, prix à adapter à une demande qui change toutes les 100 minutes, pannes à payer ou à réparer soi-même avec un mini-jeu.
- **Immobilier** : vingt biens fixes, du garage (800 €) à la base sur la Lune (10 Md€), avec 4 à 6 améliorations chacun, visibles sur le dessin (`src/ui/PropertyArt.tsx`). Tout s'achète une seule fois et rapporte en continu. Prix et revenus dans `src/engine/estateContent.ts`. Le rendement descend de 50 % à 0,4 % par jour de jeu : très rentable au début, puis les sociétés prennent le dessus. En plus du revenu, sans jamais d'obligation : une prime à ramasser sur chaque bien, des demandes à accepter ou négocier, des travaux à faire soi-même pour payer moins, et +20 % par famille de quatre.
- **Impôts** : un avis par vrai jour (`tax` dans `balance.ts`), sur les revenus, avec un barème par tranches. On paie, on oublie (majoration) ou on fraude (risque lié à la suspicion).
- **Bonus contre une pub** : sept endroits (`src/engine/ads.ts`), dix par jour réel, jamais imposés. Les pubs sont fictives : `AdPlayer` dans `src/ui/Ads.tsx` est le seul composant à remplacer pour brancher une régie. On récompense une pub regardée, jamais un clic, ce que les régies interdisent.
- **Entre amis** : chaque mode se joue seul ou avec un code de salon. Classement en direct, messages et défis avec mise. Chacun garde sa propre ville et ses bots ; le salon ne transporte que les scores.
- **Suspicion** : on touche la jauge pour la faire baisser. Avocat (−20, toutes les 2 h réelles, une demi-journée de revenus), boulot réussi (−2), missions, journée sans tricher. Réglages dans `suspicion` de `balance.ts`.
- **Début guidé** (Carrière) : huit étapes validées en faisant l'action (`src/engine/intro.ts`, `src/ui/Intro.tsx`). L'étape vit dans la partie. Le premier bug est garanti et met la laverie à moitié prix. Le Marché ouvre à la fin, les Sociétés à 3 boutiques, l'Immobilier à 800 €. Pendant le début, ni contrôle ni impôts.
- **Même jour, mêmes cours** : dans un salon, chaque partie se cale sur l'heure de création du salon (`src/engine/together.ts`). Le marché ayant son propre hasard, on le rejoue depuis le départ, et tous voient les mêmes prix de cryptos et les mêmes flashs info. L'argent et les boutiques restent à chacun.
- **Coins entre amis** : le coin de chacun apparaît chez les autres, qui peuvent l'acheter et le revendre (`src/engine/friendCoins.ts`). Un achat est un ordre envoyé au créateur, et fait monter le prix dans sa partie. Si le créateur est absent, les ordres comptent déjà dans le prix affiché et passent chez lui à son retour. Placement plafonné à ce que contient le coin. Un coin supprimé ne vaut plus rien.
- **Absence** (Carrière) : passé dix minutes, les bots tournent à mi-vitesse (`bots.awayRate`). En 8 h, le bot médian fait ×5 au lieu de ×18.
- **Racheter la banque** (Carrière) : 1 % toutes les 20 h réelles au plus, de 1 M€ à 31 Md€, avec toujours plus de sociétés exigées. Même sans aucun problème d'argent, il faut 83 vrais jours. Un joueur automatique qui passe trois fois par jour en possède 70 % au bout de 80 jours (simulation arrêtée là).
- **Niveaux** : chaque niveau donne un atout à choisir parmi trois (13 atouts en tout).
- **Duels** : les bots te défient sur un boulot, avec une mise.
- **Gros coup** : braquer un bot se joue en trois manches, et l'adresse compte.
- **Collection** : 36 objets en 6 séries, chaque série complète augmente les revenus.
- **Cryptos en direct** : les prix changent chaque seconde, avec des vagues de quelques minutes (environ 11 % d'écart sur 10 minutes pour les plus volatiles). Le montant placé dans chaque crypto est plafonné selon les revenus.
- **Bourse** (Semaine et Carrière) : huit actions de marques parodiques (Boca Bola, McDodu, Napple…), plus calmes que les cryptos. Elles ont leur propre hasard (`stocks`), et les bots n'y touchent pas.
- **Dividendes** (`src/engine/dividends.ts`) : actions, cryptos, parts de la banque et sociétés en bourse versent en continu une part de leur valeur, au joueur seulement. Taux dans `balance.ts`.
- **Avantages de la banque** : à 10, 25, 50 et 75 % (`BANK_PERKS`).
- **Flash info** : une crypto va bouger dans les minutes qui viennent. C'est vrai environ deux fois sur trois.
- **33 événements à choix**, toutes les 20 à 50 minutes, et 3 missions remplacées dès qu'elles sont réussies.
- **8 business** à construire (1 minute à 5 heures) et à améliorer 3 fois, avec dépôt automatique.

Tout ce qui se joue reste possible sans limite. Après 10 boulots ou 200 pourboires dans la journée, la paie baisse, l'expérience non.

## Lancer le jeu

Il faut Node 22.12 ou plus récent.

```bash
npm install
npm run dev
```

| Commande | Effet |
|---|---|
| `npm run dev` | Jeu en local, avec rechargement à chaud |
| `npm run build` | Vérifie les types et construit `dist/` |
| `npm test` | Tests du moteur |
| `npm run simulate` | 1000 parties rapides entre stratégies, échoue si l'une sort de 20 à 50 % de victoires |
| `npm run simulate -- semaine` | 1000 parties en mode Semaine |
| `npm run simulate -- infini` | 200 parties en mode Carrière, arrêtées après 21 jours de jeu |
| `npm run simulate -- rapide 300 autre` | 300 parties avec d'autres seeds |

**Site public** : la branche `gh-pages` contient la version construite, servie par GitHub Pages.

**Vercel** : importe le dépôt. Vite est détecté tout seul (`npm run build`, dossier `dist`), sans variable d'environnement.

## Organisation

- `src/config/balance.ts` : tous les réglages, un bloc par mode.
- `src/engine/eventsContent.ts` : les événements à choix, en données. En ajouter un se fait ici.
- `src/engine/achievements.ts` et `missions.ts` : succès et missions.
- `src/engine/life.ts`, `levels.ts`, `items.ts` : boulots, rue, duels, flash info, niveaux et collection.
- `src/engine/companies.ts` : création, développement, bourse et rachat de la banque. `src/engine/sectors.ts` : le métier de chaque secteur, affiché par `src/ui/FirmPanels.tsx`. `src/engine/coin.ts` et `coinTalk.ts` : salon du coin.
- `src/engine/manage.ts` et `manageContent.ts` : stocks, prix et pannes des boutiques.
- `src/engine/market.ts` : cours des cryptos. Entre deux battements de 10 s, `atSecond` calcule le prix à la seconde, toujours le même pour une même seed.
- `src/engine/crowd.ts` : le public des coins. `src/engine/casino.ts` : tirages et règlements.
- `src/ui/jeux` : les six mini-jeux, avec leurs réglages par difficulté en tête de fichier. Chacun reçoit `onEnd(score)`, de 0 à 100, et le moteur décide seul de la paie.
- `src/engine` : le moteur, sans React ni navigateur. `newGame({ seed })`, `tick(état)` et `applyAction(état, joueur, action)` renvoient un nouvel état et ne modifient jamais celui reçu. L'état est du JSON pur.
- `src/ui` : l'interface React. `useGame.ts` tient l'horloge et la sauvegarde.
- `scripts/simulate.ts` : la simulation.
- `tests` : les tests du moteur.

Une même seed et les mêmes actions aux mêmes secondes redonnent la même partie. Le marché a son propre hasard : les actions du joueur ne changent pas les cours. Le moteur ne lit jamais l'heure : en temps réel, l'interface compte les battements de 10 s écoulés depuis le départ et `advance(état, battement)` rattrape le retard. Les fonctions en `Mut` sont internes au moteur et servent aux simulations.

## Précisions sur les règles

- **Fin** : seul l'argent au coffre compte. Sans business, pas de coffre.
- **Prix des business** : chaque exemplaire coûte 40 % (60 % en temps réel) du prix de base de plus que le précédent. Sans cela, acheter des business sans réfléchir gagnait 75 % des parties simulées.
- **Réputation** : elle attire les acheteurs de ton coin et les clients de tes business (± 31 % de revenu en rapide, moins dans les autres modes), et débloque des partenariats plus forts.
- **Vente massive** : les ventes du créateur sont cumulées sur 60 s (12 h en temps réel), donc découper la vente ne trompe pas la banque.
- **Saisie à 100 de suspicion** : elle touche le solde, les cryptos et les jetons, jamais le coffre.
- **Braquage** : seuls les coffres des bots peuvent être braqués.
- **Bugs** : le bonus de vente double et le gain d'un échange sont plafonnés (500 € en rapide).
- **Faux bug** : il se trahit par un seul détail. Il vouvoie, son ticket commence par `CTL`, ou il annonce son heure de fin.

### Valeurs de départ modifiées (mode Rapide)

| Business | Prix | Revenu par jour | Coffre |
|---|---|---|---|
| Distributeur | 300 € | 60 → **150 €** | 500 € |
| Kebab | 1500 € | 350 → **950 €** | 3000 € |
| Ferme de minage | 6000 → **3500 €** | 1500 → **3000 €** | 12 000 → **8000 €** |

Avec les valeurs d'origine, presque aucun participant n'atteignait la ferme.

## Équilibrage

Parties de 8 bots, places et effectifs tournants :

| Mode | Parties | Légale | Filou | Mixte | Score médian |
|---|---|---|---|---|---|
| Rapide | 1000 | 25,5 % | 27,2 % | 47,3 % | environ 4500 € |
| Semaine | 600 | 30,2 % | 22,8 % | 47 % | environ 21 700 € |
| Carrière, après 21 jours de jeu | 24 | 29,2 % | 41,7 % | 29,2 % | environ 475 000 € |

Dans Semaine et Carrière, les bots distancés par le joueur accélèrent (`bots.chase`), pour que la course reste serrée.

Ces chiffres comparent des bots entre eux. Ils ne mesurent pas la difficulté pour un humain.

## Limites connues

- Pas de notification quand un chantier se termine : il faudrait un serveur.
- Le score des mini-jeux vient de l'interface. Le moteur le borne, mais un serveur devrait le vérifier avant tout classement en ligne.
- Une partie reste sur l'appareil et le navigateur où elle a commencé. Effacer les données du site l'efface.
- Avancer l'horloge de l'appareil fait avancer la partie.
- Lors d'un changement d'heure, la fin d'une partie Semaine se décale d'une heure.

Les idées hors périmètre sont dans [IDEES.md](IDEES.md).

## Parties entre amis : le serveur

Le jeu parle à Cloud Firestore (offre gratuite de Firebase) avec `fetch`, sans bibliothèque (`src/net/rooms.ts`). Pour l'ouvrir :

1. Créer un projet Firebase, puis une base Firestore en mode production.
2. Coller `firestore.rules` dans l'onglet Règles et publier.
3. Mettre l'identifiant du projet dans `src/net/config.ts`.

Sans identifiant, le jeu reste jouable seul et les boutons entre amis sont fermés. Il n'y a pas de compte : qui connaît un code peut écrire dans son salon, et un score peut être truqué. C'est prévu pour des amis, pas pour un classement public.

## Skill de design

`.claude/skills/unslop` vient de [unslop](https://github.com/heydamir/unslop), par Damir Sokolovsky, licence CC BY 4.0.

## Petits boulots

Quatorze mini-jeux, quatre difficultés chacun. Les règles des huit derniers sont dans `src/ui/jeux/regles.ts`, testées par `tests/boulots.test.ts`. Pour en ajouter un : `JobId`, `JOBS`, `GAMES`, `HOW` et `JobIcon`.
