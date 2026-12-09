import test from 'node:test';
import assert from 'node:assert/strict';
import { dailyAverages } from '../src/trends.js';

test('uses 30 UTC dates, averages same-day entries and leaves gaps', () => {
  const days = dailyAverages([
    { timestamp: '2026-11-09T23:59:59Z', severity: 10 },
    { timestamp: '2026-11-10T00:00:00Z', severity: 2 },
    { timestamp: '2026-12-09T10:00:00Z', severity: 3 },
    { timestamp: '2026-12-09T11:00:00Z', severity: 8 },
    { timestamp: '2026-12-10T00:00:00Z', severity: 10 },
  ], new Date('2026-12-09T12:00:00Z'));
  assert.equal(days.length, 30);
  assert.deepEqual(days[0], { date: '2026-11-10', average: 2 });
  assert.deepEqual(days[29], { date: '2026-12-09', average: 5.5 });
  assert.ok(days.slice(1, -1).every(({ average }) => average === null));
});
