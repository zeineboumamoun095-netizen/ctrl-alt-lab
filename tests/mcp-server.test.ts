import { describe, expect, it } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

/** Test de bout en bout : un vrai client MCP lance le serveur en stdio, comme le ferait Claude ou Cursor. */
describe('serveur MCP (stdio)', () => {
  it('liste les outils et joue un incident complet', async () => {
    const client = new Client({ name: 'test', version: '1.0.0' });
    await client.connect(new StdioClientTransport({ command: 'node', args: ['--import', 'tsx', 'mcp/server.ts'], stderr: 'ignore' }));
    try {
      const { tools } = await client.listTools();
      expect(tools.map((t) => t.name)).toEqual(
        expect.arrayContaining(['decrire_objet', 'lire_etat', 'ajouter_perturbation', 'avancer_temps', 'comparer_futurs', 'appliquer_action']),
      );

      const text = (r: Awaited<ReturnType<typeof client.callTool>>) => (r.content as { text: string }[])[0].text;

      await client.callTool({ name: 'ajouter_perturbation', arguments: { perturbation: 'overload' } });
      const adv = JSON.parse(text(await client.callTool({ name: 'avancer_temps', arguments: { secondes: 3600 } })));
      expect(adv.etat.decision_en_attente).not.toBeNull();

      const cmp = JSON.parse(text(await client.callTool({ name: 'comparer_futurs', arguments: { action_a: 'cut', action_b: 'wait' } })));
      expect(cmp.bilan.length).toBeGreaterThan(0);

      const bad = await client.callTool({ name: 'appliquer_action', arguments: { action: 'teleport' } });
      expect(bad.isError).toBe(true);
      expect(text(bad)).toMatch(/Valeurs possibles/);

      const res = await client.readResource({ uri: 'et-si://mission' });
      expect(res.contents[0].uri).toBe('et-si://mission');
    } finally {
      await client.close();
    }
  }, 30_000);
});
