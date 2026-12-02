import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { commonPasswordKeys } from './password-keys.ts';

describe('commonPasswordKeys', () => {
  it('lowercases, and strips leading and trailing digits and symbols', () => {
    assert.deepEqual(commonPasswordKeys('Sunshine123!'), ['sunshine', 'sunshine123!']);
    assert.deepEqual(commonPasswordKeys('!!Sunshine'), ['sunshine', '!!sunshine']);
  });

  it('folds common l33t substitutions', () => {
    assert.equal(commonPasswordKeys('P@ssw0rd')[0], commonPasswordKeys('password')[0]);
    assert.equal(commonPasswordKeys('Pa55w0rd!')[0], commonPasswordKeys('password')[0]);
    assert.equal(commonPasswordKeys('l3tm31n')[0], commonPasswordKeys('letmein')[0]);
  });

  it('treats i, l, 1 and ! as the same letter', () => {
    assert.equal(commonPasswordKeys('Welcome')[0], commonPasswordKeys('We1come')[0]);
    assert.equal(commonPasswordKeys('Hello')[0], commonPasswordKeys('He!!o')[0]);
  });

  it('keeps the lowercase form when nothing but digits and symbols is left', () => {
    assert.deepEqual(commonPasswordKeys('1234567890'), ['1234567890']);
    assert.deepEqual(commonPasswordKeys('!?!?!?!?!?'), ['!?!?!?!?!?']);
  });

  it('keeps inner digits, symbols and spaces in place', () => {
    assert.deepEqual(commonPasswordKeys('correct horse 4 battery'), [
      'correct horse a battery',
      'correct horse 4 battery',
    ]);
  });

  it('composes to NFC before comparing', () => {
    assert.deepEqual(commonPasswordKeys('Café'), commonPasswordKeys('Café'));
    assert.equal(commonPasswordKeys('Café')[0], 'café'.normalize('NFC'));
  });

  it('answers an empty list for an empty password', () => {
    assert.deepEqual(commonPasswordKeys(''), []);
  });
});
