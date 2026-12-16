import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { distanceBand } from './profile-projection.ts';

describe('distanceBand', () => {
  it('is near under 10 km, mid under 50 km, far from 50 km', () => {
    assert.equal(distanceBand(0), 'near');
    assert.equal(distanceBand(9_999), 'near');
    assert.equal(distanceBand(10_000), 'mid');
    assert.equal(distanceBand(49_999), 'mid');
    assert.equal(distanceBand(50_000), 'far');
  });
});
