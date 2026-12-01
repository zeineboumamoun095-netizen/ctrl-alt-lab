# Le pack de mission

**Seule partie du projet qui dépend du sujet national.** Au lancement, on écrit un fichier de ce type :
le moteur, les vues et les intégrations ne changent pas.

> Le sujet national 2026 est secret. Aucun exemple ci-dessous ne prétend le deviner.
> L'exemple est volontairement **neutre** et sert uniquement à valider le schéma.

## Schéma (spécification, à implémenter pendant la Nuit)

```ts
interface MissionPack {
  meta: {
    objectName: string;          // nom de l'objet imaginé
    pitch: string;               // « il manque X pour Y » (une phrase)
    shape: 'beacon' | 'box' | 'puck' | 'pole';  // gabarit 3D procédural
  };

  world: Record<string, {        // grandeurs réelles cachées
    initial: number;
    rest: number;                // valeur d'équilibre
    tau: number;                 // constante de relaxation (s)
    couplings?: { from: string; k: number }[];  // influences entre variables
  }>;

  sensors: Record<string, {
    measures: string;            // clé de `world`
    label: string; unit: string;
    noise: number; lagS: number; driftPerH?: number;
    failure?: { kind: 'stuck' | 'drift' | 'spike'; probPerH: number };
    anchor: [number, number, number];   // position sur l'objet 3D (affichage in situ)
  }>;

  device: {
    batteryWh: number;
    txPeriodS: number;           // période d'émission radio
    txCostJ: number;             // énergie par émission
    packetLoss: number;          // 0..1
  };

  causes: Record<string, {       // perturbations que l'utilisateur pose dans la scène
    label: string; icon: string;
    effect: { target: string; rate: number }[];   // modifie la dynamique du monde
  }>;

  actions: Record<string, {      // décisions possibles
    label: string;
    effect: { target: string; set?: number; rate?: number; removeCause?: string }[];
    cost?: Partial<Record<string, number>>;       // coûts affichés au bilan
    delayS?: number;             // délai avant effet
  }>;

  rules: Array<{
    id: string; level: 'incident' | 'critical';
    when:
      | { sensor: string; above?: number; below?: number; hysteresis: number; forS: number }
      | { sensor: string; slopePerMin: number }
      | { suspectSensor: string; calmPeers: string[] };   // le capteur ment
    message: string;
    recommend: string[];         // actions conseillées, par ordre
    decisions?: string[];        // proposées au moment de bascule (2 ou 3)
  }>;

  kpis: Array<{                  // comparés dans les futurs parallèles
    id: string; label: string; unit: string;
    compute: 'max' | 'min' | 'mean' | 'timeIn:critical' | 'timeTo:critical' | 'cost';
    // Uniquement des grandeurs produites par la simulation : pas de « score de risque » en %.
    of?: string; better: 'lower' | 'higher';
  }>;

  scenario: Array<{              // tutoriel guidé de 60 s pour le jury
    atS: number;
    do: { placeCause?: string; say: string; highlight?: string };
  }>;
}
```

## Exemple neutre (validation du schéma uniquement)

Une balise qui surveille un local technique : température, humidité, courant.

- **Causes** : « source de chaleur », « fuite d'eau ».
- **Actions** : « couper l'alimentation » (coût : service interrompu), « ventiler » (coût : énergie), « attendre ».
- **Règle capteur menteur** : `suspectSensor: 'temp', calmPeers: ['current', 'hum']`.
- **KPI** : délai avant passage en critique, temps passé en critique, température maximale, durée de service interrompu, batterie restante.

## Procédure le jour J (≤ 60 min)

1. **Choix de l'objet** (15 min) : quelle mesure manque au sujet, et surtout quelle **décision difficile** elle permet. Pas de décision, pas d'objet.
2. **Monde et capteurs** (15 min) : 3 à 5 grandeurs, 3 à 5 capteurs. Pas plus.
3. **Causes et actions** (10 min) : 2 ou 3 causes, 3 actions, dont « attendre ».
4. **Règles et KPI** (10 min) : 3 ou 4 règles (dont un capteur menteur), 3 ou 4 KPI.
5. **Scénario** (10 min) : le chemin le plus court vers la bifurcation.

Critère de qualité : **dans le scénario, la meilleure décision n'est pas évidente** sans la comparaison.
Si elle l'est, on ajuste les coûts.
