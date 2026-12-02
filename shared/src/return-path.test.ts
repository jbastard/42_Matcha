import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { safeReturnPath } from './return-path.ts';

describe('safeReturnPath', () => {
  it('keeps a relative path with its query and fragment', () => {
    for (const path of ['/', '/discover', '/profiles/abc?tab=1', '/search#top']) assert.equal(safeReturnPath(path), path);
  });

  it('falls back to / for anything else', () => {
    for (const path of ['//evil.test', '/\\evil.test', 'https://evil.test', 'evil', 'javascript:alert(1)', '', '/a\nb', '/\\', null, undefined]) {
      assert.equal(safeReturnPath(path), '/', String(path));
    }
  });
});
