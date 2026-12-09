import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { once } from 'node:events';
import { openDatabase } from '../server/db.js';
import { createApp } from '../server/app.js';

test('stores five entries, retrieves ordered patient history, and validates input', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'healthtrack-'));
  const path = join(dir, 'test.sqlite');
  let db = openDatabase(path);
  const insert = db.prepare('INSERT INTO symptom_logs (patientId, description, severity, timestamp) VALUES (?, ?, ?, ?)');
  for (const day of [3, 1, 5, 2, 4]) {
    insert.run('demo:alice', `Symptom ${day}`, day, `2026-12-0${day}T12:00:00.000Z`);
  }
  insert.run('demo:bob', 'Separate patient', 8, '2026-12-01T12:00:00.000Z');
  db.close();
  db = openDatabase(path);
  const server = createApp(db, { allowDemo: true }).listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const url = `http://127.0.0.1:${server.address().port}`;
    const history = (id) => fetch(`${url}/api/patients/${id}/symptoms`).then((response) => response.json());
    const post = (overrides) => fetch(`${url}/api/symptoms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ patientId: 'alice', description: '  Headache  ', severity: 10, ...overrides }),
    });
    const { logs } = await history('alice');
    assert.deepEqual(logs.map(({ severity }) => severity), [1, 2, 3, 4, 5]);
    assert.equal(new Set(logs.map(({ timestamp }) => timestamp)).size, 5);
    assert.ok(logs.every(({ patientId }) => patientId === 'alice'));
    assert.deepEqual(await history('missing'), { logs: [] });

    for (const [input, expected] of [
      [{ description: ' \t ' }, /description/i],
      [{ severity: 0 }, /severity/i],
      [{ severity: 11 }, /severity/i],
      [{ severity: 1.5 }, /severity/i],
      [{ severity: '5' }, /severity/i],
      [{ patientId: 'invalid id' }, /journal ID/i],
    ]) {
      const response = await post(input);
      assert.equal(response.status, 400);
      assert.match((await response.json()).message, expected);
    }

    const response = await post({});
    assert.equal(response.status, 201);
    const payload = await response.json();
    assert.equal(payload.message, 'Symptom logged successfully.');
    assert.equal(payload.log.description, 'Headache');
    assert.match(payload.log.timestamp, /Z$/);
    assert.equal((await history('alice')).logs.length, 6);
    assert.equal((await history('bob')).logs.length, 1);
  } finally {
    await new Promise((done) => server.close(done));
    db.close();
    await rm(dir, { recursive: true, force: true });
  }
});
