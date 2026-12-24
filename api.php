<?php
// Backend : connexion par lien magique, état enregistré, photos importées.
declare(strict_types=1);

const LINK_TTL = 900;            // durée de validité d'un lien, en secondes
const SESSION_TTL = 2592000;     // 30 jours
const MAX_STATE = 20000000;
const MAX_PHOTO = 15000000;
const GUARD = "<?php exit; ?>\n"; // rend les fichiers privés illisibles même sans .htaccess

$cfg = require __DIR__ . '/config.php';
$private = __DIR__ . '/private';
$action = $_GET['a'] ?? '';
$post = $_SERVER['REQUEST_METHOD'] === 'POST';

header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function out($data, int $code = 200): void
{
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function fail(int $code, string $message): void
{
    out(['error' => $message], $code);
}

function ensure_dir(string $dir): void
{
    if (!is_dir($dir) && !mkdir($dir, 0700, true) && !is_dir($dir)) {
        fail(500, "Dossier non inscriptible sur le serveur");
    }
}

function write_atomic(string $file, string $data): void
{
    $tmp = $file . '.' . bin2hex(random_bytes(6)) . '.tmp';
    if (file_put_contents($tmp, $data) !== strlen($data) || !rename($tmp, $file)) {
        @unlink($tmp);
        fail(500, "Écriture impossible sur le serveur");
    }
}

function session(array $cfg, string $private): void
{
    ensure_dir("$private/sessions");
    ini_set('session.gc_maxlifetime', (string) SESSION_TTL);
    ini_set('session.use_strict_mode', '1');
    session_save_path("$private/sessions");
    session_name('facades_admin');
    session_set_cookie_params([
        'lifetime' => SESSION_TTL,
        'path' => parse_url($cfg['base_url'], PHP_URL_PATH) ?: '/',
        'secure' => str_starts_with($cfg['base_url'], 'https:'),
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    session_start();
}

function is_admin(array $cfg, string $private): bool
{
    if (!isset($_COOKIE['facades_admin'])) {
        return false;
    }
    session($cfg, $private);
    return ($_SESSION['admin'] ?? '') === $cfg['admin_email'];
}

// L'en-tête X-App ne peut pas être ajouté par un autre site : protection contre le CSRF.
function require_admin(array $cfg, string $private): void
{
    if (($_SERVER['HTTP_X_APP'] ?? '') !== '1') {
        fail(403, 'Requête refusée');
    }
    if (!is_admin($cfg, $private)) {
        fail(401, 'Connexion requise');
    }
}

// Serveur de test de PHP (php -S), ouvert depuis ce poste. Un hébergement n'utilise jamais « cli-server » :
// la connexion sans lien n'y est donc pas possible, quels que soient les en-têtes envoyés.
function is_local(): bool
{
    return PHP_SAPI === 'cli-server'
        && in_array($_SERVER['REMOTE_ADDR'] ?? '', ['127.0.0.1', '::1'], true)
        && preg_match('/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/', $_SERVER['HTTP_HOST'] ?? '') === 1;
}

// Liste des liens en attente, lue et réécrite sous verrou.
function links(string $private, callable $change)
{
    ensure_dir($private);
    $h = fopen("$private/liens.php", 'c+');
    if (!$h || !flock($h, LOCK_EX)) {
        fail(500, "Dossier non inscriptible sur le serveur");
    }
    $list = json_decode(substr((string) stream_get_contents($h), strlen(GUARD)), true) ?: [];
    $list = array_values(array_filter($list, fn($l) => $l['exp'] > time()));
    $result = $change($list);
    ftruncate($h, 0);
    rewind($h);
    fwrite($h, GUARD . json_encode($list));
    fclose($h);
    return $result;
}

function send_link(array $cfg, string $link): bool
{
    $subject = 'Connexion à la Résidence Petit Château/Chanzy';
    $body = "Pour vous connecter, ouvrez ce lien (valable 15 minutes, une seule fois) :\n\n$link\n\n"
        . "Si vous n'avez rien demandé, ignorez ce message.\n";
    if ($cfg['mail_log'] !== '') {
        return file_put_contents($cfg['mail_log'], "To: {$cfg['admin_email']}\n$body", FILE_APPEND) !== false;
    }
    return mail(
        $cfg['admin_email'],
        '=?UTF-8?B?' . base64_encode($subject) . '?=',
        $body,
        "From: {$cfg['mail_from']}\r\nContent-Type: text/plain; charset=utf-8"
    );
}

switch ($action) {
    case 'me':
        out(['admin' => is_admin($cfg, $private), 'local' => is_local()]);

    case 'state':
        header('Content-Type: application/json; charset=utf-8');
        $file = __DIR__ . '/db/saved.json';
        echo is_file($file) ? file_get_contents($file) : 'null';
        exit;

    case 'login':
        if (!$post) {
            fail(405, 'Méthode refusée');
        }
        $in = json_decode((string) file_get_contents('php://input'), true);
        $email = strtolower(trim((string) ($in['email'] ?? '')));
        if ($email === strtolower($cfg['admin_email'])) {
            $token = links($private, function (array &$list) {
                foreach ($list as $l) {
                    if ($l['sent'] > time() - 60) {
                        return null; // un envoi par minute au plus
                    }
                }
                $token = bin2hex(random_bytes(32));
                $list[] = ['hash' => hash('sha256', $token), 'sent' => time(), 'exp' => time() + LINK_TTL];
                $list = array_slice($list, -5);
                return $token;
            });
            if ($token && !send_link($cfg, $cfg['base_url'] . "api.php?a=verify&t=$token")) {
                fail(500, "L'envoi du courriel a échoué");
            }
        }
        out(['ok' => true]); // même réponse pour toute autre adresse

    case 'verify':
        // Le clic sur le lien affiche un bouton : les antivirus de messagerie qui ouvrent les liens ne le consomment pas.
        $token = (string) ($post ? ($_POST['t'] ?? '') : ($_GET['t'] ?? ''));
        $valid = preg_match('/^[0-9a-f]{64}$/', $token) === 1;
        if ($post && $valid) {
            $valid = links($private, function (array &$list) use ($token) {
                foreach ($list as $i => $l) {
                    if (hash_equals($l['hash'], hash('sha256', $token))) {
                        array_splice($list, $i, 1);
                        return true;
                    }
                }
                return false;
            });
            if ($valid) {
                session($cfg, $private);
                session_regenerate_id(true);
                $_SESSION['admin'] = $cfg['admin_email'];
                header('Location: ./', true, 303);
                exit;
            }
        }
        header('Content-Type: text/html; charset=utf-8');
        header('Referrer-Policy: no-referrer');
        echo '<!DOCTYPE html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            . '<title>Connexion</title><body style="font:16px system-ui,sans-serif;text-align:center;padding:15vh 20px">';
        echo $valid && !$post
            ? '<form method="post" action="api.php?a=verify"><input type="hidden" name="t" value="' . $token . '">'
              . '<button style="font:inherit;padding:10px 24px">Se connecter</button></form>'
            : '<p>Ce lien n’est plus valable.</p><p><a href="./">Retour au site</a></p>';
        exit;

    case 'local-login':
        if (!$post || !is_local() || ($_SERVER['HTTP_X_APP'] ?? '') !== '1') {
            fail(403, 'Requête refusée');
        }
        session($cfg, $private);
        session_regenerate_id(true);
        $_SESSION['admin'] = $cfg['admin_email'];
        out(['ok' => true]);

    case 'logout':
        require_admin($cfg, $private);
        $_SESSION = [];
        session_destroy();
        out(['ok' => true]);

    case 'save':
        require_admin($cfg, $private);
        $raw = (string) file_get_contents('php://input');
        $in = strlen($raw) <= MAX_STATE ? json_decode($raw, true) : null;
        $state = is_string($in['json'] ?? null) ? json_decode($in['json'], true) : null;
        if (!is_array($state['decals'] ?? null) || !is_int($in['t'] ?? null)) {
            fail(400, 'État non reconnu ou trop volumineux');
        }
        write_atomic(__DIR__ . '/db/saved.json', json_encode(['t' => $in['t'], 'json' => $in['json']]));
        out(['ok' => true]);

    case 'upload':
        require_admin($cfg, $private);
        $f = $_FILES['photo'] ?? null;
        if (!$f || $f['error'] !== UPLOAD_ERR_OK || $f['size'] > MAX_PHOTO) {
            fail(400, 'Fichier absent ou trop volumineux');
        }
        $info = getimagesize($f['tmp_name']);
        $ext = [IMAGETYPE_JPEG => 'jpg', IMAGETYPE_PNG => 'png', IMAGETYPE_WEBP => 'webp'][$info[2] ?? 0] ?? null;
        if (!$ext) {
            fail(400, "Format d'image non accepté");
        }
        // Photo déjà présente (même taille, même contenu) : son nom est repris, sans copie.
        // « original » est le fichier choisi avant ré-encodage par le navigateur ; il sert à comparer, sans être gardé.
        $hash = hash_file('sha256', $f['tmp_name']);
        foreach ([$f, $_FILES['original'] ?? null] as $candidate) {
            if (!$candidate || $candidate['error'] !== UPLOAD_ERR_OK) {
                continue;
            }
            $wanted = hash_file('sha256', $candidate['tmp_name']);
            foreach (glob(__DIR__ . '/photos/*') as $old) {
                if (filesize($old) === $candidate['size'] && hash_file('sha256', $old) === $wanted) {
                    out(['id' => basename($old)]);
                }
            }
        }
        $name = substr($hash, 0, 32) . ".$ext";
        if (!move_uploaded_file($f['tmp_name'], __DIR__ . "/photos/$name")) {
            fail(500, "Écriture impossible sur le serveur");
        }
        chmod(__DIR__ . "/photos/$name", 0644);
        out(['id' => $name]);

    default:
        fail(404, 'Action inconnue');
}
