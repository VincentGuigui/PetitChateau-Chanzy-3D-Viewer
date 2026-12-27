# Façades texturées 3D

Éditeur 3D d'un immeuble : un modèle LiDAR habillé de photos redressées, avec élévations cotées et exports. Le calcul se fait dans le navigateur ; un petit backend PHP enregistre l'état et les photos importées. Aucun appel à une IA, aucune clé d'API.

## Fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | Page, styles, panneaux et boîtes de dialogue |
| `app.js` | Scène 3D, textures, poignées, découpes, sauvegarde, imports et exports |
| `warp.js` | Homographies, redressement des photos, masque du ciel, lecture et écriture ZIP |
| `cotes.js` | Élévations cotées, export PDF et PNG |
| `api.php` | Connexion, état enregistré, envoi des photos |
| `config.php` | E-mail de l'administrateur, adresse du site, expéditeur des courriels |
| `private/` | Sessions et liens de connexion, non accessibles par le web |
| `db/default.json` | Géométrie du bâtiment, liste des photos de départ, textures de départ, fichiers supprimés (`retired`) |
| `photos/` | Photos de départ et photos importées |
| `.github/` | Déploiement et récupération des données par FTP |

## Accès

| | Visiteur | Administrateur |
|---|---|---|
| Vue 3D, export PNG de la vue | oui | oui |
| Élévation cotée, export PDF et PNG | oui | oui |
| Édition, enregistrement, import, export GLB et ZIP | non | oui |

L'icône personne, en haut à droite, demande l'e-mail de l'administrateur. Si c'est celui de `config.php`, un lien de connexion est envoyé : valable 15 minutes, une seule fois, un envoi par minute au plus. La session dure 30 jours.

## Fonctions (administrateur)

- **3D** : navigation, sélection, déplacement, taille, rotation et perspective des textures
- **Face** : sélectionner une face ou tracer un rectangle, puis l'ajuster avec les poignées de coins et d'arêtes ; **Tout sélectionner** (Ctrl + A) prend toutes les faces, **Tout désélectionner** (Ctrl + D) vide la sélection sans rien supprimer
  - **Couper** : glisser un trait, droit ou oblique ; il sépare en deux les faces qu'il traverse, jusqu'à leurs bords, ou toutes les faces choisies avant de prendre l'outil. Les extrémités s'accrochent aux coins, Maj limite l'angle à des pas de 15°. Chaque côté devient un groupe, à choisir puis pousser, incliner, etc. ; **Dégrouper** l'annule
  - **Pousser / tirer** : décaler la face choisie
  - **Incliner** : pencher une zone découpée autour d'un de ses 4 bords (charnière) et régler sa longueur
  - **Appliquer** (Pousser / tirer, Incliner et Sommets) : inscrire la forme obtenue dans la façade ; le décalage, l'angle et les sommets repartent de 0, et les cadres, contours et sommets suivent ensuite les bords de la nouvelle forme. Les flancs du décalage deviennent alors de vraies faces : ils se choisissent, se poussent, se coupent, s'inclinent, se groupent et se fusionnent comme les autres. Pousser un flanc allonge ou raccourcit les faces voisines
- **Sommets** : glisser les coins d'une zone découpée, qui restent dans le plan de la face ; Maj + glisser choisit plusieurs sommets au cadre (Ctrl + Maj pour ajouter), sur la face choisie ou, sans face choisie, sur toutes celles qui sont visibles, qui se déplacent ensemble ; si une ou plusieurs faces sont sélectionnées avant de passer à Sommets, seuls leurs sommets servent ; Ctrl + A choisit tous les sommets, Ctrl + D aucun ; Suppr les supprime, Ctrl + clic sur une arête en ajoute un ; Ctrl + Maj + clic montre aussi les sommets d'une autre face ; **Aligner** place les sommets choisis sur un même plan, dans la direction où ils varient le moins (profondeur, largeur ou hauteur) et là où se trouvent la plupart d'entre eux, ou sans sommet choisi toute la face sur le plan de sa plus grande surface
- **Simplifier** (outil Face) : enlever les zones sans effet et réunir celles qui se superposent ou se touchent sur un même plan, sans changer la forme (à 1 cm près) ; toute la maquette, ou seulement les faces choisies
- **Grouper / Dégrouper** (outil Face) : choisir et modifier d'un bloc les faces choisies avec Ctrl + clic, sans changer leur découpage, puis les rendre de nouveau indépendantes. Maj + clic choisit une seule face dans un groupe
- **Fusionner** : grouper les faces choisies et refaire la façade avec le moins de faces et de sommets possible. La forme (à 1 cm près) et les textures sont conservées : seules les faces d'un même plan se réunissent
- **Texture d'un flanc** (après « Appliquer ») : en mode Texture, cliquer le flanc puis « Ajouter une texture », ou déposer une photo dessus. La photo couvre le flanc, se règle comme les autres et le suit s'il est poussé, incliné ou coupé. La liste « Façade » permet aussi d'y envoyer une texture existante. Sans texture, ou là où elle ne couvre pas, le flanc montre le bord étiré du mur
- **3D/Texture** : choisir la zone de la photo à redresser
- **Élévation cotée** : planche à l'échelle du modèle transformé vu de face (zones décalées, inclinées, étirées), niveaux, cotes libres, PDF
- **Exports** : GLB texturé, texture en PNG, projet complet en ZIP (réimportable)

## Repères

- Coordonnées du modèle en mètres : X est, Y nord, Z haut. L'origine est à lon 2.40322171, lat 48.82697184, altitude 50,43 m NGF.
- Sur une façade, `u` est la distance depuis la gauche et `v` la hauteur, en mètres. Les textures se placent sur la forme finale vue de face ; les zones découpées, sur le mur d'origine.
- Pour la toiture : `u = X + 36`, `v = Y + 17`.
- Flancs : chacun a son repère à plat, rangé à droite du mur : le flanc n° `i` commence à `u = 1000 + 200 i`. Leurs mesures affichées partent de 0. Une texture dont le centre (`dst`) est dans la bande d'un flanc habille ce flanc.
- Façades : `chanzy`, `angle`, `chateau`, `valmy`, `cour`, `toit`.

## Données enregistrées

« Enregistrer » écrit `db/saved.json`, que tous les visiteurs lisent :

- `t` : date d'enregistrement, en millisecondes
- `json` : état complet, sous forme de texte JSON

Tant que ce fichier n'existe pas, les textures de départ de `db/default.json` sont affichées.

Contenu de l'état :

| Clé | Contenu |
|---|---|
| `decals` | Textures, du fond vers l'avant : `src` (4 coins dans la photo, en pixels), `dst` (4 coins sur la façade ou sur un flanc, voir Repères, en mètres), façade, photo, rendu |
| `photos` | Photos importées : `id`, `name`, `asset` (nom du fichier dans `photos/`) |
| `relief` | Zones découpées : décalage `d` (m), inclinaison `t` (degrés), charnière `h` (`b`, `t`, `l`, `r`), étirement `k` (longueur penchée / longueur d'origine) et sommets déplacés `m` (`{ clé : [du, dv] }`, plus `dn` selon la normale une fois aplatis, en mètres), ajoutés `x` (`[arête, position]`, clés `x0`, `x1`…) et supprimés `r` (clés), plan d'aplatissement `p` (normale et distance), zone `i` qui l'a absorbée, `b` = 1 si la forme a été appliquée, groupe `gr` = 1 et `g` (identifiant commun aux zones liées), `P` contour en polygones, `e` = 1 si le mur n'est coupé que le long de ce contour |
| `geo` | Forme appliquée d'une façade, à la place de celle de `default.json` : polygones de sommets (format décrit dans `app.js`, fonction `tris`) |
| `cotes`, `coteOpt` | Niveaux, repères, cotes libres et cartouche |
| `names` | Noms donnés aux photos de départ |

Un brouillon de l'administrateur est aussi gardé dans son navigateur (`localStorage`, clé `facades3d-v1`). Le plus récent des deux est rechargé à l'ouverture.

## Dépendances

- PHP 8.0 ou plus récent, avec la fonction `mail()` active
- Three.js 0.170.0, depuis jsDelivr
- Police Archivo, depuis Google Fonts

## Mise en ligne

Adresse prévue : <https://app.guigui.fr/PetitChateau-Chanzy-3D-Viewer/>

### Automatique (GitHub Actions)

| Workflow | Déclenchement | Effet |
|---|---|---|
| **Déploiement** | chaque commit sur `main` qui touche l'application | copie l'application en production par FTP, sans `db/`, `modele/`, `photos/` ni `textures/` |
| **Récupération des données** | à la main : onglet *Actions*, *Run workflow* | copie `db/`, `modele/`, `photos/` et `textures/` de la production dans `main`, sans relancer le déploiement |

- Secrets du dépôt : `FTP_HOST`, `FTP_USER`, `FTP_PASS`. Si la connexion FTP n'arrive pas dans le dossier du site, indiquer ce dossier dans la variable de dépôt `FTP_DIR` (*Settings*, *Secrets and variables*, *Actions*, *Variables*).
- Aucun des deux ne supprime de fichier : un fichier retiré d'un côté reste de l'autre.
- Une modification de `db/default.json` dans git n'est pas déployée : la copier à la main. La récupération la remplace par la version de production.
- `private/` (sessions, liens de connexion) n'est jamais récupéré.

### Première installation

1. Copier le dossier sur l'hébergement, sans `.git` ni les archives ZIP.
2. Rendre `db/`, `private/` et `photos/` inscriptibles par PHP.
3. Vérifier que `private/liens.php` et `private/sessions/` ne sont pas accessibles par le web. Les `.htaccess` fournis supposent un serveur Apache.
4. Se connecter, puis « Importer un projet » pour reprendre un ZIP existant et « Enregistrer ».

Une nouvelle copie des fichiers ne doit pas écraser `db/saved.json` ni supprimer les photos importées dans `photos/`.

## Test en local

```powershell
$env:APP_BASE_URL='http://127.0.0.1:8765/'; $env:APP_MAIL_LOG="$env:TEMP\mail.txt"; php -S 127.0.0.1:8765
```

L'icône personne bascule alors directement entre visiteur et administrateur, sans lien ni e-mail. Cette bascule n'existe que sur le serveur de test de PHP, ouvert depuis le poste lui-même. Pour essayer aussi l'envoi du lien, il est écrit dans `mail.txt` au lieu d'être envoyé. Ce serveur ignore les `.htaccess` : il ne sert qu'aux tests.

## Précautions

- Une partie des photos vient de Google Maps, dont les conditions restreignent la réutilisation. Les remplacer par des photos personnelles avant tout dépôt officiel.
- Les hauteurs d'étage marquées « ~ » sont estimées sur photo, à vérifier sur place.
