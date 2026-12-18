# Authentification ANTIVOL PREMIUM — Google uniquement

- Création de compte et connexion : bouton « Continuer avec Google ».
- L’utilisateur doit réutiliser le même compte Google pour retrouver son compte et ses appareils.
- Aucun mot de passe ANTIVOL PREMIUM, récupération par e-mail, OTP ou SMS n'est utilisé dans ce parcours.

## Configuration Supabase / Google

- Supabase Auth → Sign In / Providers → Google : activé avec le Client ID et le Client Secret créés dans Google Cloud.
- URL de retour OAuth Google : `https://ggpldvfdwlwrskvmadxh.supabase.co/auth/v1/callback`
- Supabase Auth → URL Configuration → Site URL : `https://projet-mondial.github.io/antivol-premium/`
- URL de redirection autorisée : `https://projet-mondial.github.io/antivol-premium/**`
- Google Cloud → OAuth client Web : origine JavaScript `https://projet-mondial.github.io` et URI de redirection ci-dessus.

## Sécurité

Le code client utilise une clé publique Supabase. Le secret OAuth Google reste exclusivement dans les paramètres Supabase. Restreindre la clé Geoapify au domaine GitHub Pages.
