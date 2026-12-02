# Ctrl+Alt+Lab — Nuit de l'Info 2026

Dossier de préparation pour le défi **« Ctrl+Alt+Lab : donnez vie à un objet connecté imaginaire »** (myDiL, fablab de l'EPSI Lille).

> **État : base technique générique, fonctionnelle et testée (1er décembre 2026).**
> Elle ne contient **rien de lié au sujet national** : un moteur de simulation, une interface et un pack
> d'exemple neutre. Le choix de démarrer avant la Nuit est expliqué dans [docs/00-reglement.md](docs/00-reglement.md).

## Démarrer

```bash
npm install          # une seule fois
npm run dev          # site de démonstration : http://localhost:5173
npm test             # 15 tests du moteur (déterminisme, scénarios, capteur menteur…)
npm run build        # version compilée dans app/ : à lancer et commiter avant chaque push (GitHub Pages la sert telle quelle)
npm run build:lib    # dossier dist-lib/ à copier dans le site du sujet (la 3D y est un fichier à part)
```

Intégration dans le site du sujet national (copier tout le dossier `dist-lib/`) :

```html
<script type="module" src="et-si.js"></script>
<et-si-twin></et-si-twin>
```

Changer de mission le jour J : écrire `src/mission/<sujet>.ts` sur le modèle de `src/mission/neutral.ts`,
puis `document.querySelector('et-si-twin').pack = monPack`.
Les couleurs se règlent avec les tokens CSS `--twin-*` sur la balise.

## Ce qui fonctionne déjà

- Moteur déterministe : monde physique simple, capteurs imparfaits (bruit, retard), objet réaliste (radio, pertes de paquets, batterie qui s'use plus vite quand l'objet émet plus souvent).
- États normal / incident / critique **calculés**, jamais forcés ; alertes avec hystérésis, durée minimale et pente.
- **Futurs parallèles** : comparaison de deux décisions sur 30 minutes simulées, avec bilans concrets (en 26 ms environ).
- **Capteur menteur** : la balise distingue une panne de capteur d'un vrai danger, et ne s'alarme pas de ses propres coupures.
- Perturbations par glisser-déposer (ou clic, ou clavier), ralenti au moment de bascule, frise pour remonter le temps, guide de 6 étapes.
- **Vue 3D** (Three.js, sans modèle à charger) : on tourne autour de l'objet, la LED et sa lumière suivent l'état, une onde part de l'antenne à chaque émission réelle, un volet jaune s'ouvre sur un capteur jugé suspect, les perturbations apparaissent sur des socles au sol. Bascule 2D / 3D, 2D par défaut sur téléphone ou si les animations sont réduites, retour automatique à la 2D sans WebGL.
- Responsive (ordinateur et téléphone), thème clair et sombre, `prefers-reduced-motion`, annonces `aria-live`.
- API pour le site hôte : événements, `getContext()`, `request('fork', …)`, `highlight()`.

**Pas encore fait** : le pack lié au sujet national (au lancement de la Nuit).

## Le projet en une phrase

**« Et si ? »** : un objet connecté dont le jumeau numérique ne se contente pas de **montrer** ce qui se passe :
il permet de **dédoubler le futur** pour comparer deux décisions avant de les prendre.

## Documents

| Fichier | Contenu |
|---|---|
| [docs/00-reglement.md](docs/00-reglement.md) | Ce que dit (et ne dit pas) le règlement, décision prise |
| [docs/01-concept.md](docs/01-concept.md) | Concept retenu, fonctionnement, différenciation, effet waouh |
| [docs/02-architecture.md](docs/02-architecture.md) | Architecture technique, modules, choix, dépendances |
| [docs/03-mission-pack.md](docs/03-mission-pack.md) | Schéma du « pack de mission » : la seule partie à réécrire selon le sujet national |
| [docs/04-integrations.md](docs/04-integrations.md) | **Mis de côté** : idées d'intégration avec d'autres défis, pour plus tard |
| [docs/05-plan-nuit.md](docs/05-plan-nuit.md) | Déroulé heure par heure, rôles, plan B, checklist de rendu |
| [docs/06-mcp.md](docs/06-mcp.md) | Serveur MCP : une IA utilise le jumeau comme un visiteur |

## Défi MCP : une IA utilise le jumeau

`npm install`, puis ouvrir le dossier dans Claude Code (`.mcp.json` fourni). Pour Claude Desktop, Cursor ou Copilot : `npm run build:mcp`.
L’IA peut poser des perturbations, avancer le temps et **comparer deux futurs** en langage naturel.
Détails, outils et démo : [docs/06-mcp.md](docs/06-mcp.md).

## Principes non négociables

1. **Une fonctionnalité spectaculaire et fiable** plutôt que dix superficielles.
2. **Aucun service payant**, aucun compte requis, fonctionne hors ligne.
3. **Données simulées explicitement identifiées** (badge « SIMULÉ » permanent, champ `source: "sim"`).
4. **Le sujet national n'est pas inventé** : tout ce qui en dépend tient dans un seul fichier de configuration.
5. **L'objet est le héros de l'écran**, pas un tableau de jauges.
