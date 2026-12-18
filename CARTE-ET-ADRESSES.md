# Carte, adresses, lieux proches et itinéraires — ANTIVOL PREMIUM

## Carte interactive
La carte utilise MapLibre GL JS et le style OpenFreeMap Liberty (données OpenStreetMap). Elle permet le déplacement, le zoom et le recentrage sur le relevé sélectionné.

## APIs Geoapify nécessaires
Créer une clé de projet Geoapify et activer :
- Geocoding API (Reverse Geocoding) : transforme latitude/longitude en adresse ;
- Places API : identifie les établissements et repères cartographiques proches ;
- Routing API : calcule un itinéraire piéton et les instructions disponibles.

Configurer `geoapifyApiKey` dans `antivol-config.js`. La clé est publique côté navigateur : restreindre impérativement les domaines autorisés à `https://projet-mondial.github.io/*` et aux domaines de prévisualisation effectivement utilisés. Ne jamais y placer une clé secrète Supabase.

## Données conservées
Les points GPS restent dans `antivol_locations`. Les informations dérivées (adresse, lieux proches, itinéraires choisis) sont conservées dans `antivol_location_enrichment`, reliées au relevé d'origine et au propriétaire. L'historique distingue l'heure de capture Android de l'heure de réception par le serveur.

## Limites et exactitude
Les noms, établissements et indications sont affichés uniquement lorsqu'ils sont retournés par Geoapify. La distance affichée pour un lieu proche est calculée entre les coordonnées GPS du relevé et le point cartographique du lieu. La précision GPS (± mètres) reste celle communiquée par Android ; elle ne garantit pas la précision de la base cartographique. Si la couverture ne permet pas d'identifier un lieu ou de fournir des instructions, le site l'indique sans inventer de rue ni de direction.
