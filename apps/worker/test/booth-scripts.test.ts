import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scripts = fileURLToPath(new URL('../scripts/', import.meta.url));
const powershell = process.platform === 'win32' && spawnSync('powershell.exe', ['-NoProfile', '-Command', 'exit 0'], { timeout: 20000 }).status === 0;

describe('booth deployment scripts (mock executables; no network)', { skip: !powershell }, () => {
  function run(script: string, args: string[]) {
    const dir = mkdtempSync(path.join(tmpdir(), 'booth-script-test-'));
    const log = path.join(dir, 'calls.log');
    const env = { ...process.env };
    for (const k of Object.keys(env)) if (/^(CLOUDFLARE_|DASHSCOPE_API_KEY|ANTHROPIC_API_KEY|SESSION_SECRET|BOOTH_PASSWORD)/i.test(k)) delete env[k];
    Object.assign(env, { CLOUDFLARE_EMAIL: 'fixture@example.com', CLOUDFLARE_API_KEY: 'fixture-only', DASHSCOPE_API_KEY: 'fixture-dashscope', ANTHROPIC_API_KEY: 'fixture-anthropic', SESSION_SECRET: 'fixture-session', BOOTH_PASSWORD: 'fixture-booth' });
    const pathKey = Object.keys(env).find(k => k.toLowerCase() === 'path') ?? 'Path';
    env[pathKey] = dir + ';' + env[pathKey];
    for (const name of ['node','npm']) writeFileSync(path.join(dir, `${name}.cmd`), [
      '@echo off', 'set LEAK=no', 'if defined DASHSCOPE_API_KEY set LEAK=yes', 'if defined ANTHROPIC_API_KEY set LEAK=yes',
      'if defined SESSION_SECRET set LEAK=yes', 'if defined BOOTH_PASSWORD set LEAK=yes',
      `echo ${name} %* leak=%LEAK%>>"${log}"`, 'exit /b 0',
    ].join('\r\n'));
    try {
      const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', path.join(scripts,script), ...args], { env, encoding: 'utf8', timeout: 30000 });
      return { status: r.status, output: `${r.stdout}\n${r.stderr}`, calls: readFileSync(log,'utf8').trim().split(/\r?\n/) };
    } finally {
      const resolved = path.resolve(dir);
      assert.ok(resolved.startsWith(path.resolve(tmpdir()) + path.sep) && path.basename(resolved).startsWith('booth-script-test-'));
      rmSync(resolved, { recursive: true, force: true });
    }
  }
  test('deploy selects booth for preflight, migrations and deployment, and removes every secret before child calls', () => {
    const r = run('deploy.ps1', ['-Env', 'booth']);
    assert.equal(r.status, 0, r.output);
    assert.ok(r.calls.every(c => c.endsWith('leak=no')), r.calls.join('\n'));
    assert.ok(r.calls.some(c => /preflight.ts -Env booth/.test(c)));
    assert.ok(r.calls.some(c => /d1 migrations apply alichitect-booth --remote --env booth/.test(c)));
    assert.ok(r.calls.some(c => /wrangler.js deploy --env booth/.test(c)));
    assert.ok(!r.calls.some(c => /--env=\s/.test(c)));
  });
  test('booth secret list and generated session secret target booth only', () => {
    const r = run('set-secrets.ps1', ['-Env','booth','-Only','SESSION_SECRET']);
    assert.equal(r.status, 0, r.output); assert.equal(r.calls.length, 2);
    assert.ok(r.calls.every(c => c.endsWith('leak=no')), r.calls.join('\n'));
    assert.match(r.calls[0], /secret list --env booth/);
    assert.match(r.calls[1], /put-secret.ts.*SESSION_SECRET --generate --env booth/);
  });
});
