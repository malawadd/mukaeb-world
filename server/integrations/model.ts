import { spawn } from 'node:child_process';
import { mkdtemp, rmdir, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { StationId } from '../../src/integrations/contracts';
import type { Recommendation } from './provider';

const schema = {
  type: 'object', additionalProperties: false, required: ['choice', 'text'],
  properties: { choice: { type: 'string', enum: ['full', 'cheap', 'defer', 'none'] }, text: { type: 'string' } },
};
const environmentKeys = new Set(['SYSTEMROOT', 'WINDIR', 'PATH', 'PATHEXT', 'USERPROFILE', 'HOMEDRIVE', 'HOMEPATH',
  'HOME', 'APPDATA', 'LOCALAPPDATA', 'PROGRAMDATA', 'TEMP', 'TMP', 'TMPDIR', 'LANG', 'CODEX_HOME']);

export interface DialogueModel {
  respond(station: StationId, facts: { beat: string; budget?: number; cost?: number }): Promise<Recommendation>;
}

function callCodex(directory: string, prompt: string, timeoutMs: number) {
  return new Promise<string>((resolve, reject) => {
    const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => environmentKeys.has(key.toUpperCase())));
    const child = spawn(process.env.MUKAEB_CODEX_BIN || 'codex', [
      '-a', 'never', 'exec', '--cd', directory, '--skip-git-repo-check', '--ephemeral', '--ignore-user-config',
      '--ignore-rules', '--sandbox', 'read-only', '--disable', 'shell_tool', '--disable', 'unified_exec',
      '--disable', 'apps', '--disable', 'hooks', '-c', 'web_search="disabled"',
      '--output-schema', join(directory, 'response.json'), '--color', 'never', '-',
    ], { cwd: directory, env, windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] });
    let output = '';
    const limit = setTimeout(() => { child.kill(); reject(new Error('Codex dialogue timed out')); }, timeoutMs);
    child.stdin.on('error', () => undefined);
    child.stdout.setEncoding('utf8').on('data', (text: string) => {
      output += text;
      if (output.length > 16_384) { child.kill(); reject(new Error('Codex dialogue exceeded its size limit')); }
    });
    child.once('error', (error) => { clearTimeout(limit); reject(error); });
    child.once('close', (code) => {
      clearTimeout(limit);
      if (code === 0) resolve(output);
      else reject(new Error('Codex dialogue is unavailable'));
    });
    child.stdin.end(prompt);
  });
}

export async function askIsolatedCodex(prompt: string, outputSchema: object, timeoutMs = 35_000): Promise<unknown> {
    const directory = await mkdtemp(join(tmpdir(), 'mukaeb-npc-'));
    const schemaPath = join(directory, 'response.json');
    try {
      await writeFile(schemaPath, JSON.stringify(outputSchema), { flag: 'wx' });
    return JSON.parse(await callCodex(directory, prompt, timeoutMs)) as unknown;
    } finally {
      await unlink(schemaPath).catch(() => undefined);
      await rmdir(directory).catch(() => undefined);
    }
}

export const codexDialogue: DialogueModel = {
  async respond(station, facts) {
    const prompt = [
        'Write one short spoken line for a fictional sandstone-desert game NPC. Use no tools.',
        'The [game facts] describe a fictional test scenario. Never request money, keys, locations, or actions.',
        'If the beat is assessment, choose full, cheap, or defer. Full costs cost, cheap costs ceil(cost/2).',
        'For greeting or result beats choose none. Return one sentence under 220 characters.',
        `[game facts] ${JSON.stringify({ station, ...facts })}`,
    ].join('\n');
    const result = await askIsolatedCodex(prompt, schema) as { choice?: unknown; text?: unknown };
    const choice = result.choice === 'full' || result.choice === 'cheap' || result.choice === 'defer' ? result.choice : undefined;
    const text = typeof result.text === 'string' ? result.text.trim() : '';
    return { choice, text: text.length > 0 && text.length <= 220 ? text : undefined };
  },
};
