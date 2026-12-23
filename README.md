# Bug bancaire

Jeu web solo en français, pensé pour le téléphone. Une banque a crédité 1000 € fictifs à tout le monde par erreur. Tu as une semaine (7 jours de 85 s, environ 10 minutes) pour les faire grossir et les mettre au coffre, face à 7 bots.

Argent 100 % fictif : aucune vraie crypto, aucun paiement, aucun compte, aucun serveur.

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
| `npm run simulate` | 1000 parties entre stratégies, échoue si l'une sort de 20 à 50 % de victoires |
| `npm run simulate -- 300 autre` | 300 parties avec d'autres seeds |

**Vercel** : importe le dépôt. Vite est détecté tout seul (`npm run build`, dossier `dist`), sans variable d'environnement.

## Organisation

- `src/config/balance.ts` : tous les réglages.
- `src/engine` : le moteur, sans React ni navigateur. `newGame({ seed })`, `tick(état)` et `applyAction(état, joueur, action)` renvoient un nouvel état et ne modifient jamais celui reçu. L'état est du JSON pur.
- `src/ui` : l'interface React. `useGame.ts` tient l'horloge et la sauvegarde.
- `scripts/simulate.ts` : la simulation.
- `tests` : les tests du moteur.

Une même seed et les mêmes actions aux mêmes secondes redonnent la même partie. Le marché a son propre hasard : les actions du joueur ne changent pas les cours. Les fonctions en `Mut` sont internes au moteur et servent aux simulations.

## Précisions sur les règles

- **Fin** : seul l'argent au coffre compte. Sans business, pas de coffre.
- **Prix des business** : chaque exemplaire coûte 40 % du prix de base de plus que le précédent. Sans cela, acheter des business sans réfléchir gagnait 75 % des parties simulées.
- **Réputation** : elle attire les acheteurs de ton coin et les clients de tes business (± 35 % de revenu), et débloque des partenariats plus forts.
- **Vente massive** : les ventes du créateur sont cumulées sur 60 s, donc découper la vente ne trompe pas la banque.
- **Saisie à 100 de suspicion** : elle touche le solde, les cryptos et les jetons, jamais le coffre.
- **Braquage** : seuls les coffres des bots peuvent être braqués.
- **Bugs** : le bonus de vente double et le gain d'un échange sont plafonnés à 500 €.
- **Faux bug** : il se trahit par un seul détail. Il vouvoie, son ticket commence par `CTL`, ou il annonce son heure de fin.

### Valeurs de départ modifiées

| Business | Prix | Revenu par jour | Coffre |
|---|---|---|---|
| Distributeur | 300 € | 60 → **150 €** | 500 € |
| Kebab | 1500 € | 350 → **950 €** | 3000 € |
| Ferme de minage | 6000 → **3500 €** | 1500 → **3000 €** | 12 000 → **8000 €** |

Avec les valeurs d'origine, presque aucun participant n'atteignait la ferme.

## Équilibrage

1000 parties de 8 bots, places et effectifs tournants (`npm run simulate`) :

| Stratégie | Victoires | Score médian | Seconde série de seeds |
|---|---|---|---|
| Légale | 33,2 % | 4778 € | 32,2 % |
| Filou | 24,3 % | 4776 € | 27,4 % |
| Mixte | 42,5 % | 4992 € | 40,4 % |

Ces chiffres comparent des bots entre eux. Ils ne mesurent pas la difficulté pour un humain.

Les idées hors périmètre sont dans [IDEES.md](IDEES.md).
