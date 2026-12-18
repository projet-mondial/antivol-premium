# ANTIVOL PREMIUM — mise à jour 0.7.2

- Ajout de la commande `REQUEST_PHOTO` envoyée au connecteur Android associé.
- Capture frontale déclenchée par la commande du propriétaire, sans appui sur le déclencheur du téléphone ; le service caméra doit avoir été activé depuis l’application au premier plan.
- Image compressée en JPEG et transmise au serveur avec le jeton propre à l'appareil.
- Stockage Supabase privé `antivol-photos`, table de métadonnées `antivol_photos`, sans accès direct anon/authenticated.
- Galerie propriétaire dans l'espace web : liens signés 5 minutes et suppression d'une photo.
- Edge Function `antivol-api` version 14.

## Publication

Le paquet est destiné à GitHub Pages. Voir `DEPLOYER-SUR-GITHUB-PAGES.md`.

## Limites importantes
La capture n’est pas invisible : la notification persistante du service et l’indicateur de confidentialité Android restent visibles. La commande ne fonctionne que si le téléphone est en ligne, si la caméra est autorisée et si le mode caméra a été activé depuis l’application pendant qu’elle était au premier plan. Android ou le fabricant peut refuser l’accès, notamment sur écran verrouillé. L’APK est une version debug pour tests et doit être validée sur appareil physique.


## Version 0.8 — enrichissement cartographique GPS
- Adresse inversée par Geoapify pour le relevé sélectionné.
- Recherche des établissements et repères proches dans un rayon de 350 m, avec distance à vol d’oiseau calculée depuis les coordonnées du relevé.
- Calcul d’itinéraire piéton Geoapify, affichage de la ligne sur la carte et des instructions réellement retournées.
- Lien d’ouverture de l’itinéraire dans OpenStreetMap.
- Conservation de l’adresse, des lieux proches et des itinéraires dans `antivol_location_enrichment` via l’Edge Function `antivol-api` version 16.
- Historique : distinction entre date de capture Android, date de réception serveur, précision GPS et fournisseur de localisation.
- La clé Geoapify est renseignée dans `antivol-config.js` et doit être limitée aux domaines autorisés dans le tableau de bord Geoapify.
