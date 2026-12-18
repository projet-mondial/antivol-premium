# ANTIVOL PREMIUM — package complet GitHub Pages

Ce dossier est le paquet web consolidé. La base fonctionnelle est la version V0.8, qui reprend les fonctions précédentes et ajoute l'enrichissement cartographique. Les anciennes archives ne doivent pas être déposées séparément sur le site : cela créerait des fichiers concurrents.

## Publication GitHub Pages

1. Déposer le contenu de ce dossier à la racine du dépôt `projet-mondial/antivol-premium` (le fichier `index.html` doit être à la racine).
2. Dans GitHub : Settings → Pages → Build and deployment → Deploy from a branch → `main` → `/ (root)`, puis Save. Si le dépôt est configuré avec GitHub Actions, utiliser le workflow Pages prévu par le dépôt.
3. Adresse attendue : https://projet-mondial.github.io/antivol-premium/

## Authentification Google / Supabase

Dans Supabase → Authentication → URL Configuration :
- Site URL : `https://projet-mondial.github.io/antivol-premium/`
- Redirect URL autorisée : `https://projet-mondial.github.io/antivol-premium/**`

Dans Google Cloud → OAuth client Web :
- Origine JavaScript autorisée : `https://projet-mondial.github.io`
- URI de redirection autorisée : `https://ggpldvfdwlwrskvmadxh.supabase.co/auth/v1/callback`

Conserver le callback Supabase ci-dessus. Ne jamais placer le secret OAuth Google dans les fichiers du site.

## Clé Geoapify

La clé Geoapify est visible dans le navigateur. Restreindre ses domaines autorisés à `https://projet-mondial.github.io/*` et activer uniquement les API nécessaires (Geocoding, Places, Routing). Si une clé a été exposée publiquement sans restriction, la renouveler.

## Contenu

- `index.html`, `app.js`, `styles.css` : interface web et logique principale.
- `antivol-cloud-client.js` : communication avec Supabase.
- `antivol-config.js` : configuration publique côté navigateur.
- `downloads/ANTIVOL_PREMIUM.apk` : APK de test fournie avec cette archive (voir `INSTALLER-ANDROID.md`).

Le site statique nécessite toujours le projet Supabase et ses tables, règles, bucket privé et Edge Function configurés. Le simple dépôt GitHub Pages ne crée pas ces ressources serveur.
