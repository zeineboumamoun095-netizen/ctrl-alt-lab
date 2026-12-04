# Ctrl+Alt+Lab — Nuit de l'Info 2026

Dossier de préparation pour le défi **« Ctrl+Alt+Lab : donnez vie à un objet connecté imaginaire »** (myDiL, fablab de l'EPSI Lille).

> **État : base technique générique, fonctionnelle et testée (1er décembre 2026).**
> Elle ne contient **rien de lié au sujet national** : un moteur de simulation, une interface et un pack
> d'exemple neutre. Le choix de démarrer avant la Nuit est expliqué dans [docs/00-reglement.md](docs/00-reglement.md).

## Démarrer

```bash
npm install          # une seule fois
npm run dev          # site de démonstration : http://localhost:5173
npm test             # 28 tests : moteur (déterminisme, capteur menteur…), pack du Gardien de vitrine, langues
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
- Responsive (ordinateur et téléphone), thème clair et sombre (bouton dans la barre du haut, choix mémorisé), `prefers-reduced-motion`, annonces `aria-live`.
- Trois langues : français, anglais, arabe (de droite à gauche). Lien direct : `?lang=ar&theme=dark`. Sur la balise : attributs `lang="fr|en|ar"` et `theme="light|dark"` ; changer de langue ne relance pas la simulation.
- API pour le site hôte : événements, `getContext()`, `request('fork', …)`, `highlight()`.

## L'objet de la Nuit : le Gardien de vitrine

Pack [src/mission/vitrine.ts](src/mission/vitrine.ts), chargé par défaut. Sujet retenu : le musée des réussites de l'Humanité.

- **Ce que c'est** : une balise de conservation LoRa posée dans la vitrine 07 de la salle 3, à côté d'un tirage papier original sensible à la lumière.
- **Ce qu'il mesure** : la lumière sur la pièce (lx), la dose reçue depuis le matin (lx·h), la température et l'humidité dans la vitrine.
- **Pourquoi** : la lumière décolore le papier de façon irréversible et cumulative ; la chaleur et l'air sec le font gondoler.
- **Données** : horloge du musée (départ 10 h 30), spots allumés de 9 h 45 à 18 h, jour par la verrière l'après-midi, passages nuageux (dérive lente aléatoire), couplages physiques (soleil → chaleur → air plus sec dans la vitrine fermée), dose remise à zéro chaque matin.
- **Seuils** : 120 lx (incident), 250 lx (critique), pente de lumière, budget de 500 lx·h par jour, 24 °C, humidité sous 42 % ou au-dessus de 57 % / 62 %.
- **Réactions** : alertes avec hystérésis, émission radio immédiate à chaque changement d'état, moment de bascule, et **réflexe automatique** : sans réponse 3 min après le passage en critique, le Gardien ferme lui-même le volet.
- **Bouton « Simuler un dépassement »** : 340 lx d'un coup sur la pièce ; le seuil réagit sans attendre sa durée minimale.

Ajouts génériques du moteur (utilisables par n'importe quel pack) : `profile` (cycle quotidien), `wander` (dérive d'Ornstein-Uhlenbeck), `dailyReset`, couplage `raw`, bornes de capteur, `rule.auto`, `overshoot`, `sim.clockStartS`.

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

## Principes non négociables

1. **Une fonctionnalité spectaculaire et fiable** plutôt que dix superficielles.
2. **Aucun service payant**, aucun compte requis, fonctionne hors ligne.
3. **Données simulées explicitement identifiées** (badge « SIMULÉ » permanent, champ `source: "sim"`).
4. **Le sujet national n'est pas inventé** : tout ce qui en dépend tient dans un seul fichier de configuration.
5. **L'objet est le héros de l'écran**, pas un tableau de jauges.
