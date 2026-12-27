# Laure Doucerain — Œuvres sur papier

Site du travail de Laure Doucerain, déployé sur [laure.doucerain.net](https://laure.doucerain.net).

## Architecture

Le site est construit avec [Astro](https://docs.astro.build/fr/basics/astro-components/), qui génère des pages statiques avec un minimum de JavaScript côté client. React est utilisé ponctuellement, sous forme d’îlots, pour les interactions telles que les filtres.

Les contenus sont gérés dans [PocketBase](https://pocketbase.io/docs/). La base est interrogée uniquement au moment du build, via [astro-loader-pocketbase](https://www.npmjs.com/package/astro-loader-pocketbase), qui assure le typage des données de la collection en TypeScript. Astro génère ensuite l’ensemble des pages en HTML statique : aucune requête n’est effectuée vers la base lors de la consultation du site.

## Droits

Les œuvres, photographies, images et textes présentés sur le site sont la propriété de la famille de Laure Doucerain. Tous droits réservés.

Le code source est publié sous licence EUPL v1.2. Voir [LICENCE.txt](LICENCE.txt).

L’accès automatisé et l’utilisation par des systèmes d’intelligence artificielle sont interdits. Voir la page [Droits d’auteur](https://laure.doucerain.net/droits-auteur/).

## Développement local

Prérequis : Node.js et pnpm.

```sh
pnpm install
pnpm dev
```

Le site est alors disponible sur http://localhost:4321.

Le projet lit ses variables d’environnement dans un fichier `.env` à la racine : `PB_URL`, `PB_TOKEN` et `R2_URL` (connexion PocketBase et stockage des images).