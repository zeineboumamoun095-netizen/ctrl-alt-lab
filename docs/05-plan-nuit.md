# Plan de la Nuit

Début : **jeudi 3 décembre 2026, 16h39**. Développements figés : **vendredi 4 décembre, 8h01**.

## D'ici jeudi (autorisé : conception et outils)

- [ ] Envoyer la question sur le règlement (voir [00-reglement.md](00-reglement.md)) et noter la réponse ici.
- [ ] Chaque membre concerné installe Node LTS et teste `npm create vite@latest` sur un projet jetable, **hors de ce dossier**.
- [ ] Le développeur 3D revoit les bases de Three.js (scène, lumière, géométries primitives, `MeshStandardMaterial`).
- [ ] Relire [01-concept.md](01-concept.md) et [03-mission-pack.md](03-mission-pack.md) ensemble : tout le monde doit pouvoir expliquer la bifurcation en une phrase.
- [ ] Désigner les rôles ci-dessous.

## Rôles (1 à 2 personnes sur ce défi)

| Rôle | Responsabilité |
|---|---|
| **Moteur** | `engine/`, pack de mission, tests de déterminisme |
| **Scène** | `view/` : objet 3D et 2D, frise, vue de bifurcation, tutoriel |
| Lien avec l'équipe du sujet | Intégration du jumeau dans le site du sujet, couleurs du site |

Avec une seule personne : moteur d'abord, vue 2D ensuite, 3D seulement si le jalon de minuit est atteint.

## Déroulé

| Heure | Objectif | Jalon vérifiable |
|---|---|---|
| 16h39–17h40 | Lire le sujet, s'inscrire au défi, écrire le **pack de mission** | Pitch validé, décision difficile identifiée |
| 17h40–18h30 | Squelette Vite + TS, Web Component vide intégré dans le site du sujet | La balise s'affiche dans le vrai site |
| 18h30–21h00 | Moteur : générateur à graine, monde, capteurs, `step`, règles avec hystérésis | Tests verts : même graine, même trace |
| 21h00–00h00 | Vue 2D, mesures sur l'objet, causes à poser, alertes, frise | **Livrable n°1** : présentable s'il fallait s'arrêter là |
| 00h00–02h30 | **Futurs parallèles** : `fork`, vue divisée, bilan des KPI, appliquer | **Livrable n°2** : la fonctionnalité phare fonctionne |
| 02h30–04h30 | Scène 3D chargée à la demande, capteur menteur, tutoriel de 60 s | |
| 04h30–06h30 | Couleurs du site du sujet, mobile, accessibilité, `prefers-reduced-motion` | |
| 06h30–07h30 | Gel des fonctionnalités, tests sur téléphone et sur un autre ordinateur, déploiement | Site en ligne, ouvert depuis un appareil extérieur |
| 07h30–08h01 | Dépôt du rendu, marge de sécurité | Rendu déposé |

## Règles de décision pendant la Nuit

- **À minuit**, si le livrable n°1 n'est pas prêt : on abandonne la 3D, pas la bifurcation.
- **À 2h30**, si la bifurcation n'est pas fiable : on la réduit (horizon fixe, deux décisions imposées) plutôt que de la retirer.
- **Après 5h** : aucune nouvelle fonctionnalité. Uniquement des corrections et des finitions.
- Toute fonctionnalité doit marcher **dans le scénario guidé**. Sinon, elle n'est pas montrée.

## Risques et parades

| Risque | Parade |
|---|---|
| Le sujet ne se prête à aucun objet avec une décision difficile | Prendre la décision au niveau de **l'objet lui-même** (économiser la batterie ou garder la fréquence de mesure). Elle existe toujours. |
| WebGL indisponible ou lent chez le jury | Vue 2D par défaut, 3D en amélioration progressive |
| Conflit de styles avec le site du sujet | Shadow DOM, avec seulement les tokens `--twin-*` exposés |
| Le jury ne comprend pas sans explication | Tutoriel de 60 s lancé automatiquement à la première visite, et relançable |
| Fatigue vers 4h | Jalons figés et liste « ne plus toucher » après 5h |

## Checklist de rendu

- [ ] Le jumeau est **dans** le site du sujet national (pas sur une page isolée).
- [ ] Badge **SIMULÉ** visible en permanence.
- [ ] Le tutoriel mène à une bifurcation en moins de 60 s.
- [ ] Testé sur mobile réel, au clavier seul, et avec `prefers-reduced-motion`.
- [ ] Un court paragraphe « Comment tester » sur la page du défi : 3 étapes.
- [ ] Le pitch d'une phrase figure dans le rendu.
- [ ] Modalités spécifiques du défi, publiées au lancement, relues et respectées.
