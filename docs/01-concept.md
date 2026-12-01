# Concept : « Et si ? »

## Le nom

- **Projet : « Et si ? »** C'est la question que l'utilisateur se pose devant chaque décision (« Et si je coupe maintenant ? »).
  Le nom est court, se dit en une seconde et décrit à lui seul la fonctionnalité phare.
- **Fonctionnalité phare : « Futurs parallèles ».**
- **Objet** : son nom sera fixé au lancement, selon le sujet national. Le projet garde son nom, quel que soit l'objet.

## L'idée

Un objet connecté (capteur, balise ou boîtier, choisi selon le sujet national) dont le jumeau numérique
répond à la seule question qui compte quand quelque chose tourne mal :

> **« Si je fais ceci maintenant, que va-t-il se passer ? Et si je fais plutôt cela ? »**

Le jumeau ne se contente pas d'afficher des mesures. Il **simule l'avenir** et permet de
**dédoubler la chronologie** pour comparer deux décisions côte à côte, avant de les prendre.

## Comment ça fonctionne (côté utilisateur)

### 1. La scène, pas le tableau de bord
L'objet occupe le centre de l'écran, en 3D légère (2D sur mobile). Les mesures apparaissent **sur l'objet**
et autour de lui, là où se trouvent les capteurs, et non dans une grille de jauges.
L'objet réagit physiquement : LED d'état, pulsation au rythme des émissions radio, batterie qui se vide,
capot qui s'ouvre sur un capteur en panne.

### 2. On perturbe l'environnement à la main
Pas de bouton « mode critique ». L'utilisateur **fait glisser des causes** dans la scène autour de l'objet
(source de chaleur, obstacle, coupure, surcharge : la liste dépend du sujet). Ces causes modifient le **monde réel simulé**.
L'objet le **mesure**, avec du bruit, de la latence et parfois des erreurs.

Les états **normal → incident → critique** ne sont pas choisis : ils **émergent** de la simulation
si personne n'agit.

### 3. Le moment de bascule
Quand la situation l'exige, le temps **ralentit** (pause visuelle). Le jumeau présente la situation,
son diagnostic et deux ou trois décisions possibles, chacune avec une recommandation argumentée.

**Le bouton « Comparer les deux futurs » est l'action principale de cette carte** : c'est le plus gros bouton,
mis en avant visuellement, et sélectionné par défaut au clavier. Le jury ne doit pas pouvoir passer à côté,
même s'il a sauté le tutoriel. La carte s'ouvre d'elle-même au premier incident, sans attendre une action de l'utilisateur.

### 4. Futurs parallèles (la fonctionnalité phare)
L'utilisateur choisit **« Comparer deux décisions »**. L'écran se divise :

```
┌──────────── Futur A : « Couper maintenant » ─┬─ Futur B : « Attendre 10 min » ────────────┐
│   [objet 3D]  état : stable                  │   [objet 3D]  état : CRITIQUE à +7 min     │
│   ▁▂▂▂▂▂▂▂ (courbe)                          │   ▁▂▃▅▆█████ (courbe)                       │
├──────────────────────────────────────────────┴─────────────────────────────────────────────┤
│  Bilan à +30 min :                          A                    B                            │
│    Passage en critique                 jamais               au bout de 7 min                 │
│    Temps passé en critique             0 min                23 min                           │
│    Service interrompu                  30 min               0 min                            │
│    Température maximale                31 °C                58 °C                            │
│  [ Appliquer A ]   [ Appliquer B ]   [ Revoir la bifurcation ]                              │
└─────────────────────────────────────────────────────────────────────────────────────────────┘
```

**Règle des bilans : jamais de pourcentage de risque inventé.** Un « risque : 78 % » sonne faux pour un jury de fablab :
d'où viendrait ce chiffre ? Le bilan n'affiche que des **grandeurs que la simulation a réellement produites** : durées,
valeurs maximales, coûts, batterie restante. Le jury voit **ce qui se passe**, pas une note arbitraire.
Il n'y a **pas de verdict automatique** : chaque option garde un coût, et c'est à l'utilisateur de trancher.

Les deux futurs avancent **en accéléré**, à partir du **même état exact** et avec le même aléa.
Seule la décision diffère, donc la comparaison est honnête. L'utilisateur applique ensuite le futur choisi
et la simulation reprend en temps réel.

### 5. L'historique rejouable
Une frise chronologique en bas d'écran enregistre chaque événement, alerte et décision.
On peut **revenir en arrière** sur n'importe quel instant et y bifurquer à nouveau.

### 6. Le capteur qui ment
Un capteur peut tomber en panne (valeur figée, dérive, saut). Le jumeau **croise les capteurs** :
si une seule mesure s'affole alors que les grandeurs corrélées restent calmes, il conclut
**« panne probable du capteur »**, pas « danger », et recommande une recalibration plutôt qu'une évacuation.

## Ce qui nous différencie

| Solution classique | Notre projet |
|---|---|
| Grille de jauges et de courbes | L'objet au centre, les données **sur** l'objet |
| Valeurs `Math.random()` | Monde simulé avec une physique simple ; les capteurs le **mesurent** imparfaitement |
| Bouton « mode critique » | Des causes qu'on manipule ; les états **émergent** |
| Alerte = seuil dépassé | Hystérésis, vitesse de variation, **corrélation entre capteurs** (panne ou danger réel) |
| Montre le présent | **Simule et compare les futurs** |
| Historique en liste | Frise **rejouable**, avec bifurcation depuis n'importe quel instant |
| Données simulées non signalées | Badge « SIMULÉ » permanent, messages au **format MQTT réel** : prêt pour un vrai ESP32 |

## La fonctionnalité qui doit impressionner le jury

**Les futurs parallèles.** Trois raisons :

1. **C'est utile, pas décoratif.** Simuler avant d'agir est la raison d'être d'un jumeau numérique dans l'industrie.
   Le jury du fablab le reconnaîtra immédiatement.
2. **Ça se teste seul, en 30 secondes.** Le jury visite le site sans nous : un scénario guidé de 60 secondes l'amène
   directement à la bifurcation. Pas de serveur, pas de permission, pas de compte.
3. **C'est fiable par construction.** La bifurcation n'est pas une fonctionnalité ajoutée. Elle découle d'un moteur
   déterministe (voir [02-architecture.md](02-architecture.md)) : cloner un état et le faire avancer deux fois.

Atout secondaire, à ne développer que si le temps le permet : le diagnostic **« le capteur ment »**.

## Ce qu'on ne fera pas

- Pas de dashboard générique à côté de l'objet.
- Pas d'effet visuel qui ne porte pas d'information.
- Pas de téléphone du jury comme capteur ni de multi-appareils : trop dépendant de conditions qu'on ne maîtrise pas.
- Pas de chatbot ni de mascotte : hors du périmètre du défi.

## Gabarit de pitch (à remplir au lancement)

> Dans le contexte de **[sujet national]**, il manque **[objet]** pour **[problème concret]**.
> Notre jumeau numérique simule **[ce que mesure l'objet]** et, surtout, permet de **comparer deux décisions
> avant de les prendre** : **[exemple de décision tirée du sujet]**.

Critère de choix de l'objet : il doit exister **au moins une décision difficile** à prendre à partir de ses mesures.
Sans décision à comparer, la fonctionnalité phare n'a pas de sens : on choisit un autre objet.
