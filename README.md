# Bug bancaire

Jeu web solo en français, pensé pour le téléphone. Une banque a crédité 1000 € fictifs à tout le monde par erreur. Fais-les grossir et mets-les au coffre, face à 7 bots.

Argent 100 % fictif : aucune vraie crypto, aucun paiement, aucun compte, aucun serveur.

## Modes

| Mode | Durée | Particularités |
|---|---|---|
| **Semaine** | 7 vrais jours, fin le septième à 20 h | Le jeu continue appli fermée |
| **Infini** | Aucune fin | Contrôle de la banque tous les 3 jours, paliers, retraits du coffre avec 10 % de frais, score selon le patrimoine |
| **Rapide** | Environ 10 minutes | La partie d'origine : 3 business, ni chantier, ni événement, ni mission |

Une partie par mode peut être en cours. Semaine et Infini partagent 8 business avec temps de construction et 3 améliorations, 21 événements à choix, 3 missions par jour et le dépôt automatique. Les 32 succès sont gardés d'une partie à l'autre.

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
| `npm run simulate -- infini` | 200 parties en mode Infini, arrêtées après 21 jours |
| `npm run simulate -- rapide 300 autre` | 300 parties avec d'autres seeds |

**Vercel** : importe le dépôt. Vite est détecté tout seul (`npm run build`, dossier `dist`), sans variable d'environnement.

## Organisation

- `src/config/balance.ts` : tous les réglages, un bloc par mode.
- `src/engine/eventsContent.ts` : les événements à choix, en données. En ajouter un se fait ici.
- `src/engine/achievements.ts` et `missions.ts` : succès et missions.
- `src/engine` : le moteur, sans React ni navigateur. `newGame({ seed })`, `tick(état)` et `applyAction(état, joueur, action)` renvoient un nouvel état et ne modifient jamais celui reçu. L'état est du JSON pur.
- `src/ui` : l'interface React. `useGame.ts` tient l'horloge et la sauvegarde.
- `scripts/simulate.ts` : la simulation.
- `tests` : les tests du moteur.

Une même seed et les mêmes actions aux mêmes secondes redonnent la même partie. Le marché a son propre hasard : les actions du joueur ne changent pas les cours. Le moteur ne lit jamais l'heure : en temps réel, l'interface compte les battements de 10 s écoulés depuis le départ et `advance(état, battement)` rattrape le retard. Les fonctions en `Mut` sont internes au moteur et servent aux simulations.

## Précisions sur les règles

- **Fin** : seul l'argent au coffre compte. Sans business, pas de coffre.
- **Prix des business** : chaque exemplaire coûte 40 % (60 % en temps réel) du prix de base de plus que le précédent. Sans cela, acheter des business sans réfléchir gagnait 75 % des parties simulées.
- **Réputation** : elle attire les acheteurs de ton coin et les clients de tes business (± 35 % de revenu en rapide, moins dans les autres modes), et débloque des partenariats plus forts.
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
| Rapide | 1000 | 33,2 % | 24,3 % | 42,5 % | environ 4800 € |
| Semaine | 1000 | 30,8 % | 28,0 % | 41,2 % | environ 20 700 € |
| Infini, après 21 jours | 200 | 43,5 % | 25,5 % | 31,0 % | environ 8,9 M€ |

Ces chiffres comparent des bots entre eux. Ils ne mesurent pas la difficulté pour un humain.

## Limites connues

- Pas de notification quand un chantier se termine : il faudrait un serveur.
- Une partie reste sur l'appareil et le navigateur où elle a commencé. Effacer les données du site l'efface.
- Avancer l'horloge de l'appareil fait avancer la partie.
- Lors d'un changement d'heure, la fin d'une partie Semaine se décale d'une heure.

Les idées hors périmètre sont dans [IDEES.md](IDEES.md).
