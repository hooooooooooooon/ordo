import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import type { Snapshot } from '../app/core/model.ts';

async function availablePort(): Promise<number> {
  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  await new Promise<void>((resolve) => server.close(() => resolve()));
  return address.port;
}

async function runServer(
  script: string,
  db: string,
  exercise: (url: string) => Promise<void>,
): Promise<void> {
  const port = await availablePort();
  const base = 'http://127.0.0.1:' + port;
  const child = spawn(process.execPath, [script], {
    env: { ...process.env, PORT: String(port), DESIGN_PM_DB: db, NODE_ENV: 'production' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  child.stdout.on('data', (chunk) => (output += String(chunk)));
  child.stderr.on('data', (chunk) => (output += String(chunk)));
  const stopped = once(child, 'exit');
  try {
    let ready = false;
    for (let i = 0; i < 100 && child.exitCode === null; i++) {
      try {
        ready = (await fetch(base + '/api')).ok;
      } catch {
        // The actual production process may still be starting.
      }
      if (ready) break;
      await delay(100);
    }
    assert.ok(ready, output);
    const home = await fetch(base + '/');
    assert.equal(home.status, 200);
    assert.match(await home.text(), /ORDO/);
    await exercise(base);
  } finally {
    if (child.exitCode === null) child.kill('SIGTERM');
    await stopped;
  }
}

test('compiled SSR and offline servers reopen the same immutable plan and accept the same commands', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ordo-parity-'));
  const db = join(dir, 'project.sqlite');
  let applied: Snapshot | undefined;
  let reversed: Snapshot | undefined;
  async function post(
    base: string,
    body: object,
    status = 200,
    headers: Record<string, string> = {},
  ) {
    const response = await fetch(base + '/api', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
    });
    const text = await response.text();
    assert.equal(response.status, status, text.slice(0, 500));
    return status === 200 ? (JSON.parse(text) as Snapshot) : undefined;
  }
  async function read(base: string, id: string): Promise<Snapshot> {
    const response = await fetch(base + '/api?project=' + encodeURIComponent(id));
    assert.equal(response.status, 200);
    return response.json() as Promise<Snapshot>;
  }
  async function protect(base: string, p: Snapshot) {
    const command = {
      op: 'planned_reverse',
      project: p.project.id,
      revision: p.project.revision,
      application_id: p.plannedApplications![0]!.id,
      confirmed: true,
    };
    await post(base, command, 403, { origin: 'https://foreign.invalid' });
    await post(base, { ...command, revision: p.project.revision - 1 }, 409, { origin: base });
    // Fetch may normalize Host. Exercise the actual HTTP wire header instead.
    const status = await new Promise<number | undefined>((resolve, reject) => {
      const req = request(
        base + '/api',
        {
          method: 'POST',
          headers: { host: 'foreign.invalid', 'content-type': 'application/json' },
        },
        (res) => {
          res.resume();
          res.on('end', () => resolve(res.statusCode));
        },
      );
      req.on('error', reject);
      req.end(JSON.stringify(command));
    });
    assert.equal(status, 403);
  }
  try {
    await runServer('scripts/start.mjs', db, async (base) => {
      let p = (await post(base, { op: 'create', name: 'Parity' }))!;
      async function command(op: string, fields: object = {}) {
        p = (await post(base, {
          op,
          project: p.project.id,
          revision: p.project.revision,
          ...fields,
        }))!;
      }
      await command('save', {
        table: 'activities',
        patches: [
          { id: 'a', name: 'A', group_name: '건축', start_day: 4, end_day: 6 },
          { id: 'b', name: 'B', group_name: '건축', start_day: 6, end_day: 8 },
        ],
      });
      await command('save', {
        table: 'dependencies',
        patches: [{ id: 'ab', predecessor_id: 'a', successor_id: 'b', kind: 'FS', lag_days: 0 }],
      });
      await command('constraints_save', {
        patch: { activity_id: 'a', constraints: [{ kind: 'SNET', day: 7 }] },
      });
      await command('wbs_save', {
        patch: { id: 'package', parent_id: null, code: '01', name: 'Package', sort_order: 0 },
      });
      for (const activity_id of ['a', 'b']) {
        await command('activity_control_save', {
          patch: { activity_id, wbs_id: 'package', activity_code: activity_id },
        });
      }
      await command('wbs_activity_reorder', { activity_id: 'b', direction: -1 });
      assert.equal(p.activityControls.find((c) => c.activity_id === 'b')?.wbs_sort_order, 0);
      await command('baseline_create', { name: 'Original' });
      await command('planned_apply', { confirmed: true });
      applied = p;
      assert.equal(p.plannedApplications?.length, 1);
      await protect(base, p);
      assert.deepEqual(await read(base, p.project.id), p);
    });
    await runServer('scripts/offline.ts', db, async (base) => {
      assert.ok(applied);
      const p = await read(base, applied.project.id);
      assert.deepEqual(p, applied);
      await protect(base, p);
      reversed = (await post(base, {
        op: 'planned_reverse',
        project: p.project.id,
        revision: p.project.revision,
        application_id: p.plannedApplications![0]!.id,
        confirmed: true,
      }))!;
      assert.equal(reversed.plannedReversals?.length, 1);
      assert.equal(reversed.activities.find((a) => a.id === 'a')?.start_day, 4);
      assert.deepEqual(reversed.baselines, p.baselines);
      const restored = reversed;
      reversed = (await post(base, {
        op: 'wbs_activity_reorder',
        project: restored.project.id,
        revision: restored.project.revision,
        activity_id: 'a',
        target_activity_id: 'b',
      }))!;
      assert.equal(reversed.activityControls.find((c) => c.activity_id === 'a')?.wbs_sort_order, 0);
      assert.deepEqual(reversed.activities, restored.activities);
      assert.deepEqual(reversed.plannedReversals, restored.plannedReversals);
    });
    await runServer('scripts/start.mjs', db, async (base) => {
      assert.ok(reversed);
      let p = await read(base, reversed.project.id);
      assert.deepEqual(p, reversed);
      p = (await post(base, {
        op: 'planned_apply',
        project: p.project.id,
        revision: p.project.revision,
        confirmed: true,
      }))!;
      p = (await post(base, {
        op: 'planned_reverse',
        project: p.project.id,
        revision: p.project.revision,
        application_id: p.plannedApplications![0]!.id,
        confirmed: true,
      }))!;
      assert.equal(p.plannedReversals?.length, 2);
      assert.equal(p.activities.find((a) => a.id === 'a')?.start_day, 4);
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
