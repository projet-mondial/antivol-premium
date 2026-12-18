# Historique de consolidation

Le code principal retenu est celui de `ANTIVOL_PREMIUM_SITE_GEOAPIFY_V0.8_CLE_CONFIGUREE`, daté du 17 décembre 2026. Comparaison effectuée avec les archives V0.7.2 (photo/selfie/galerie), OpenFreeMap V3, les paquets V4 et les mises à jour antérieures retrouvées dans la bibliothèque.

La V0.8 contient les fonctions selfie/photo/galerie et historique GPS observées dans V0.7.2, avec en plus l'enrichissement Geoapify : adresse, lieux proches, distances et itinéraires piétons. Les parties plus anciennes ne sont pas copiées par-dessus la V0.8, car cela ferait régresser le code cartographique.

Les anciennes archives ne sont pas imbriquées dans ce ZIP : le but est d'avoir un seul paquet final exploitable, sans doublons de fichiers `index.html`, `app.js` ou `styles.css`.
