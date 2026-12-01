# Liaison Maya

Registre des propositions de textes du serveur GTA RP Last Gate (État de San Andreas). Le site présente chaque proposition et recueille les décisions de la fondatrice : valider, refuser ou rediscuter en appel. Une proposition validée peut ensuite être marquée « Traitée » une fois appliquée au texte du serveur.

Les propositions arrivent par salves. Les propositions traitées et refusées sont rangées dans l'onglet Archives, groupées par salve.

- `contenu/propositions.json` : les propositions publiées. C'est le seul fichier à modifier pour ajouter des propositions en lot.
- `netlify/functions/decisions.mjs` : enregistre les décisions dans Netlify Blobs, une clé par `id` de proposition.
- `netlify/functions/propositions.mjs` : enregistre les propositions ajoutées à la main depuis l'onglet « Ajouter » (magasin Netlify Blobs `propositions-manuelles`).
- `netlify/commun.mjs` : en-têtes et noms de magasins partagés par les deux fonctions.
- `netlify/decisions-initiales.mjs` : décisions de départ, reprises du site en ligne au 12 octobre 2026. Elles s'affichent tant qu'aucune décision n'a été prise sur le site pour la proposition ; une décision prise ensuite passe devant.
- `assets/registre.js` : lecture et vérification du fichier, partagées par le site et par `npm run verifier`.
- `index.html`, `assets/` : le site.

## Déployer sur Netlify

1. Pousser le dépôt sur GitHub.
2. Sur Netlify : **Add new project > Import an existing project**, choisir le dépôt.
3. Garder les réglages proposés (ils viennent de `netlify.toml` : aucune commande de build, dossier publié `.`), puis **Deploy**.

Netlify Blobs fonctionne sans configuration. Chaque push redéploie le site, et les décisions déjà prises sont conservées.

## Tester en local

Prérequis : Node.js 22.12 ou plus récent, et Netlify CLI (`npm install -g netlify-cli`).

```bash
npm install
netlify dev
```

Ouvrir http://localhost:8888. En local, les décisions sont stockées dans `.netlify/` et restent séparées de celles du site en ligne.

## Ajouter ou modifier des propositions

Remplacer `contenu/propositions.json`, lancer `npm run verifier`, puis commit et push : Netlify redéploie automatiquement.

```json
{
  "id": "vol-a-main-armee",
  "titre": "Titre court",
  "texte": "Code pénal",
  "article": "Article 12 :",
  "urgent": false,
  "salve": 2,
  "resume": "Le changement, en une phrase.",
  "changements": ["Premier point concret.", "Deuxième point concret."],
  "pourquoi": "La justification, en quelques lignes.",
  "effets": { "lspd": "…", "doj": "…", "entreprises": "…" },
  "avant": "Texte actuel.\nDeuxième ligne.",
  "apres": "Texte proposé.\nDeuxième ligne."
}
```

| Champ | Obligatoire | Contenu |
| --- | --- | --- |
| `id` | oui | Clé interne en slug (minuscules, chiffres, tirets), unique, jamais affichée. Ne jamais la modifier ni la réutiliser : les décisions y sont rattachées. Une proposition ajoutée à la main puis exportée garde son id `M-12`. |
| `titre` | oui | Titre court. |
| `texte` | oui | `Code pénal`, `Code de procédure pénale`, `Code de police`, `Code de la route`, `Code du travail`, `Code civil`, `Code électoral`, `Constitution`, `Règlement serveur`, `Règlement illégal`, `Décret` ou `Autre`. |
| `article` | oui, sauf pour un décret | Sous la forme « Article 12 : », ou « Article Préambule : » pour une partie non numérotée. |
| `urgent` | non | `true` ou `false` (faux par défaut). |
| `salve` | non | Numéro de la salve : nombre entier supérieur ou égal à 1, sans guillemets (1 par défaut). Sert seulement à grouper les Archives et à afficher la salve en cours. |
| `resume` | oui | En une phrase. |
| `changements` | oui | 1 à 4 points concrets. |
| `pourquoi` | oui | Quelques lignes. |
| `effets` | non | Sous-champs facultatifs `lspd`, `doj`, `entreprises` ; seuls les sous-champs remplis s'affichent. |
| `avant` | non | Texte actuel. Absent : ajout pur. |
| `apres` | oui, sauf abrogation | Texte proposé. Absent alors que `avant` est rempli : abrogation. |

- Retours à la ligne en `\n` ; espaces et alinéas conservés à l'identique.
- Champs vides omis plutôt que laissés à `""`.
- Si le fichier est mal formé ou qu'un champ obligatoire manque, le site l'indique en haut de la page (numéro et titre de la proposition, champ en cause) et affiche les autres propositions normalement.
- Salves : la salve en cours est le plus grand numéro présent dans le registre (fichier et propositions ajoutées à la main). Une nouvelle salve prend le numéro suivant ; ne jamais changer la salve d'une proposition existante. Depuis le site, « Nouvelle salve » (vue Réunion) ouvre la suivante.

| Onglet | Contenu |
| --- | --- |
| Récapitulatif | Les propositions en attente, validées ou à rediscuter, et la salve en cours. Les compteurs portent sur tout le registre ; Traitées et Refusées ouvrent les Archives. |
| À rediscuter | Les propositions à rediscuter. |
| Textes validés | Les propositions validées, pas encore traitées (« À appliquer »). |
| Archives | Les propositions traitées et refusées, groupées par salve (la plus récente en premier), avec un filtre Toutes / Traitées / Refusées. |

- Les propositions d'exemple ont un `id` qui commence par `exemple-`. Pour les retirer, il suffit de les supprimer du fichier.

## Ajouter une proposition depuis le site

L'onglet « Ajouter » (ou le bouton « Ajouter une proposition » du Récapitulatif) ouvre un formulaire avec les mêmes champs que le fichier, un aperçu en direct de la fiche et les mêmes contrôles que `npm run verifier`, appliqués dans le navigateur puis par le serveur. La saisie est gardée en brouillon sur l'appareil.

- La proposition reçoit un id `M-1`, `M-2`… (jamais réutilisé) et se comporte ensuite comme les autres : récapitulatif, décisions, historique, Textes validés, Archives. Un badge « Ajoutée à la main » la signale.
- Elle reste modifiable et supprimable tant qu'aucune décision n'a été prise ; la suppression s'annule pendant quelques secondes avec « Annuler ».
- « Exporter en JSON » copie les propositions ajoutées à la main au format exact du fichier. Collez-les dans `contenu/propositions.json` en gardant leur id (leurs décisions suivent), contrôlez avec `npm run verifier`, puis publiez : la version du fichier remplace alors celle ajoutée à la main.
- Pour contrôler un export avant de le coller : `npm run verifier -- export.json`.
- Limites : 200 propositions ajoutées à la main, longueur maximale par champ, tout champ inconnu est refusé.

## Réunion (vote du staff)

Le bouton « Réunion » de l'en-tête (à côté de « ? » et de « Palette ») ouvre `#/reunion`, une vue simplifiée pour les réunions en vocal avec partage d'écran. « Fermer » ramène à la page ouverte juste avant.

- La vue montre les propositions de la salve en cours, sauf les traitées ; le sélecteur passe à « Toutes les non traitées ». Elles sont groupées par texte, comme dans le Récapitulatif.
- Une carte par proposition : OUI à gauche, NON à droite, et au milieu le titre (lien vers la fiche), l'article, le résumé s'il existe et le statut. Sous 600 px, le texte passe au-dessus et les deux boutons côte à côte en dessous.
- OUI enregistre « Validée », NON « Refusée », par le même envoi à `/api/decisions` que le reste du site (sans commentaire). Un second clic sur le bouton coché annule la décision, par la même annulation que le bouton « Annuler » du site : la proposition reprend le statut qu'elle avait avant, ou « En attente ». Passer de OUI à NON pendant la réunion annule d'abord le premier vote, pour que l'annulation suivante ramène au statut d'avant la réunion.
- Limite : une décision de départ (`netlify/decisions-initiales.mjs`) ne s'annule pas, comme ailleurs sur le site. Un message l'indique ; on peut voter l'inverse ou passer par la fiche.
- En haut : le nombre de oui, de non et de propositions restantes dans la liste affichée. En bas : « Copier le résultat pour Discord » (`✅` validée, `❌` refusée, `⬜` pas encore votée, puis le total), avec un avertissement au-delà de 2 000 caractères.
- Seules exceptions aux palettes : le vert (`#15803D`) et le rouge (`#D92D20`) d'un vote coché, sur le bouton et la bordure de la carte.

### Ouvrir une nouvelle salve

« Nouvelle salve », dans la vue Réunion, ouvre la salve suivante sans passer par le fichier : la vue se vide, et tout ce qui est importé ou ajouté ensuite y est rangé. Les propositions des salves précédentes restent sous « Toutes les non traitées », dans le Récapitulatif et dans les Archives.

- Tant qu'elle est vide, la salve ouverte n'existe que sur l'appareil qui l'a ouverte (mémorisée dans le navigateur) ; « Revenir à la salve N » l'abandonne. Dès qu'une proposition y est ajoutée, elle devient la salve en cours pour tout le monde, puisque la salve en cours reste le plus grand numéro du registre.
- Dans le formulaire « Ajouter une proposition », saisir le numéro suivant dans le champ « Salve » a le même effet.

### Importer des propositions en lot

« Importer » ouvre une zone où coller du texte. Le panneau affiche « X propositions détectées » et ce qui reste à corriger ; « Ajouter » les crée « En attente » dans la salve en cours, par le même envoi que « Ajouter une proposition » (`/api/propositions`, action `ajouter`, avec `importee: true`).

```
# Règlement illégal
## Titre de la proposition
Article : 12
Texte de la proposition, sur une ou plusieurs lignes.

## Autre proposition
Texte.

# Code pénal
## Titre
Texte.
```

- « # » donne le texte concerné (l'un des textes du tableau plus haut), « ## » ouvre une proposition, « Article : » est facultatif (première ligne sous le titre) ; toutes les autres lignes forment le texte, retours à la ligne compris. Il est enregistré dans `apres` et affiché sous « Texte de la proposition ».
- Une proposition importée n'a d'obligatoire que son titre et son texte concerné. Sa fiche n'affiche que les rubriques qu'elle a. Elle se comporte ensuite comme une proposition ajoutée à la main : modifiable et supprimable tant qu'aucune décision n'a été prise, exportable en JSON.
- Avant de l'intégrer à `contenu/propositions.json`, il faut la compléter (résumé, changements, pourquoi, article) : `npm run verifier` signale ce qui manque.
- Si l'import s'arrête en chemin (erreur du service), les propositions déjà ajoutées quittent la zone : relancer « Ajouter » ne crée pas de doublon.

## Palettes

Le bouton « Palette » de l'en-tête propose la famille Rose (Pétale, Poudré, Quartz, Velours, Minuit), 8 palettes claires, 4 sombres et un mode automatique (Bleu nuit ou Nuit marine selon le réglage de l'appareil). Une palette s'applique au clic sur sa carte ; le choix est mémorisé dans le navigateur de chaque personne. Les couleurs sont définies en tête de `assets/style.css`, sous forme de variables CSS.

## Accès

Le site n'a ni connexion ni code. Toute personne qui connaît l'adresse peut consulter le registre et enregistrer une décision, donc ne la partagez qu'avec la fondatrice. Le site n'est pas indexé par les moteurs de recherche (`noindex` et `robots.txt`).
