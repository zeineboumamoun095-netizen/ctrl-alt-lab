# Architecture technique

## Contraintes qui la dictent

- Le jumeau doit vivre **dans l'application du sujet national**, dont la stack est inconnue.
- Le jury **visite le site** sans nous : zéro configuration, zéro serveur, robustesse maximale.
- Le sujet est secret : la partie spécifique doit être **isolée et remplaçable en moins d'une heure**.
- Aucun service payant.

## Vue d'ensemble

```
          ┌───────────────────────── Pack de mission (seul fichier lié au sujet) ─┐
          │ objet · variables du monde · capteurs · causes · actions · règles · KPI │
          └───────────────────────────────┬────────────────────────────────────────┘
                                          ▼
 actions ──► ┌──────────── MOTEUR (pur, déterministe, sans DOM) ─────────────┐
 utilisateur │ step(state, dt, inputs) → state                               │
             │   monde  ─►  capteurs (bruit, latence, dérive, panne)  ─►  mesures
             │   règles ─►  alertes (hystérésis, pente, corrélations) ─►  niveau
             │ fork(state, decisionA, decisionB, horizon) → { A, B, bilan }  │
             └───────────────┬───────────────────────────────────────────────┘
                             ▼  événements typés
                       ┌──── BUS ────┐──► Historique (frise rejouable)
                       └──┬────┬─────┘──► Site hôte (getContext, événements)
                          ▼    ▼
                     Vue 3D   Vue 2D/SVG   Courbes canvas   Vue bifurcation
                          └──── thème = tokens CSS --twin-* ────┘
```

## Le cœur : un moteur pur et déterministe

Tout le reste en découle.

- **`step(state, dt, inputs) → state`** est une **fonction pure** : pas de DOM, pas d'horloge, pas de `Math.random()`.
- L'aléa vient d'un **générateur pseudo-aléatoire à graine** (mulberry32 ou équivalent, environ 10 lignes)
  stocké **dans** l'état.
- Le pas de temps est **fixe** (par exemple 100 ms simulées) ; l'affichage interpole.

Ce que cela apporte gratuitement :

| Besoin | Comment |
|---|---|
| Futurs parallèles | `structuredClone(state)`, puis deux boucles `step` avec des décisions différentes, sans affichage, en quelques millisecondes |
| Retour en arrière | Instantanés de l'état toutes les N secondes, puis on rejoue jusqu'à l'instant voulu |
| Accélération du temps | Plusieurs `step` par image |
| Démo reproductible | Même graine, même scénario, mêmes résultats, à chaque visite du jury |
| Tests | Assertions sur des séquences déterministes |

## Modèle de simulation (pas de valeurs aléatoires)

Trois couches distinctes :

1. **Monde** : les grandeurs réelles, cachées. Dynamique simple et crédible : relaxation du premier ordre
   vers une consigne, accumulation, couplages entre variables. Les **causes** posées par l'utilisateur modifient ces dynamiques.
2. **Capteurs** : `mesure = f(monde) + bruit + biais + retard`. Chaque capteur a un **mode de panne** possible
   (figé, dérive, saut), avec une probabilité définie dans le pack.
3. **Objet** : batterie, liaison radio (période d'émission, pertes de paquets), état interne.
   Chaque émission coûte de l'énergie : c'est là que se loge le réalisme IoT apprécié par un fablab.

Les états **normal / incident / critique** sont **calculés** par les règles à partir des mesures, jamais forcés.

## Moteur d'alertes

Chaque règle combine, de façon déclarative dans le pack :

- **seuil avec hystérésis** (on ne clignote pas autour de la limite) ;
- **durée minimale** (pas d'alerte sur un pic isolé) ;
- **pente** (« ça monte vite » avant que ce soit grave) ;
- **corrélation** (si un capteur s'affole seul alors que ses grandeurs liées restent calmes, alors suspicion de panne capteur).

Chaque alerte porte : niveau, cause probable, **recommandations** classées, et les **décisions** proposées au moment de bascule.

## Source de données interchangeable

```ts
interface DataSource {
  subscribe(cb: (msg: TelemetryMessage) => void): () => void;
}
// Aujourd'hui : le moteur (engine/) produit directement les messages simulés.
// Plus tard : MqttSource / WebSerialSource (non implémentées) produiront le même format de message.
```

Format de message, volontairement réaliste :

```json
{ "device": "sentinelle-01", "ts": 1733243940123, "seq": 418,
  "source": "sim", "battery": 0.87, "rssi": -92,
  "readings": { "temp": 21.4, "hum": 48.0 } }
```

`source: "sim"` est **obligatoire** et l'interface affiche un badge **SIMULÉ** permanent.

## Stack

| Choix | Pourquoi | Coût |
|---|---|---|
| **Vite + TypeScript** | Démarrage instantané, typage du pack de mission | Gratuit |
| **Web Component** `<et-si-twin>` | S'intègre dans React, Vue, Angular, PHP ou HTML statique | Natif |
| **Vite en mode bibliothèque** | Un seul `.js` à déposer dans le site du sujet | Gratuit |
| **Three.js** (géométrie procédurale) | 3D sans modèle à importer, chargée **à la demande** | Gratuit |
| **SVG** | Vue 2D de repli (mobile, `prefers-reduced-motion`, erreur WebGL) | Natif |
| **Canvas 2D maison** pour les courbes | Pas de bibliothèque de graphiques à apprendre ni à alléger | Natif |
| Hébergement | Celui du site du sujet national (« site pérenne » exigé par le règlement) | Gratuit |

**Aucune autre dépendance.** Pas de backend, pas de base de données, pas d'API externe, pas de compte.

## Arborescence (base générique construite le 1er décembre 2026)

```
src/
  mission/  schema.ts     types du pack de mission
            neutral.ts    pack NEUTRE de démonstration (à remplacer par le pack du sujet)
  engine/   rng.ts        hasard à graine, stocké dans l'état
            state.ts      état, événements, entrées, message radio (format MQTT, source: "sim")
            step.ts       un pas : monde → capteurs (+ diagnostic panne) → règles → objet (radio, batterie)
            rules.ts      seuils avec hystérésis et durée, pente, condition ET, niveau global
            actions.ts    actions fournies par le moteur : « attendre », « recalibrer »
            fork.ts       futurs parallèles et calcul des bilans
  core/     runtime.ts    horloge, ralenti, instantanés (retour en arrière), journal, bus d'événements
            format.ts     durées et nombres en français
  view/     element.ts    balise <et-si-twin> : mise en page, carte de décision, futurs, frise, guide, API
            view.ts       contrat commun aux vues 2D et 3D
            scene.ts      objet 2D (SVG) : LED, ondes radio, étiquettes des capteurs, perturbations
            scene3d.ts    objet 3D (Three.js, chargé à la demande) : mêmes informations, en relief
            charts.ts     courbes canvas maison (mesures, futurs, frise)
            styles.ts     styles ; toutes les couleurs sont des tokens --twin-*
            icons.ts      icônes SVG maison
  index.ts                point d'entrée (bibliothèque)
tests/      engine.test.ts  déterminisme, faux positifs, scénarios, capteur menteur, réalisme radio
```

Règle d'architecture : **`engine/` n'importe jamais `core/` ni `view/`**, et ne touche jamais au DOM.

**Pas encore construit** (volontairement) : la source de données MQTT ou WebSerial.
C'est ce qui rend la bifurcation possible et le moteur testable.

## Accessibilité et responsive

- Alertes annoncées via `aria-live="assertive"` (critique) et `"polite"` (incident).
- Chaque état est codé par une **couleur, une icône et un texte**, jamais par la couleur seule.
- Toutes les interactions sont possibles au clavier. Le glisser-déposer des causes a une alternative : sélection puis bouton « placer ».
- `prefers-reduced-motion` : vue 2D, pas d'accélération animée, résultats de la bifurcation affichés directement.
- Mobile : la bifurcation passe d'un écran divisé à deux onglets A et B avec un bilan commun.

## Performance

- Three.js est chargé à la demande, après le premier affichage en 2D.
- La simulation de bifurcation tourne sans rendu : 30 minutes simulées représentent environ 18 000 pas, soit quelques millisecondes.
- Un seul `requestAnimationFrame`, mis en pause quand l'onglet est caché.
