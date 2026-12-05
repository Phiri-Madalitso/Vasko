#!/usr/bin/env node
// Stop: kjører dotnet test / Jest / Vitest / RLS-tester én gang når Claude er ferdig, kun for områder som er endret.
// Feiler testene, blokkeres stopp én gang slik at Claude retter feilen.
import { readFileSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const input = JSON.parse(readFileSync(0, 'utf8'));
const root = process.env.CLAUDE_PROJECT_DIR ?? input.cwd ?? process.cwd();
const stateDir = join(root, '.claude', '.state');

const suites = [
  { area: 'server', cmd: 'dotnet', args: ['test', 'Vasko.slnx', '--nologo', '-v', 'q'], cwd: join(root, 'server') },
  { area: 'app', cmd: 'npm', args: ['test', '--', '--ci', '--silent'], cwd: join(root, 'app') },
  { area: 'web', cmd: 'npm', args: ['test'], cwd: join(root, 'web') },
  { area: 'supabase', cmd: 'npm', args: ['test'], cwd: join(root, 'supabase') },
];

const failures = [];
const missing = [];
for (const s of suites) {
  const marker = join(stateDir, `endret-${s.area}`);
  if (!existsSync(marker)) continue;
  const r = spawnSync(s.cmd, s.args, { cwd: s.cwd, encoding: 'utf8', timeout: 300_000 });
  // Claude cannot install a missing tool, so warn the user and keep the marker until the tests can run.
  if (r.error?.code === 'ENOENT') missing.push(`${s.area} (${s.cmd} er ikke installert)`);
  else if (r.status === 0) rmSync(marker);
  else {
    const out = r.error ? `${s.cmd} kunne ikke kjøres: ${r.error.message}` : `${r.stdout ?? ''}${r.stderr ?? ''}`.trim();
    failures.push(`${s.area}: \`${s.cmd} ${s.args.join(' ')}\` feilet:\n${out.slice(-4000)}`);
  }
}

const missingNote = missing.length ? `⚠️ Testene ble ikke kjørt for ${missing.join(', ')}.` : '';

if (!failures.length) {
  if (missingNote) console.log(JSON.stringify({ systemMessage: missingNote }));
  process.exit(0);
}

const reason = [`Testene feiler. Rett feilene før du avslutter.`, ...failures, missingNote].filter(Boolean).join('\n\n');
if (input.stop_hook_active) {
  // Har allerede blokkert én gang. Ikke gå i løkke; varsle brukeren i stedet.
  const stillFailing = `⚠️ Testene feiler fortsatt (${failures.length} område). Kjør dotnet test / npm test manuelt.`;
  console.log(JSON.stringify({ systemMessage: [stillFailing, missingNote].filter(Boolean).join(' ') }));
} else {
  console.log(JSON.stringify({ decision: 'block', reason }));
}
process.exit(0);
