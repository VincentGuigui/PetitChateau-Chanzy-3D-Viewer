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

## Accès

| | Visiteur | Administrateur |
|---|---|---|
| Vue 3D, export PNG de la vue | oui | oui |
| Élévation cotée, export PDF et PNG | oui | oui |
| Édition, enregistrement, import, export GLB et ZIP | non | oui |

L'icône personne, en haut à droite, demande l'e-mail de l'administrateur. Si c'est celui de `config.php`, un lien de connexion est envoyé : valable 15 minutes, une seule fois, un envoi par minute au plus. La session dure 30 jours.

## Fonctions (administrateur)

- **3D** : navigation, sélection, déplacement, taille, rotation et perspective des textures
- **Face, Pousser / tirer** : choisir une face ou tracer une zone, puis la décaler
- **Incliner** : pencher une zone découpée autour d'un de ses 4 bords (charnière)
- **3D/Texture** : choisir la zone de la photo à redresser
- **Élévation cotée** : planche à l'échelle, niveaux, cotes libres, PDF
- **Exports** : GLB texturé, texture en PNG, projet complet en ZIP (réimportable)

## Repères

- Coordonnées du modèle en mètres : X est, Y nord, Z haut. L'origine est à lon 2.40322171, lat 48.82697184, altitude 50,43 m NGF.
- Sur une façade, `u` est la distance depuis la gauche et `v` la hauteur, en mètres.
- Pour la toiture : `u = X + 36`, `v = Y + 17`.
- Façades : `chanzy`, `angle`, `chateau`, `valmy`, `cour`, `toit`.

## Données enregistrées

« Enregistrer » écrit `db/saved.json`, que tous les visiteurs lisent :

- `t` : date d'enregistrement, en millisecondes
- `json` : état complet, sous forme de texte JSON

Tant que ce fichier n'existe pas, les textures de départ de `db/default.json` sont affichées.

Contenu de l'état :

| Clé | Contenu |
|---|---|
| `decals` | Textures, du fond vers l'avant : `src` (4 coins dans la photo, en pixels), `dst` (4 coins sur la façade, en mètres), façade, photo, rendu |
| `photos` | Photos importées : `id`, `name`, `asset` (nom du fichier dans `photos/`) |
| `relief` | Zones découpées : décalage `d` (m), inclinaison `t` (degrés) et charnière `h` (`b`, `t`, `l`, `r`) |
| `cotes`, `coteOpt` | Niveaux, repères, cotes libres et cartouche |
| `names` | Noms donnés aux photos de départ |

Un brouillon de l'administrateur est aussi gardé dans son navigateur (`localStorage`, clé `facades3d-v1`). Le plus récent des deux est rechargé à l'ouverture.

## Dépendances

- PHP 8.0 ou plus récent, avec la fonction `mail()` active
- Three.js 0.170.0, depuis jsDelivr
- Police Archivo, depuis Google Fonts

## Mise en ligne

Adresse prévue : <https://app.guigui.fr/PetitChateau-Chanzy-3D-Viewer/>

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
