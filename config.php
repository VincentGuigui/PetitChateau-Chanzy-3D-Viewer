<?php
// Réglages du serveur. Les variables d'environnement servent aux tests en local.
return [
    'admin_email' => 'vincent@guigui.fr',
    // Adresse publique du site : le lien de connexion est construit avec elle, jamais avec l'en-tête Host.
    'base_url'    => getenv('APP_BASE_URL') ?: 'https://app.guigui.fr/PetitChateau-Chanzy-3D-Viewer/',
    'mail_from'   => 'no-reply@guigui.fr',
    // Si renseigné, les courriels sont écrits dans ce fichier au lieu d'être envoyés.
    'mail_log'    => getenv('APP_MAIL_LOG') ?: '',
];
