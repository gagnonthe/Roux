# La Grande Roue

Jeu original de roue et de lettres : le grand écran affiche le plateau, et les
joueurs utilisent leur téléphone pour rejoindre une salle et jouer leur tour.

## Configuration du multijoueur

Le site statique est publié avec GitHub Pages. La synchronisation entre appareils
utilise les canaux temps réel publics de Supabase.

1. Crée un projet gratuit sur [supabase.com](https://supabase.com/).
2. Dans le tableau de bord Supabase, ouvre **Project Settings → API**.
3. Copie l'URL du projet et sa clé **publishable** (ou l'ancienne clé `anon`).
4. Colle-les dans `config.js`, dans `supabaseUrl` et `supabaseAnonKey`.
5. Commit et pousse les changements, puis ouvre le site GitHub Pages sur l'écran
   principal et les téléphones.

La clé publishable/anon est destinée au navigateur. **N'utilise jamais la clé
`service_role`** dans ce dépôt.

Crée une salle sur le grand écran, puis fais rejoindre les joueurs avec le code
affiché. Le grand écran lance la manche. À leur tour, les joueurs tournent la
roue depuis leur téléphone, choisissent une lettre ou proposent la phrase.

Les salles sont temporaires : l'état du jeu reste en mémoire sur l'écran qui a
créé la salle. Si cet écran ferme la page ou perd sa connexion, il faudra créer
une nouvelle salle. C'est un prototype convivial, pas un jeu sécurisé contre la
triche.
