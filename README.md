# Forge de Cartes — guide de déploiement

Cette appli est une PWA (web app installable) qui fonctionne **hors-ligne** une fois installée.
Le partage de cartes entre amis se fait par QR code ou par fichier (AirDrop / iMessage), pas par internet.

## 1. Mettre l'appli en ligne (une seule fois, gratuit)

Il faut une adresse `https://` pour que l'iPhone accepte de l'installer sur l'écran d'accueil.
GitHub Pages est gratuit et suffit largement.

1. Va sur https://github.com et crée un compte (si tu n'en as pas déjà un).
2. Crée un nouveau dépôt (bouton "New repository"), nomme-le par exemple `forge-de-cartes`, coche "Public".
3. Sur la page du dépôt, clique "Add file" → "Upload files", et dépose **tous les fichiers** de ce dossier
   (`index.html`, `styles.css`, `app.js`, `manifest.json`, `sw.js`, `icon-192.png`, `icon-512.png`).
   Sélectionne-les tous d'un coup avec le sélecteur de fichiers (⌘A dans le Finder) — plus besoin de gérer de sous-dossier.
4. Clique "Commit changes".
5. Va dans l'onglet "Settings" du dépôt → section "Pages" (dans le menu de gauche).
6. Sous "Build and deployment", choisis "Deploy from a branch", branche `main`, dossier `/root`, puis "Save".
7. Attends 1-2 minutes. GitHub te donne une adresse du type :
   `https://tonpseudo.github.io/forge-de-cartes/`

## 2. Installer l'appli sur ton iPhone

1. Ouvre l'adresse ci-dessus dans **Safari** (important : pas Chrome, l'installation iOS passe par Safari).
2. Appuie sur le bouton de partage (carré avec flèche vers le haut).
3. Choisis "Sur l'écran d'accueil".
4. L'icône apparaît comme une vraie appli. Ouvre-la de là — elle tourne en plein écran, sans barre Safari.

## 3. Envoyer le lien à tes amis

- Envoie-leur simplement l'adresse `https://tonpseudo.github.io/forge-de-cartes/` par iMessage.
- Ils l'ouvrent dans Safari sur leur iPhone et font la même manip : partager → "Sur l'écran d'accueil".
- Une fois installée, l'appli fonctionne sans connexion — plus besoin d'internet ensuite (sauf pour
  réinstaller ou récupérer une mise à jour que tu aurais publiée).

## 4. Échanger des cartes en vrai

- **Par QR code** : dans l'app, onglet Création ou Collection, bouton 🔗 sur une carte → "Générer le QR code".
  Ton ami fait Profil → "Scanner un QR" et pointe sa caméra. La carte (sans l'image) arrive chez lui.
- **Par fichier (AirDrop / iMessage)** : bouton 🔗 → "Exporter en fichier", puis partage le fichier `.json`
  obtenu par AirDrop. Ton ami fait Profil → "Importer un fichier" et sélectionne ce fichier — image incluse.
- **Exporter tout ton pool d'un coup** : onglet Profil → "Exporter tout mon pool", pratique pour transférer
  toute ta collection de cartes créées à quelqu'un en une seule fois.

## Mettre à jour l'appli plus tard

Remplace les fichiers modifiés dans le dépôt GitHub (Upload files à nouveau, ou "Edit" sur GitHub.com).
Le service worker détecte les nouveaux fichiers et les met à jour automatiquement au prochain lancement
avec internet disponible.
