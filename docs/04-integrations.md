# Intégrations avec d'autres défis : MIS DE CÔTÉ

> **Décision du 1er décembre 2026 : l'équipe se concentre uniquement sur Ctrl+Alt+Lab.**
> Ce document est conservé pour plus tard ; rien ici n'est prioritaire ni prévu dans le plan de la Nuit.

Trois défis qui se renforcent au lieu de se disperser (le règlement autorise 5 défis maximum).
Le principe : **le jumeau n'importe ni la mascotte ni Brandak**. Il expose des points d'accroche.

---

## Défi Mascotte : « Faire revenir une mascotte d'antan » (CESI Arras)

Ce que demande le défi : une mascotte originale qui **connaît le contexte**, **aide pour de vrai**
et **sait se taire quand on le lui demande**. Pas un autocollant, pas un chatbot générique.
Aucun personnage sous droits d'auteur. L'IA est facultative.

**Pourquoi le jumeau est l'endroit idéal :** il produit exactement le contexte qu'une mascotte utile exige.
Elle n'a pas besoin d'IA : elle lit des événements structurés.

### Contrat d'événements (émis par le jumeau)

**Implémenté** (type `TwinEvent` dans `src/core/runtime.ts`). Chaque événement porte `type` et `t` (temps simulé) :

| `type` | Contenu utile pour la mascotte |
|---|---|
| `state.changed` | `from`, `to` (normal / incident / critique) |
| `alert.raised` / `alert.cleared` | `id`, `level`, `title`, `message`, `recommend` |
| `sensor.suspect` | `sensor`, `reason`, `peersCalm` (le capteur ment-il ?) |
| `decision.requested` / `decision.dismissed` | `alertId`, `options`, `recommended` |
| `fork.opened` / `fork.result` / `fork.applied` | décisions comparées, bilans A et B, choix final |
| `cause.added`, `action.applied`, `telemetry`, `packet.lost`, `rewound` | contexte fin |

Prévu, pas encore implémenté : `user.idle` (l'utilisateur semble bloqué).

### Points d'entrée (implémentés sur la balise `<et-si-twin>`)

```ts
const twin = document.querySelector('et-si-twin');
twin.on((e) => { … })           // s'abonner à tous les événements ; renvoie une fonction de désabonnement
twin.addEventListener('twin-event', (ev) => ev.detail)   // même flux, en événement DOM standard
twin.getContext()               // instantané : niveau, alertes, capteurs suspects, décision en attente, batterie…
twin.request('fork', [a, b])    // ouvre la comparaison (« Tu veux comparer ? »), sans rien appliquer
twin.request('action', id)      // met l'action en évidence et lui donne le focus : l'utilisateur confirme lui-même
twin.highlight('sensor:temp')   // fait briller un élément : 'led' | 'sensor:<id>' | 'cause:<id>'
twin.mascotMuted = true         // préférence « silence », aussi lisible dans getContext()
```

### Règles de bon comportement (garanties côté jumeau)

- **Silence respecté** : le jumeau expose `mascotMuted`. Quand il est vrai, seules les alertes critiques
  peuvent la faire réapparaître, et même cela reste désactivable.
- **Jamais d'action sans confirmation** de l'utilisateur.
- Les messages de la mascotte ne remplacent jamais `aria-live` : l'accessibilité ne dépend pas d'elle.

Moments où la mascotte apporte une vraie aide : le **moment de bascule** (expliquer les options),
le **capteur menteur** (« je crois que c'est le capteur, pas un vrai danger »), et l'**inactivité** pendant le tutoriel.

---

## Défi Brandak : « Des designs pro dans votre appli, sans designer »

Ce que demande le défi : utiliser le pack de designs Brandak (écrans d'accueil, illustrations, icônes,
images de partage Open Graph, QR codes, cartes), personnalisé avec notre logo et nos couleurs,
**dans** l'application et pas à côté. Pas de livrable séparé. Pas de compte requis.

- Pack du défi : https://www.brandak.app/fr/p/chl4UMzBx3zw
- Pack bonus gratuit : https://www.brandak.app/fr/p/3ccZclBnElyp

> Licence des visuels Brandak : **non précisée** sur la page du défi. À vérifier sur brandak.app avant usage.

### Point d'accroche 1 : tokens de thème

Le jumeau ne contient **aucune couleur codée en dur**. Tout passe par des propriétés CSS, qui traversent le Shadow DOM :

```css
et-si-twin {
  --twin-bg; --twin-surface; --twin-ink; --twin-muted;
  --twin-accent;                         /* couleur de marque principale */
  --twin-ok; --twin-warn; --twin-crit;   /* états : couleur + icône + texte */
  --twin-font-display; --twin-font-body;
  --twin-radius;
}
```

L'identité choisie via Brandak pour le site du sujet **s'applique automatiquement au jumeau**.
Il n'y a qu'une seule identité visuelle pour toute l'application.

### Point d'accroche 2 : emplacements de visuels (`slot`)

| Emplacement | Visuel Brandak | Usage dans le jumeau |
|---|---|---|
| `slot="onboarding"` | Écrans d'accueil | Les 3 écrans qui précèdent le tutoriel de 60 s |
| `slot="empty"` | Illustration | État « aucun incident » (et non un écran vide) |
| `slot="icons"` | Icônes | Icônes des causes et des actions |
| QR code | QR code | « Ouvrir le jumeau sur mobile », affiché sur la version ordinateur |
| Image Open Graph | Image de partage | Aperçu au partage du lien d'un résultat de bifurcation |
| Carte | Carte | **Carte de bilan** d'une bifurcation (futur A contre futur B), partageable |

Les deux dernières lignes relient directement Brandak à notre fonctionnalité phare,
au lieu d'un simple habillage.
