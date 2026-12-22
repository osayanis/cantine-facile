# CantineFacile

Réservation des repas de cantine pour les parents : refonte complète de l'ancienne application, réécrite à partir de captures d'écran.

## Lancer

```sh
npm install
npm start        # http://localhost:3010
```

Compte de démonstration : `demo` / `cantine`, mois de naissance : mai. `npm run reset` remet les données à zéro (serveur arrêté).

Autres commandes : `npm test` (règles et argent), `npm run check` (types), `npm run dev` (développement, http://localhost:5173).

## Organisation

- `shared/config.ts` : **tout ce qui dépend de l'école** (prix, jours servis, heure limite, vacances, types de repas). À relire chaque année.
- `shared/rules.ts` : dates et règles de réservation, utilisées par le serveur et par l'interface.
- `server/` : API Express et base SQLite (`data/cantine.db`). Le serveur revérifie toutes les règles.
- `src/components/Tray.tsx` : le plateau dessiné. Il reconnaît les plats à leur nom (« carotte », « colin », « kiwi »…) ; un plat inconnu reçoit un dessin neutre, à compléter dans les listes en tête de fichier.
- `src/` : interface React, installable sur téléphone et consultable hors connexion.

## Règles

- Réserver bloque le montant ; il est débité le lendemain du repas. Annuler avant la limite le libère.
- Un lot de modifications est enregistré en entier ou pas du tout.

## Identité visuelle

- Un repas réservé est un **ticket en papier** : bleu pour le self, vert pour le panier, corail pour le fast-food. Encre noire dessus, en clair comme en sombre.
- Contour en tirets et pastille jaune : pas encore validé. Gris : libre.
- Le jaune est la couleur de la marque et des actions principales. Le fond reste vraiment blanc ou vraiment noir, sans teinte.
- Titres en Gabarito, texte en Figtree. Couleurs et formes sont en tête de `src/styles.css`.

## Avant un usage réel

- **Connexion** : les comptes sont locaux. Le branchement EcoleDirecte se fait dans `checkCredentials` (`server/auth.ts`), avec l'accord de l'école. Ne pas demander de vrais identifiants EcoleDirecte sans cet accord.
- **Paiement** : simulé (`topUp` dans `server/service.ts`).
- **À confirmer** : prix du panier et du fast-food, limite « la veille à 18 h », zone A.
- **Menus** : exemples dans `server/menus.ts`.
- Mettre le serveur derrière HTTPS ; il n'écoute que sur `127.0.0.1` par défaut (`HOST`, `PORT`, `DB_PATH`).
