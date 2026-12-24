# Façades texturées 3D

Éditeur 3D d'un immeuble : un modèle LiDAR habillé de photos redressées, avec élévations cotées et exports. Tout le calcul se fait dans le navigateur. Aucun appel à une IA, aucune clé d'API.

## Fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | Page, styles, panneaux et boîtes de dialogue |
| `app.js` | Scène 3D, textures, poignées, découpes, sauvegarde, imports et exports |
| `warp.js` | Homographies, redressement des photos, masque du ciel, lecture et écriture ZIP |
| `cotes.js` | Élévations cotées, export PDF et PNG |
| `db/data.json` | Géométrie du bâtiment, liste des photos de départ, textures de départ, fichiers supprimés (`retired`) |
| `photos/` | Photos de départ encore utilisées (4 sur 14 à l'origine) |

## Fonctions

- **3D** : navigation, sélection, déplacement, taille, rotation et perspective des textures
- **Découper, Pousser / tirer** : décaler une partie de mur
- **3D/Texture** : choisir la zone de la photo à redresser
- **Élévation cotée** : planche à l'échelle, niveaux, cotes libres, PDF
- **Exports** : GLB texturé, texture en PNG, projet complet en ZIP (réimportable)

## Repères

- Coordonnées du modèle en mètres : X est, Y nord, Z haut. L'origine est à lon 2.40322171, lat 48.82697184, altitude 50,43 m NGF.
- Sur une façade, `u` est la distance depuis la gauche et `v` la hauteur, en mètres.
- Pour la toiture : `u = X + 36`, `v = Y + 17`.
- Façades : `chanzy`, `angle`, `chateau`, `valmy`, `cour`, `toit`.

## Données enregistrées

La base contient un seul document, `etats/courant` :

- `t` : date d'enregistrement, en millisecondes
- `json` : état complet, sous forme de texte JSON

Contenu de l'état :

| Clé | Contenu |
|---|---|
| `decals` | Textures, du fond vers l'avant : `src` (4 coins dans la photo, en pixels), `dst` (4 coins sur la façade, en mètres), façade, photo, rendu |
| `photos` | Photos importées : `id`, `name`, `asset` (identifiant du fichier) |
| `relief` | Zones découpées et leur décalage |
| `cotes`, `coteOpt` | Niveaux, repères, cotes libres et cartouche |
| `names` | Noms donnés aux photos de départ |

Un brouillon est aussi gardé dans le navigateur (`localStorage`, clé `facades3d-v1`). Le plus récent des deux est rechargé à l'ouverture.

## Dépendances

- Services claude.ai : `db` (enregistrement), `assets` (photos importées), `downloads` (téléchargements)
- Three.js 0.170.0, depuis jsDelivr
- Police Archivo, depuis Google Fonts

## Utilisation hors de claude.ai

1. Exporter le projet en ZIP.
2. Servir ce dossier avec un serveur web, par exemple `python3 -m http.server`. Ouvrir `index.html` directement ne fonctionne pas.
3. Importer le ZIP.

Limite connue : l'enregistrement passe alors par `localStorage`, environ 5 Mo. C'est insuffisant avec beaucoup de photos importées.

## Précautions

- Une partie des photos vient de Google Maps, dont les conditions restreignent la réutilisation. Les remplacer par des photos personnelles avant tout dépôt officiel.
- Les hauteurs d'étage marquées « ~ » sont estimées sur photo, à vérifier sur place.
