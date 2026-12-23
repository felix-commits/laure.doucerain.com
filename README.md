# Laure Doucerain — galerie photographique

Site statique Astro 7 consacré aux œuvres sur papier de Laure Doucerain. PocketBase fournit les métadonnées au build, R2 conserve les originaux, et le déploiement statique sert des dérivés WebP responsives générés au build. Le navigateur ne contacte jamais PocketBase ni R2.

## Prérequis

- Node.js `>= 22.23.4` (version requise par Astro 7)
- pnpm `10.26.1` (voir `packageManager` dans `package.json`)
- Un accès réseau à PocketBase et R2 pour `pnpm dev`, `pnpm build`, `pnpm build:media` et `pnpm check` en mode en ligne
- Playwright Chromium pour les tests navigateur : `pnpm exec playwright install chromium`
- Un compte Cloudflare authentifié pour le déploiement

## Installation et environnement

```bash
pnpm install
cp .env.example .env
```

Renseignez ensuite `.env` :

| Variable   | Rôle                                                                                                                                                                                                                                       |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `PB_URL`   | URL de l’instance PocketBase utilisée par le chargeur de contenu au build. Les slashs finaux sont normalisés.                                                                                                                              |
| `R2_URL`   | URL publique de base du bucket/CDN R2. Le pipeline mappe chaque fichier PocketBase vers `<R2_URL>/<collectionId>/<recordId>/<fichier>`. Les slashs finaux et un éventuel préfixe de chemin sont gérés.                                     |
| `PB_TOKEN` | Jeton d’impersonation de superutilisateur PocketBase, facultatif et strictement réservé au build. Il sert uniquement à lire une collection `photos` privée ou des champs cachés. Sans jeton, la collection doit être lisible publiquement. |

`PB_TOKEN` est un secret serveur. Ne le préfixez jamais avec `PUBLIC_`, ne le placez jamais dans un composant client, une URL ou un journal. Le loader manuel de `src/content.config.ts` supprime le besoin de générer le schéma avec un superutilisateur : le jeton n’est requis que pour les droits de lecture. Utilisez le compte ou jeton le moins privilégié disponible. En cas de fuite ou de rotation planifiée, révoquez l’ancien jeton dans PocketBase, générez-en un nouveau, mettez à jour le secret de build/CI puis relancez un build. `.env` est ignoré par Git ; seul `.env.example`, avec des valeurs factices, est versionné.

Les URL `PB_URL` et `R2_URL` doivent être en HTTPS, sauf `localhost`/`127.0.0.1` pour les tests locaux. Les placeholders de `.env.example` et les variables manquantes produisent une erreur explicite avant le build.

## Commandes

| Commande                            | Ce qu’elle fait                                                                     | Accès externes                                                            |
| ----------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `pnpm dev`                          | Génère/vérifie les médias puis lance Astro en développement                         | PocketBase + R2                                                           |
| `pnpm build:media`                  | Valide les originaux R2, génère les dérivés manquants et reconstruit `public/media` | PocketBase + R2                                                           |
| `pnpm build`                        | `build:media` puis build Astro complet dans `dist/`                                 | PocketBase + R2                                                           |
| `pnpm build:astro`                  | Build Astro seul ; exige un manifeste média déjà généré                             | PocketBase, sauf avec `CONTENT_OFFLINE=1` et un cache de contenu existant |
| `pnpm preview`                      | Sert localement le contenu statique de `dist/`                                      | Aucun                                                                     |
| `pnpm check`                        | `astro check` avec synchronisation PocketBase                                       | PocketBase + R2 pour le schéma                                            |
| `CONTENT_OFFLINE=1 pnpm check`      | `astro check` en conservant le cache de contenu existant                            | Aucun, après une synchronisation en ligne                                 |
| `pnpm check:offline`                | `tsc --noEmit`                                                                      | Aucun, une fois `.astro/types.d.ts` généré par `astro sync`/`check`       |
| `pnpm lint`                         | ESLint sur Astro, TypeScript, React, scripts et tests                               | Aucun                                                                     |
| `pnpm format` / `pnpm format:check` | Applique / vérifie Prettier                                                         | Aucun                                                                     |
| `pnpm test`                         | Tests unitaires Vitest                                                              | Aucun                                                                     |
| `pnpm test:e2e`                     | Tests Playwright contre `dist/` (démarre `pnpm preview`)                            | Aucun                                                                     |
| `pnpm measure`                      | Mesures navigateur ; lancer `pnpm preview` dans un autre terminal                   | Aucun                                                                     |
| `pnpm deploy`                       | `pnpm build` puis `wrangler pages deploy dist` avec la version locale de Wrangler   | PocketBase + R2 puis Cloudflare                                           |

Pour le déploiement, authentifiez Wrangler avec `pnpm exec wrangler login` ou les variables CI `CLOUDFLARE_API_TOKEN` et `CLOUDFLARE_ACCOUNT_ID`. Lors du premier déploiement, indiquez le projet Pages existant/nouveau ; en CI non interactive, appelez directement `pnpm exec wrangler pages deploy dist --project-name <projet>`. `pnpm deploy` reconstruit toujours le site avant l’envoi, et la version de Wrangler est désormais une dépendance locale.

Toute modification de contenu PocketBase ou d’image R2 nécessite un nouveau build et un nouveau déploiement : le site déployé est entièrement statique. Il n’existe plus de limite locale de photos ; les 10 photos historiques ne sont plus exposées par défaut.

## Pipeline d’images responsive

L’original R2 reste la source de vérité. Pour chaque fiche, `scripts/build-media.ts` :

1. applique le mapping centralisé et validé `src/utils/assetUrl.ts` (origine PocketBase exacte, chemin `/api/files/photos/<recordId>/<fichier>`, segments sûrs, rejet des traversées, encodages et slashs interdits) ;
2. interroge R2 en `HEAD` et compare `ETag`/`Last-Modified` + `Content-Length` au cache ;
3. télécharge chaque contenu original unique une seule fois en cas de cache manquant ou modifié ;
4. décode l’original une seule fois avec Sharp, puis produit les largeurs `320, 480, 800, 1080, 1440, 1920` px sans jamais agrandir une source plus petite ;
5. écrit des fichiers WebP de qualité `80` dans `.cache/media/assets/<hash-contenu+configuration>/<largeur>.webp` et un manifeste `.cache/media/manifest.json`.

Le hash de contenu et de configuration rend les URL immuables. Les mêmes six dérivés sont partagés entre les cartes et la page détail : aucune variante n’est dupliquée par usage. `public/media/<hash>/<largeur>.webp` contient des liens physiques vers le cache, puis Astro les copie dans `dist/media`. En production, **Cloudflare Pages sert donc les dérivés générés au build depuis le déploiement statique**, pas depuis R2. Les en-têtes `/_headers` marquent `/_astro/*` et `/media/*` comme `public, max-age=31536000, immutable`.

Les dimensions orientées (EXIF compris) sont persistées dans le manifeste et réutilisées par `<img width height>`, ce qui réserve le ratio sans décalage de mise en page. Les cartes utilisent `srcset` avec descripteurs de largeur et `sizes` calibrés pour les grilles à 1, 2 et 4 colonnes, y compris la barre latérale de 320 px à partir de `lg`. La page détail calcule aussi `sizes` à partir de la hauteur maximale `75vh` et du ratio de l’œuvre ; son image principale est `loading="eager"`, `fetchpriority="high"`, `decoding="async"`. Dans la galerie, seule la première image porte `fetchpriority="high"` ; les trois suivantes sont chargées tôt, le reste est paresseux.

### Calibrage qualité et format

Des échantillons réels ont été comparés à leur référence redimensionnée avec ffmpeg SSIM. À 640 px, par exemple :

- `AC20077308` : WebP q78 = 82,9 Ko / SSIM 0,9635 ; q80 = 94,4 Ko / SSIM 0,9679 ; q82 = 100,9 Ko / SSIM 0,9713 ; q86 = 124,3 Ko / SSIM 0,9786.
- `PL0000034` : WebP q78 = 22,7 Ko / SSIM 0,9619 ; q80 = 26,2 Ko / SSIM 0,9657 ; q82 = 28,3 Ko / SSIM 0,9684.

Le q80 a été retenu après inspection visuelle des traits fins, des lavis et des zones texturées. AVIF a été envisagé avec `<Picture>` : sur un original détaillé, un seul dérivé AVIF 1080 px coûtait 1,3 à 3,9 s de plus que WebP selon l’image. Multiplié par six largeurs et environ 1 500 œuvres, il rendait le build à froid impraticable pour un gain de transfert insuffisant. Le site utilise donc WebP seul, sans doublon AVIF ni fallback obsolète.

### Cache, build et limites mesurées

- Cache froid après optimisation du décodage unique : le passage complet observé des 758 originaux a produit **4 548 fichiers WebP, 278,7 Mio**, en **769 s** (503 MB de RSS maximal). Une cinquantaine de dérivés provenait déjà d’une tentative précédente ; un build totalement froid de 758 images est donc légèrement plus long. Pour 1 500 originaux uniques, le coût d’encodage à froid reste le principal compromis (extrapolation d’environ 25 min sur cette machine 8 cœurs).
- Cache chaud : `pnpm build:media` a pris **8,1 s**, 132 MB de RSS, en revalidant les 758 empreintes R2 sans télécharger les originaux.
- Build de production réel final : **19,0 à 19,8 s** selon le passage, **626 à 628 MB de RSS maximal**, **759 pages HTML** (758 fiches + galerie) et **4 548 fichiers média** dans `dist/`. Le build Astro seul a pris 8,6 à 8,9 s.
- Scénario de montée en charge à **1 500 fiches** : build complet réussi en **8,8 s** avec 1 501 pages HTML, 1 500 entrées dans le manifeste et 620,7 MB de RSS maximal. Ce test utilise volontairement quatre contenus uniques répétés pour vérifier la déduplication par empreinte ; il valide le rendu et les routes à 1 500, pas le temps d’encodage de 1 500 images distinctes.

Le cache `.cache/media` et `public/media` sont ignorés par Git et peuvent être reconstruits. En CI sans cache persistant, prévoyez du temps machine ou un cache de build pour `.cache/media`.

## Galerie, filtres et accessibilité

La galerie n’est plus une grille de 1 500 cartes masquées par classes. Le serveur rend un premier lot de 24 cartes pour un affichage progressif et des liens immédiatement utilisables. Après hydratation, `GalleryGrid` utilise une **virtualisation réelle par lignes** : 1 colonne sous 640 px, 2 jusqu’à 1279 px, 4 à partir de 1280 px, avec deux lignes d’overscan. Seule la fenêtre courante et son overscan restent dans le DOM. Les cartes utilisent `contain: layout paint style`, la fenêtre `contain: layout style`, et le lot initial un `content-visibility: auto`. L’ordre pseudo-aléatoire est un hash FNV déterministe de l’identifiant : aucune réorganisation DOM au chargement, ordre stable après hydratation, filtrage et navigation historique.

L’unique îlot React reçoit un DTO compact typé (`id`, `href`, texte de recherche normalisé, valeurs de facettes, clé d’image, dimensions et largeurs disponibles) et non plus les `CollectionEntry` complets, dates, champs PocketBase ou index `Set` dupliqués. Les libellés partagés vivent dans `src/lib/facets.ts`, indépendant de React. `client:load` est conservé volontairement : la galerie doit répondre immédiatement aux filtres, à la recherche et au bon moment de mesure de la fenêtre ; les liens et le thème restent utilisables avant hydratation, et les tests vérifient qu’aucune interaction précoce n’est perdue.

Les règles de filtrage sont inchangées et couvertes par les tests : OR entre valeurs d’une même facette, AND entre facettes différentes, recherche insensible à la casse par sous-chaîne dans `comment`. Les valeurs inconnues dans l’état applicatif donnent zéro résultat ; les valeurs inconnues d’URL/session sont écartées avant usage. La recherche utilise le texte pré-normalisé et `useDeferredValue` ; l’écriture URL/session est différée de 150 ms. La saisie garde le focus, les résultats et le compteur `aria-live` sont annoncés, et un état vide explicite permet de réinitialiser.

L’état actif vient de l’URL prioritairement puis de `sessionStorage`, avec validation de forme, de types, de longueur de requête et de valeurs autorisées. `history.replaceState` conserve l’état interne du routeur Astro. Les événements `popstate` et le routeur client restaurent les filtres ; la position de défilement est mémorisée par entrée d’historique et réappliquée après reconstruction de la hauteur virtualisée.

Le tiroir mobile est un `<dialog>` natif ouvert par `showModal()` : focus déplacé dans la recherche, piège de focus explicite sur Tab/Maj+Tab, Échap, bouton fermer, retour du focus sur le déclencheur et restauration de `body.style.overflow` sur tous les chemins. Le déclencheur expose `aria-expanded`, `aria-controls` et `aria-haspopup`. Le tiroir fermé est démonté, donc ses contrôles ne sont jamais focalisables. Le déclencheur n’est rendu que sur la galerie, jamais sur les fiches photo. Les doublons mobiles/desktop ne coexistent pas dans l’arbre focalisable.

Les styles `hover:font-bold` qui décalaient le texte ont été retirés, les facettes ont un nom de groupe et `aria-pressed` booléen, la recherche a un libellé, les cibles ont un indicateur `:focus-visible` global, et les icônes décoratives sont masquées aux lecteurs d’écran.

## Validation, types et sécurité

- `src/content.config.ts` définit un schéma Zod manuel strict : identifiants et segments de chemin, facettes autorisées, sujets/techniques, type, entiers, dates et URL d’image via le résolveur central. Les erreurs indiquent la fiche et le champ fautif.
- `src/utils/assetUrl.ts` remplace tous les `split('/api/files/photos/')` et rejette origine inattendue, identifiants non sûrs, mauvaise collection, segment supplémentaire, traversée, encodage pourcent, slash encodé, query/fragment et incohérence d’identifiant.
- `astro.config.mjs` restreint `image.remotePatterns` au protocole, à l’hôte, au port et au préfixe de `R2_URL`. Le pipeline média ne télécharge que l’URL R2 validée.
- ESLint 9 couvre Astro, TypeScript, React Hooks et `jsx-a11y` ; Prettier couvre Astro/TS/TSX/JSON/CSS. `typescript-eslint` et TypeScript restent stricts, sans `any` ajouté.
- Le contrôle final a confirmé que `.env` n’est pas suivi, que `PB_TOKEN` n’apparaît dans aucun fichier suivi ni dans `dist/`, `.astro` ou `.cache`, et qu’aucun source map n’est publié.

`public/_headers` ajoute pour Cloudflare Pages : CSP, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `COOP`, `CORP`, HSTS et cache immuable. La CSP autorise `'unsafe-inline'` pour les scripts/styles car le bootstrap de thème avant peinture et le runtime d’hydratation Astro sont inline dans une sortie statique sans nonce. Une politique par hash nécessiterait une intégration de build dédiée. Les tests Playwright passent avec ces en-têtes servis par `wrangler pages dev`. Le thème enregistré est appliqué avant la première peinture.

Seuls les WOFF2 sont déclarés et livrés ; les WOFF/OTF inutilisés ont été retirés. Aucune police n’est préchargée car la mesure montre que l’image est le LCP ; précharger une police concurrencerait le média. Le favicon `.ico` annonce `image/x-icon`. `@astrojs/sitemap` génère `sitemap-index.xml` et `robots.txt` pointe vers celui-ci.

## Vérification et mesures

Commandes exécutées sur le jeu réel de 758 photos :

```text
pnpm lint                 # 0 erreur, 0 avertissement
pnpm format:check         # réussi
pnpm test                 # 7 fichiers, 39 tests réussis
pnpm check:offline        # TypeScript strict réussi
pnpm build                # 759 pages, 4 548 médias, 19,0 à 19,8 s
pnpm preview              # vérifié
EXPECTED_TOTAL=758 pnpm test:e2e  # 8/8 tests Chromium
E2E_BASE_URL=http://127.0.0.1:8788 EXPECTED_TOTAL=758 pnpm test:e2e  # 8/8 avec en-têtes Wrangler Pages
```

Le scénario 1 500 a également exécuté `EXPECTED_TOTAL=1500 pnpm test:e2e` : 8/8 tests réussis. Le script de fixture est `scripts/fixture-server.ts` ; il exige des dérivés 1920 px déjà générés et se lance avec `pnpm exec tsx scripts/fixture-server.ts`, puis `PB_URL=http://127.0.0.1:4199 R2_URL=http://127.0.0.1:4199 PB_TOKEN= pnpm build`. Après ce test, exécutez `pnpm astro sync --force && pnpm build` pour restaurer les données réelles.

Mesures Chromium sur le build réel (`pnpm preview` + `pnpm measure`) :

| Scénario            | DOM / cartes initiales | Images chargées | Transfert images initial | Dérivé choisi | Bitmap décodé initial | Filtre médian / max | Défilement moy. / p95 / max | Navigation aller / retour |
| ------------------- | ---------------------- | --------------- | ------------------------ | ------------- | --------------------- | ------------------- | --------------------------- | ------------------------- |
| Mobile 375 px @3x   | 131 nœuds / 5 cartes   | 5               | 696 Ko                   | 1080 px       | 18,9 Mo               | 15,6 / 16,8 ms      | 16,67 / 16,8 / 16,8 ms      | 82 / 34 ms                |
| Tablette 768 px @2x | 152 / 12               | 12              | 779 Ko                   | 800 px        | 24,9 Mo               | 14,5 / 16,9 ms      | 16,67 / 16,7 / 16,8 ms      | 101 / 48 ms               |
| Desktop 1280 px @1x | 200 / 28               | 28              | 222 Ko                   | 320 px        | 8,8 Mo                | 15,5 / 15,7 ms      | 16,67 / 16,8 / 16,8 ms      | 145 / 54 ms               |
| Desktop 1440 px @1x | 188 / 24               | 24              | 195 Ko                   | 320 px        | 7,7 Mo                | 15,5 / 15,8 ms      | 16,67 / 16,8 / 16,8 ms      | 131 / 52 ms               |
| Desktop 1440 px @2x | 188 / 24               | 24              | 379 Ko                   | 480 px        | 17,3 Mo               | 14,7 / 17,0 ms      | 16,67 / 16,7 / 16,8 ms      | 136 / 51 ms               |

La mémoire bitmap est estimée à 4 octets par pixel décodé à partir de la largeur réellement sélectionnée et du ratio naturel. Sur tous ces scénarios : 0 long task pendant 179 images de défilement, DOM après défilement borné entre 8 et 40 cartes, position restaurée exactement à 9 900 px, tas JS initial 4,26 à 4,34 Mio. Le script React total transporté est d’environ 81 Ko ; les props d’hydratation de la galerie réelle pèsent 292 Ko bruts / 28,8 Ko gzip (contre des `CollectionEntry` complets et index dupliqués auparavant). Pour 1 500 fiches, le DTO reste à 582 Ko bruts / 17,2 Ko gzip grâce à la répétition de la fixture ; le DOM et le tas restent dans les mêmes bornes (4,9–9,9 Mio de tas).

Sur la fiche `PL0000034`, l’image principale mesure 63,6 Ko en 1080 px sur mobile 375 @3x, 63,6 Ko en 1080 px sur desktop 1440 @1x et 153,7 Ko en 1920 px sur desktop 1440 @2x, toujours en `eager` + `fetchpriority=high`. Avant, la même fiche produisait un WebP unique de 274,9 Ko en 3000×2211, chargé paresseusement sans `srcset`.

Avant modification, la galerie de développement ne contenait que 10 cartes (slice volontaire), 77,5 Ko de HTML, dix images WebP 3000 px q95 sans `srcset`, et les props de l’îlot atteignaient déjà 12,9 Ko pour ces seules 10 fiches. Le build complet échouait aussi sur un probe distant `inferSize` transitoire et sur l’import manquant `@lucide/astro`, désormais corrigé. Le nouveau HTML réel contient 24 cartes SSR, 524 Ko bruts / 39 Ko gzip, `srcSet`, `sizes`, dimensions réservées et un seul `fetchPriority=high`.
