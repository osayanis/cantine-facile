# CantineFacile

La cantine sans y penser : les enfants mangent selon leurs habitudes, les parents ne signalent que ce qui change, la cuisine sait exactement quoi préparer.

## Lancer

```sh
npm install
npm start        # http://localhost:3010
```

Deux comptes de démonstration, accessibles d'un clic : `demo` / `cantine` (famille) et `cuisine` / `cantine`. Toute l'école est fictive. `npm run reset` remet les données à zéro (serveur arrêté).

Autres commandes : `npm test` (règles, factures, votes), `npm run check` (types), `npm run dev` (développement, http://localhost:5173).

## Organisation

- `shared/config.ts` : **tout ce qui dépend de l'école** (prix, jours servis, heures limites, vacances, régimes). À relire chaque année.
- `shared/rules.ts` : dates et règles de réservation, utilisées par le serveur et par l'interface.
- `server/` : API Express et base SQLite (`data/ecole.db`). Le serveur revérifie toutes les règles.
- `src/components/Tray.tsx` : le plateau dessiné. Il reconnaît les plats à leur nom (« carotte », « colin », « kiwi »…) ; un plat inconnu reçoit un dessin neutre, à compléter dans les listes en tête de fichier.
- `src/` : interface React, installable sur téléphone et consultable hors connexion.

## Ce que fait l'application

Famille
- Un enfant mange d'office les jours cochés dans ses habitudes. Le calendrier sert aux exceptions : un appui, ou un glissé sur plusieurs jours. Chaque changement est enregistré aussitôt et peut être annulé.
- Chaque jour, deux plats au choix, dont un végétarien. Régime et allergies choisissent le bon plat d'office.
- Appétit (petite, normale, grande faim), avis après le repas, vote pour un prochain plat.
- Facture à la fin du mois, sur les repas réellement prévus. Export CSV, agenda, récapitulatif imprimable.

Cuisine
- Feuille de service : nombre de repas, répartition des plats, quantités, allergies et régimes, classes.
- Menus modifiables, mot aux familles, fermeture d'un jour (non facturé).
- Classement des plats et votes ; le gagnant passe au menu tout seul.

## Règles

- Ajouter un repas ou changer de plat : jusqu'à la veille, 18 h. Les repas sont alors figés dans la table `meals`, qui fait foi pour la facture.
- Annuler (enfant malade) : jusqu'à 9 h le matin même, sans être facturé.
- Seules les exceptions sont stockées (`choices`) : changer une habitude met à jour tous les jours à venir, sauf elles.

## Identité visuelle

- Un repas prévu est un **ticket en papier** : bleu pour le plat du jour, vert pour le plat végétarien. Corail : attention. Gris : ne mange pas. Encre noire dessus, en clair comme en sombre.
- Chaque plat a son dessin (`Tray.tsx`), repris partout où l'on choisit.
- Le jaune est la couleur de la marque et des actions principales. Le fond reste vraiment blanc ou vraiment noir, sans teinte.
- Titres en Gabarito, texte en Figtree. Couleurs et formes sont en tête de `src/styles.css`.

## Avant un usage réel

- **Connexion** : les comptes sont locaux. Le branchement EcoleDirecte se fait dans `checkCredentials` (`server/auth.ts`), avec l'accord de l'école. Ne pas demander de vrais identifiants EcoleDirecte sans cet accord.
- **Paiement** : simulé (`pay` dans `server/service.ts`).
- **À confirmer** : prix du repas (4,20 €, exemple), limites de 18 h et 9 h, zone A.
- **Menus** : exemples dans `server/menus.ts`, chargés au premier lancement puis modifiés par la cuisine.
- Mettre le serveur derrière HTTPS ; il n'écoute que sur `127.0.0.1` par défaut (`HOST`, `PORT`, `DB_PATH`).
- **Notifications** : aucune. Les familles voient les changements de menu en ouvrant l'application.
- **Allergies** : données de santé d'enfants. Prévoir le cadre RGPD de l'école ; l'application ne remplace pas un protocole d'accueil (PAI).
- Les mots de passe de démonstration et le bloc « Entrez sans mot de passe » (`src/screens/Login.tsx`) sont à retirer.
