import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { now, setNow } from './clock.ts';

describe('clock', () => {
  afterEach(() => setNow(null));

  it('follows the system time by default', () => {
    const before = Date.now();
    const read = now().getTime();
    assert.ok(read >= before && read <= Date.now());
  });

  it('answers the instant a test set, until it is cleared', () => {
    const instant = new Date('2026-01-02T03:04:05.000Z');
    setNow(instant);
    assert.equal(now().toISOString(), '2026-01-02T03:04:05.000Z');
    setNow(null);
    assert.notEqual(now().toISOString(), '2026-01-02T03:04:05.000Z');
  });

  it('hands out a copy, so a caller cannot move the clock', () => {
    setNow(new Date('2026-01-02T03:04:05.000Z'));
    now().setFullYear(1999);
    assert.equal(now().toISOString(), '2026-01-02T03:04:05.000Z');
  });
});
