# Roux — démarrer une PWA sur iPad

Ce dépôt contient un petit point de départ en HTML, CSS et JavaScript : `index.html`, `manifest.json` et `sw.js`.

## Choisir l’éditeur

Pour une PWA statique simple, choisissez **github.dev** : il s’ouvre directement dans Safari, sans installation ni configuration de machine. Connectez-vous à GitHub, puis ouvrez `https://github.dev/OWNER/REPO` en remplaçant `OWNER/REPO` par le propriétaire et le nom de ce dépôt. Vous pouvez aussi ouvrir le dépôt sur GitHub et choisir **.** dans le menu du clavier si cette touche est disponible.

**Codespaces** est l’alternative si vous avez besoin d’un terminal, d’un serveur de développement ou d’outils qui ne fonctionnent pas dans github.dev. Il démarre une machine distante et peut consommer votre quota d’utilisation; ce n’est généralement pas nécessaire pour modifier ces trois fichiers. L’offre étudiante ne change pas les étapes de base et les quotas Codespaces peuvent varier.

## Modifier les fichiers avec l’écran tactile

1. Dans l’Explorateur à gauche, ouvrez `index.html`, `manifest.json` ou `sw.js` et touchez le texte à modifier.
2. Pour créer un autre fichier, touchez l’icône **Nouveau fichier** dans l’Explorateur, saisissez son nom (par exemple `styles.css`), puis validez. Ajoutez ensuite son contenu.
3. Les trois fichiers de départ sont déjà créés. `index.html` est la page, `manifest.json` décrit l’application installable et `sw.js` met en cache les fichiers pour les visites suivantes.
4. github.dev sert à éditer, pas à lancer un serveur local. Pour vérifier le comportement hors ligne et l’ajout à l’écran d’accueil sur iPad, publiez le site en HTTPS, par exemple avec GitHub Pages, puis ouvrez son URL publiée dans Safari. Dans Safari, utilisez **Partager > Sur l’écran d’accueil**. Le service worker nécessite HTTPS (ou `localhost` en développement).

## Retrouver son travail après avoir fermé l’onglet

- Rouvrez `https://github.dev/OWNER/REPO` dans Safari avec le même compte et la même branche. Les modifications non validées sont conservées dans le stockage du navigateur; elles ne sont pas encore dans GitHub et peuvent être perdues si les données du site sont effacées ou si vous changez de navigateur/appareil.
- Pour conserver le travail durablement et le retrouver sur un autre appareil, faites un commit et poussez-le vers GitHub. Les fichiers déjà poussés restent dans le dépôt même après la fermeture de l’onglet.
- Si vous avez utilisé Codespaces, rouvrez le même dépôt puis le même Codespace. Ne le supprimez pas avant d’avoir poussé vos modifications.

## Enregistrer (commit et push)

1. Touchez l’icône **Contrôle de code source** (branche) dans la barre latérale. La liste montre les fichiers modifiés.
2. Touchez la zone de message, saisissez un résumé, par exemple `Ajoute le point de départ PWA`.
3. Touchez **Commit** (ou **Commit & Push** si ce bouton est proposé) et confirmez si demandé. Au premier commit, choisissez éventuellement **Publish Branch**.
4. Si le commit n’a pas poussé les changements, touchez **Synchroniser les modifications** / **Sync Changes** et confirmez le push. Vérifiez ensuite que le commit apparaît dans le dépôt GitHub.

Sans clavier externe, les champs tactiles et le clavier à l’écran suffisent pour ces changements. Les raccourcis clavier sont facultatifs. Si l’éditeur ou le push est difficile à utiliser dans Safari, l’application GitHub permet de modifier un fichier à la fois, mais pas de tester une PWA; vous pouvez aussi utiliser Codespaces dans Safari.
