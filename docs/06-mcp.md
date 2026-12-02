# Défi MCP : « Et si une IA pouvait utiliser votre site comme un vrai visiteur ? »

Le jumeau « Et si ? » expose un **serveur MCP** (Model Context Protocol). Une IA (Claude, ChatGPT, Copilot,
Cursor, un modèle local…) peut alors, en langage naturel, faire tout ce que fait un visiteur du site :
poser une perturbation, laisser passer le temps, voir l'objet hésiter, **comparer deux futurs**, puis décider.

> « Mets une surcharge dans le local, attends que la balise s'inquiète, et dis-moi s'il vaut mieux couper ou attendre. »

L'IA appelle `ajouter_perturbation`, puis `avancer_temps` (qui s'arrête tout seul quand la balise demande une décision),
puis `comparer_futurs`, et répond avec le bilan chiffré des deux futurs. Elle n'applique rien sans l'accord de l'utilisateur.

## Pourquoi c'est le même site, et pas une copie

Le serveur pilote **la même `TwinRuntime`** que la balise `<et-si-twin>` (`src/core/runtime.ts`), avec le même pack de mission.
Mêmes règles, mêmes alertes, même détection du capteur menteur, mêmes bilans. La seule différence : le temps avance
en secondes simulées (`runtime.runFor`) au lieu de suivre l'horloge de l'écran.

```
IA (Claude, Copilot, Cursor…) ──MCP / stdio──► mcp/server.ts ──► mcp/session.ts ──► TwinRuntime ──► moteur (src/engine)
                                                 outils, ressource, prompt     même code que le site
```

## Ce que l'IA peut faire

| Outil | Rôle | Modifie la simulation ? |
|---|---|---|
| `decrire_objet` | Capteurs, perturbations, actions, règles, critères de bilan (avec leurs identifiants) | non |
| `lire_etat` | Mesures, capteurs suspects, niveau, alertes, décision en attente, batterie, coûts | non |
| `ajouter_perturbation` / `retirer_perturbation` | Comme glisser une cause sur l'objet | oui |
| `avancer_temps` | Laisse passer N secondes simulées et raconte ce qui s'est passé ; s'arrête dès qu'une décision est demandée | oui |
| `comparer_futurs` | **Fonction phare** : deux décisions, deux futurs, un bilan critère par critère | **non** |
| `appliquer_action` / `arreter_action` | Agir sur l'objet (couper, ventiler, attendre, recalibrer un capteur) | oui |
| `remonter_temps` | Revenir à un instant passé pour rejouer une décision | oui |
| `journal` | Derniers événements horodatés | non |
| `reinitialiser` | Nouvelle simulation (même graine = même scénario) | oui |

En plus des outils : une **ressource** `et-si://mission` (description de l'objet) et un **prompt** `gerer_un_incident`
(scénario guidé en un clic dans les clients qui affichent les prompts).

Garde-fous : identifiants inconnus refusés avec la liste des valeurs possibles (l'IA se corrige seule),
annotations `readOnlyHint` / `destructiveHint` sur chaque outil, rappel permanent que les données sont **simulées**.

## Lancer et connecter

```bash
npm install
npm run build:mcp        # produit mcp/dist/et-si-mcp.mjs (un seul fichier, lancé avec node)
npm run mcp              # version de développement (TypeScript direct, via tsx)
npm run mcp:inspect      # MCP Inspector : tester chaque outil à la main dans le navigateur
```

**Claude Code** : après `npm install`, rien à faire : `.mcp.json` lance directement `mcp/server.ts` (via tsx). Ouvrir le dossier, accepter le serveur `et-si`.

**Claude Desktop** (`claude_desktop_config.json`), **Cursor** (`.cursor/mcp.json`) : chemin **absolu** vers le fichier construit.

```json
{
  "mcpServers": {
    "et-si": { "command": "node", "args": ["C:/chemin/vers/ctrl-alt-lab/mcp/dist/et-si-mcp.mjs"] }
  }
}
```

**VS Code / GitHub Copilot** (`.vscode/mcp.json`) :

```json
{ "servers": { "et-si": { "type": "stdio", "command": "node", "args": ["${workspaceFolder}/mcp/dist/et-si-mcp.mjs"] } } }
```

## Démo pour le jury (2 minutes)

1. « Qu'est-ce que tu peux faire avec cette balise ? » → `decrire_objet`.
2. « Provoque une surcharge et dis-moi quand ça devient inquiétant. » → `ajouter_perturbation` + `avancer_temps`.
3. « Couper ou attendre ? Montre-moi les deux futurs. » → `comparer_futurs` (bilan A contre B).
4. « Ok, coupe. » → `appliquer_action`, puis `avancer_temps` : retour au calme.
5. Bonus : « Mets une panne capteur. La balise se fait-elle avoir ? » → l'IA lit `suspect: true` et l'explique.

## Le jour J

Changer **une seule ligne** dans `mcp/server.ts` : l'import du pack (`neutralPack` → pack du sujet), puis `npm run build:mcp`.
`mcp/dist/` n’est pas versionné (règle `dist/` du `.gitignore`) : chaque poste lance `npm run build:mcp` pour les clients autres que Claude Code.
Les noms d'outils restent génériques ; les identifiants et textes viennent du pack.

## Limites assumées

- Transport **stdio** : le serveur tourne sur la machine de l'utilisateur, à côté de son assistant IA.
  Le site est servi tel quel par GitHub Pages, sans backend : on n'y héberge pas de serveur MCP distant.
- Chaque client IA a **sa propre session** de simulation (comme chaque visiteur du site a la sienne).
- Tests : `tests/mcp-session.test.ts` (logique) et `tests/mcp-server.test.ts` (vrai client MCP en stdio, de bout en bout).
