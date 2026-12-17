# Sauve le Son

Jeu de sélection et de classement musical, par année et par thème. Les extraits et pochettes sont chargés depuis Apple Music et nécessitent une connexion Internet.

## Développement

Prérequis : Node.js 22.12 ou supérieur.

```sh
npm ci
npm test
npm run dev
```

La recherche couvre tous les thèmes et formats, y compris les sélections élargies. Les choix sont conservés dans le navigateur de chaque joueur.

## Publication

L’action GitHub Pages construit le site à chaque push sur `main`, vérifie les tests et publie le dossier `dist`. Elle définit la racine du site d’après le nom du dépôt pour que les ressources fonctionnent sur GitHub Pages. Dans les réglages du dépôt, Pages doit utiliser **GitHub Actions** comme source.

Les notes éditoriales et les listes de candidats sont conservées dans `data/` pour les futures révisions, mais ne sont pas affichées dans l’interface.
