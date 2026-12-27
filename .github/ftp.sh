#!/usr/bin/env bash
# Échanges FTP avec la production : ftp.sh deployer | recuperer
# Variables : FTP_HOST, FTP_USER, LFTP_PASSWORD. La connexion doit arriver directement dans le dossier du site.
set -euo pipefail
: "${FTP_HOST:?secret FTP_HOST absent}" "${FTP_USER:?secret FTP_USER absent}" "${LFTP_PASSWORD:?secret FTP_PASS absent}"
export LFTP_PASSWORD

ftp() { # commandes lftp, depuis le dossier du site ; la première erreur arrête tout
  # auto-confirm : en SFTP, la clé du serveur est acceptée sans vérification
  lftp --norc -c "set cmd:fail-exit yes; set net:max-retries 3; set net:timeout 30; set sftp:auto-confirm yes; set xfer:use-temp-file yes; set xfer:temp-file-name .en-cours.*
open --env-password -u \"$FTP_USER\" \"$FTP_HOST\"
$1"
}

# Ne rien écrire ni lire hors du dossier du site
if ! ftp 'cls -1' >/dev/null; then
  echo "::error::Connexion FTP impossible (cause ci-dessus). Vérifier les secrets FTP_HOST, FTP_USER et FTP_PASS."
  exit 1
fi
if ! ftp 'cls -1 api.php app.js' >/dev/null; then
  echo "::error::La connexion FTP n'arrive pas dans le dossier du site : api.php et app.js n'y sont pas."
  exit 1
fi

case ${1:-} in
  deployer)
    src=$(mktemp -d)
    git archive HEAD -- . ':!db' ':!modele' ':!photos' ':!textures' ':!.github' ':!.claude' ':!.gitignore' ':!README.md' | tar -x -C "$src"
    git archive HEAD photos/.htaccess | tar -x -C "$src"
    ftp "mirror -R --transfer-all --no-perms --verbose \"$src\" ." # sans --delete : la production garde ses données
    ;;
  recuperer)
    for d in db modele photos textures; do
      if [ "$d" != db ] && ! ftp "cls -d $d/" >/dev/null 2>&1; then echo "::warning::$d/ absent en production"; continue; fi
      ftp "mirror --transfer-all --no-perms --verbose --exclude '(^|/)\\.' --exclude '\\.(tmp|php|phtml|phar)$' $d $d"
    done
    python3 -c 'import json,os;[json.load(open(f)) for f in ("db/default.json","db/saved.json") if os.path.exists(f)]' # copie incomplète : rien n'est enregistré
    ;;
  *) echo "Usage : ftp.sh deployer | recuperer" >&2; exit 2 ;;
esac
