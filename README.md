# Gestion Qualité – Mur Rideau

## Présentation

Gestion Qualité – Mur Rideau est une application web développée dans le cadre d'un stage de perfectionnement.

Elle a pour objectif de digitaliser et de faciliter le suivi des opérations de contrôle qualité dans le processus de fabrication et d'assemblage des murs rideaux.

L'application permet aux opérateurs d'enregistrer les opérations de contrôle, d'identifier les ordres de fabrication (OF) et de centraliser les données dans Google Sheets.

## Fonctionnalités

- Identification des opérateurs par ID ou matricule.
- Scan des codes-barres pour récupérer les numéros d'OF.
- Saisie manuelle des numéros d'OF.
- Vérification des codes-barres et des identifiants.
- Sélection des actions de contrôle qualité.
- Identification des employés concernés.
- Enregistrement des opérations dans Google Sheets.
- Centralisation et traçabilité des données.

## Technologies utilisées

**Frontend**
- React
- TypeScript
- HTML5
- CSS3
- Vite

**Backend & Data Management**
- Google Apps Script
- Google Sheets

**Autres outils**
- Git & GitHub
- HTML5 QR Code

## Structure du projet

gestion-qualite/
│
├── components/       # Composants de l'interface
├── services/         # Services et gestion des données
├── App.tsx           # Composant principal
├── index.tsx         # Point d'entrée React
├── index.html        # Page HTML principale
├── gas_index.html    # Interface Google Apps Script
├── code.gs           # Script côté serveur
├── types.ts          # Définitions TypeScript
├── metadata.json     # Métadonnées du projet
├── package.json      # Dépendances et scripts
├── vite.config.ts    # Configuration Vite
└── README.md

## Installation et lancement

### Prérequis
- Node.js
- Bun ou npm
- Un compte Google pour configurer Google Sheets et Apps Script.


### Installation

Cloner le repository :

git clone https://github.com/ghofranekallel/gestion-qualite.git

Accéder au dossier :

cd gestion-qualite

Installer les dépendances :

npm install

Lancer le serveur de développement :

npm run dev

### Fonctionnement général

L'opérateur accède à l'application.

Il s'identifie à l'aide de son ID.

Il scanne ou saisit le numéro de l'ordre de fabrication.

Le système vérifie les informations.

Il sélectionne l'opération de contrôle qualité.

Il valide l'enregistrement.

Les données sont envoyées vers Google Apps Script et enregistrées dans Google Sheets.

### Objectifs du projet

Améliorer le suivi des contrôles qualité.

Réduire les erreurs de saisie manuelle.

Faciliter la traçabilité des opérations.

Centraliser les données de production.

Digitaliser les procédures de contrôle qualité.

Projet réalisé dans le cadre d'un stage d'initiation .
