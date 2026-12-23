<p align="center">
  <img src="docs/apercu.webp" alt="CantineFacile sur téléphone et sur ordinateur : prochain repas de Noé et calendrier de janvier" width="100%">
</p>

<h1 align="center">CantineFacile</h1>

<p align="center">
  La cantine de l'école et du collège Pic La Salle, à Béziers.<br>
  Les enfants mangent selon leurs habitudes, les parents ne signalent que ce qui change,<br>
  la cuisine sait exactement quoi préparer.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Node-24+-161513?style=flat-square" alt="Node 24 ou plus">
  <img src="https://img.shields.io/badge/React-19-9dbdff?style=flat-square" alt="React 19">
  <img src="https://img.shields.io/badge/SQLite-intégré-8be0a4?style=flat-square" alt="SQLite intégré à Node">
  <img src="https://img.shields.io/badge/état-prototype-ffd43b?style=flat-square" alt="État : prototype">
</p>

> [!NOTE]
> Prototype. Les élèves, les menus, les avis et les prix sont inventés, le paiement est simulé, et ce n'est pas le service officiel de l'établissement.

## Côté famille

<img src="docs/famille.webp" alt="Quatre écrans de téléphone : accueil, calendrier, fiche d'un jour, menus en thème sombre" width="100%">

- **Rien à réserver.** Un enfant mange d'office les jours cochés dans ses habitudes. Le calendrier sert aux exceptions : un appui, ou un glissé sur plusieurs jours. C'est enregistré aussitôt, et annulable.
- **Deux plats par jour, dont un végétarien.** Le régime et les allergies choisissent le bon d'office.
- **Petite, normale ou grande faim.** La portion change sur le plateau dessiné, et dans les quantités de la cuisine.
- **L'avis des enfants.** Trois visages après le repas, et un vote pour choisir un prochain plat.
- **Une facture à la fin du mois**, sur les repas réellement prévus. Export CSV, agenda et récapitulatif imprimable.

## Côté cuisine

<img src="docs/cuisine.webp" alt="Deux écrans d'ordinateur : feuille de service et modification d'un menu" width="100%">

- **La feuille de service** : nombre de repas, quantités, répartition par classe, et ce qu'il ne faut pas servir à chaque enfant allergique. Imprimable.
- **Les menus** se modifient avec le plateau qui se redessine en direct. On peut laisser un mot aux familles ou fermer un jour, qui n'est alors pas facturé.
- **Le classement des plats** selon les élèves. Le gagnant d'un vote passe au menu tout seul.

## Essayer

Il faut [Node 24](https://nodejs.org) ou plus récent.

```sh
npm install
npm start
```

Ouvrez <http://localhost:3010>, puis choisissez une entrée :

| Entrée | Identifiant | Mot de passe |
| --- | --- | --- |
| Côté famille | `demo` | `cantine` |
| Côté cuisine | `cuisine` | `cantine` |

L'application s'installe aussi sur l'écran d'accueil d'un téléphone et reste consultable hors connexion.

| Commande | Effet |
| --- | --- |
| `npm run dev` | développement, sur <http://localhost:5173> |
| `npm test` | teste les règles, les factures et les votes |
| `npm run check` | vérifie les types |
| `npm run reset` | recrée les données de démonstration (serveur arrêté) |

## Les règles

| Quand | Ce qui est possible |
| --- | --- |
| Jusqu'à la veille, 18 h | ajouter un repas, changer de plat ou d'appétit |
| Jusqu'au matin même, 9 h | annuler un repas (enfant malade), sans être facturé |
| 3 jours avant le repas | le vote se ferme et le plat gagnant passe au menu |

La cantine ouvre les lundis, mardis, jeudis et vendredis, hors jours fériés et vacances de la zone C.

## Dans le code

| Dossier | Rôle |
| --- | --- |
| `shared/config.ts` | **tout ce qui dépend de l'école** : nom, classes, prix, horaires, vacances. À relire chaque année |
| `shared/rules.ts` | les règles, partagées par le serveur et l'interface |
| `server/` | API Express et base SQLite (`data/ecole.db`). Le serveur revérifie tout |
| `src/` | interface React |
| `src/components/Tray.tsx` | le plateau dessiné, qui reconnaît les plats à leur nom |

- Seules les exceptions sont stockées (`choices`) : changer une habitude met à jour tous les jours à venir, sauf elles.
- Les repas sont figés dans `meals` à l'heure limite. C'est cette table qui fait foi pour la facture.
- Après un changement de jours servis ou de vacances, lancez `npm run reset` : les menus d'exemple sont créés au premier lancement.
- Réglages du serveur : `HOST` (`127.0.0.1` par défaut), `PORT`, `DB_PATH`.

## Avant un usage réel

- [ ] **Accord de l'établissement**, puis connexion EcoleDirecte dans `checkCredentials` (`server/auth.ts`). Ne pas demander de vrais identifiants sans cet accord.
- [ ] **Paiement** réel, à la place de `pay` (`server/service.ts`).
- [ ] **Prix et heures limites** : 4,20 €, 18 h et 9 h sont des hypothèses.
- [ ] **Vrais menus**, à la place des exemples de `server/menus.ts`.
- [ ] **Allergies** : ce sont des données de santé d'enfants. Prévoir le cadre RGPD ; l'application ne remplace pas un protocole d'accueil (PAI).
- [ ] **Notifications** : aucune pour l'instant. Les familles voient les changements en ouvrant l'application.
- [ ] **Mise en ligne** derrière HTTPS, sans les comptes de démonstration ni leurs boutons (`src/screens/Login.tsx`).
