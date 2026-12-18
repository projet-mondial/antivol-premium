# ANTIVOL PREMIUM — source récupérée

Base récupérée depuis l'archive conservée dans la bibliothèque du projet : `ANTIVOL_PREMIUM_SITE_PHOTO_SELFIE_BOUTONS_V0.7.2.zip`.

Cette version conserve la structure et les fonctions existantes du site (authentification Google/Supabase, appareils associés, historique GPS, réglage des intervalles, galerie photo, carte OpenFreeMap/MapLibre).

La version 0.8 ajoute l'enrichissement cartographique Geoapify (adresse, lieux proches, itinéraire piéton), la conservation des informations associées à chaque relevé dans Supabase et les métadonnées de capture/réception.

La clé Geoapify est configurée dans `antivol-config.js`. Restreignez-la au domaine `https://projet-mondial.github.io/*` et activez Geocoding, Places et Routing.
