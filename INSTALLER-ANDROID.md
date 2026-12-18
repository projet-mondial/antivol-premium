# Télécharger ANTIVOL PREMIUM pour Android

Le bouton « Télécharger l’application Android » pointe vers `downloads/ANTIVOL_PREMIUM.apk`.

Cette livraison est une APK de débogage compilée par GitHub Actions (version 0.7.2). Elle convient aux tests et n'est pas encore une version de production signée pour Google Play.

Si Android bloque l'installation :
1. Ouvrir le fichier APK depuis le navigateur ou le gestionnaire de fichiers utilisé pour le télécharger.
2. Autoriser temporairement « Installer des applications inconnues » pour cette source, si Android le demande.
3. Revenir à l'installation et vérifier que le téléphone dispose d'assez d'espace.
4. Si l'installation échoue encore, relever le message précis du programme d'installation (ou utiliser le journal d'installation ADB) : le message générique seul ne donne pas la cause.

Compatibilité déclarée : Android 8.0 ou ultérieur (API 26+). L'installation doit encore être confirmée sur les modèles réels ciblés.

## Demande de photo et galerie privee
Le propriétaire déclenche le selfie depuis le tableau de bord : le connecteur utilise la caméra frontale automatiquement, sans appui sur le déclencheur du téléphone. Pour cela, le propriétaire doit avoir accordé l’autorisation caméra et démarré la protection depuis l’application avec le mode caméra actif. La notification persistante du service et l’indicateur de confidentialité Android restent visibles. La photo est transmise au stockage privé Supabase et consultable dans « Galerie photo ». Android ou le fabricant peut refuser la capture, notamment si le service caméra n’est pas actif, si l’appareil est hors ligne ou si le système bloque l’accès.
