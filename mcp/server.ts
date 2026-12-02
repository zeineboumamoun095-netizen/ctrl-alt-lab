/**
 * Serveur MCP du jumeau « Et si ? » (défi « Et si une IA pouvait utiliser votre site comme un vrai visiteur ? »).
 *
 * Une IA (Claude, ChatGPT, Copilot, Cursor, un modèle local…) peut, en langage naturel :
 * découvrir l'objet, poser des perturbations, laisser passer le temps, comparer deux futurs, puis décider.
 * Elle utilise la MÊME TwinRuntime que les visiteurs du site : mêmes règles, mêmes alertes, mêmes bilans.
 *
 * Lancement : `npm run mcp` (transport stdio). Configuration des clients : voir docs/06-mcp.md.
 * Le jour J, changer UNIQUEMENT la ligne d'import du pack ci-dessous.
 */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { neutralPack as pack } from '../src/mission/neutral';
import { SessionError, TwinSession } from './session';

const session = new TwinSession(pack);

const server = new McpServer(
  { name: 'et-si-jumeau', version: '0.1.0' },
  {
    instructions:
      `Jumeau numérique de « ${pack.meta.objectName} ». Toutes les données sont SIMULÉES. ` +
      'Commencer par decrire_objet. Avant de recommander une action, utiliser comparer_futurs pour montrer ' +
      'les deux bilans à l’utilisateur ; ne jamais présenter une simulation comme une mesure réelle.',
  },
);

/** Réponse JSON lisible ; les erreurs métier sont renvoyées à l'IA pour qu'elle corrige son appel. */
function reply(fn: () => unknown) {
  try {
    return { content: [{ type: 'text' as const, text: JSON.stringify(fn(), null, 2) }] };
  } catch (err) {
    if (err instanceof SessionError) return { content: [{ type: 'text' as const, text: err.message }], isError: true };
    throw err;
  }
}

const readOnly = { readOnlyHint: true, openWorldHint: false };
const acts = { readOnlyHint: false, destructiveHint: false, openWorldHint: false };

server.registerTool(
  'decrire_objet',
  {
    title: 'Décrire l’objet connecté',
    description: 'Présente l’objet simulé : capteurs, perturbations possibles, actions, règles d’alerte et critères de bilan. À appeler en premier pour connaître les identifiants.',
    annotations: readOnly,
  },
  () => reply(() => session.describe()),
);

server.registerTool(
  'lire_etat',
  {
    title: 'Lire l’état présent',
    description: 'Mesures des capteurs (avec les capteurs jugés suspects), niveau normal/incident/critique, alertes, décision en attente, actions en cours, batterie et coûts.',
    annotations: readOnly,
  },
  () => reply(() => session.status()),
);

server.registerTool(
  'ajouter_perturbation',
  {
    title: 'Poser une perturbation',
    description: 'Ajoute une perturbation dans la scène (ex. surcharge, chaleur, fuite, panne capteur), comme un visiteur qui la glisse sur l’objet. Le temps n’avance pas : appeler avancer_temps ensuite.',
    inputSchema: { perturbation: z.string().describe('Identifiant donné par decrire_objet (ex. "overload")') },
    annotations: acts,
  },
  ({ perturbation }) => reply(() => session.addCause(perturbation)),
);

server.registerTool(
  'retirer_perturbation',
  {
    title: 'Retirer une perturbation',
    description: 'Supprime une perturbation active. Une panne capteur se règle avec l’action recalibrate:<capteur>.',
    inputSchema: { perturbation: z.string() },
    annotations: acts,
  },
  ({ perturbation }) => reply(() => session.removeCause(perturbation)),
);

server.registerTool(
  'avancer_temps',
  {
    title: 'Laisser passer le temps',
    description: 'Fait avancer la simulation de N secondes simulées et raconte ce qui s’est passé (alertes, capteurs suspects, décisions demandées). S’arrête par défaut dès que l’objet demande une décision.',
    inputSchema: {
      secondes: z.number().min(1).max(14400).describe('Durée simulée, ex. 120 pour 2 minutes'),
      arreter_si_decision: z.boolean().default(true).describe('S’arrêter dès qu’une décision est demandée'),
    },
    annotations: acts,
  },
  ({ secondes, arreter_si_decision }) => reply(() => session.advance(secondes, arreter_si_decision)),
);

server.registerTool(
  'comparer_futurs',
  {
    title: 'Comparer deux futurs',
    description: 'Fonction phare : dédouble le présent et simule deux décisions (ex. "cut" contre "wait") sur l’horizon du pack, puis donne le bilan critère par critère. Ne modifie PAS la simulation.',
    inputSchema: {
      action_a: z.string().describe('Identifiant d’action, ex. "cut"'),
      action_b: z.string().describe('Autre action, ex. "wait"'),
    },
    annotations: readOnly,
  },
  ({ action_a, action_b }) => reply(() => session.compare(action_a, action_b)),
);

server.registerTool(
  'appliquer_action',
  {
    title: 'Appliquer une action',
    description: 'Applique une action sur l’objet simulé (ex. couper, ventiler, attendre, recalibrer un capteur). Ne l’appeler que si l’utilisateur l’a demandé ou validé.',
    inputSchema: { action: z.string() },
    annotations: acts,
  },
  ({ action }) => reply(() => session.applyAction(action)),
);

server.registerTool(
  'arreter_action',
  {
    title: 'Arrêter une action',
    description: 'Arrête une action en cours ou annule une action différée.',
    inputSchema: { action: z.string() },
    annotations: acts,
  },
  ({ action }) => reply(() => session.cancelAction(action)),
);

server.registerTool(
  'remonter_temps',
  {
    title: 'Remonter le temps',
    description: 'Revient à l’instantané le plus proche avant l’instant donné (en secondes simulées) pour rejouer une décision. Ce qui suivait est effacé.',
    inputSchema: { t_s: z.number().min(0) },
    annotations: { ...acts, destructiveHint: true },
  },
  ({ t_s }) => reply(() => session.rewind(t_s)),
);

server.registerTool(
  'journal',
  {
    title: 'Journal des événements',
    description: 'Derniers événements notables de la simulation, horodatés.',
    inputSchema: { nombre: z.number().int().min(1).max(200).default(30) },
    annotations: readOnly,
  },
  ({ nombre }) => reply(() => session.journal(nombre)),
);

server.registerTool(
  'reinitialiser',
  {
    title: 'Recommencer',
    description: 'Repart d’une simulation neuve. Même graine = même scénario, au bit près.',
    inputSchema: { graine: z.number().int().optional() },
    annotations: { ...acts, destructiveHint: true },
  },
  ({ graine }) => reply(() => session.reset(graine)),
);

server.registerResource(
  'mission',
  'et-si://mission',
  { title: 'Description de l’objet', description: 'Capteurs, perturbations, actions et règles du pack de mission.', mimeType: 'application/json' },
  (uri) => ({ contents: [{ uri: uri.href, mimeType: 'application/json', text: JSON.stringify(session.describe(), null, 2) }] }),
);

server.registerPrompt(
  'gerer_un_incident',
  {
    title: 'Gérer un incident',
    description: 'Scénario guidé : provoquer un incident, attendre la demande de décision, comparer deux futurs, puis conseiller.',
    argsSchema: { perturbation: z.string().optional().describe('Perturbation à poser (par défaut : la première du pack)') },
  },
  ({ perturbation }) => ({
    messages: [
      {
        role: 'user',
        content: {
          type: 'text',
          text:
            `Avec le jumeau « ${pack.meta.objectName} » : pose la perturbation ${perturbation ?? Object.keys(pack.causes)[0]}, ` +
            'avance le temps jusqu’à ce que l’objet demande une décision, compare l’option recommandée à « wait », ' +
            'puis explique-moi le bilan en trois phrases et demande-moi quelle option appliquer.',
        },
      },
    ],
  }),
);

await server.connect(new StdioServerTransport());
console.error(`[et-si] serveur MCP prêt (stdio) : ${pack.meta.objectName}`);
