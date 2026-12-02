import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { normalise, validateEmailChange, validateLogin, validatePasswordChange, validatePasswordReset, validatePasswordResetRequest, validateRegister, validateVerify } from './validation.ts';

const valid = {
  email: 'Alice@Example.test',
  username: 'alice_01',
  firstName: 'Alice',
  lastName: "O'Neil-Smith",
  password: 'a long enough pass',
};

function rejectedFields(overrides: Record<string, unknown>): string[] {
  const result = validateRegister({ ...valid, ...overrides });
  return result.ok ? [] : Object.keys(result.fields);
}

describe('normalise', () => {
  it('trims and composes to NFC', () => {
    assert.equal(normalise('  é  '), 'é');
  });
});

describe('validateRegister', () => {
  it('accepts a valid body and returns trimmed, NFC values with a lowercase email', () => {
    const result = validateRegister({ ...valid, firstName: '  Zoé ' });
    assert.deepEqual(result, {
      ok: true,
      value: { ...valid, email: 'alice@example.test', firstName: 'Zoé' },
    });
  });

  it('reports every failing field at once, with a message each', () => {
    const result = validateRegister({ email: 'nope', username: 'A', firstName: '', lastName: '', password: 'short' });
    assert.ok(!result.ok);
    assert.deepEqual(Object.keys(result.fields).sort(), ['email', 'firstName', 'lastName', 'password', 'username']);
    for (const message of Object.values(result.fields)) assert.match(message, /\S/);
  });

  it('rejects a body that is not an object, and absent or non-string fields', () => {
    for (const input of [undefined, null, 'text', 42, []]) {
      const result = validateRegister(input);
      assert.ok(!result.ok);
      assert.equal(Object.keys(result.fields).length, 5);
    }
    assert.deepEqual(rejectedFields({ email: 12, username: null, firstName: {}, lastName: undefined }), [
      'email',
      'username',
      'firstName',
      'lastName',
    ]);
  });

  it('ignores unknown fields', () => {
    const result = validateRegister({ ...valid, admin: true });
    assert.ok(result.ok);
    assert.deepEqual(Object.keys(result.value).sort(), ['email', 'firstName', 'lastName', 'password', 'username']);
  });

  describe('email', () => {
    it('rejects lists, quoted or bracketed forms, whitespace and control characters', () => {
      const bad = [
        'a@example.test,b@example.test',
        'a@example.test;b@example.test',
        'a b@example.test',
        '"a"@example.test',
        "a'b@example.test",
        'Alice <a@example.test>',
        'a@@example.test',
        'a@b@example.test',
        'no-at-sign.test',
        '@example.test',
        'a@',
        'a@example',
        'a@.test',
        'a@example.',
        'a\u0000@example.test',
        'a‎@example.test'.replace('‎', '\u0007'),
        `${'a'.repeat(250)}@example.test`,
        '',
      ];
      for (const email of bad) assert.deepEqual(rejectedFields({ email }), ['email'], JSON.stringify(email));
    });

    it('accepts an address of exactly 254 characters and rejects 255', () => {
      const address = (tail: number) => `${'l'.repeat(64)}@${'d'.repeat(63)}.${'e'.repeat(63)}.${'f'.repeat(tail)}.test`;
      assert.equal(address(56).length, 254);
      assert.deepEqual(rejectedFields({ email: address(56) }), []);
      assert.deepEqual(rejectedFields({ email: address(57) }), ['email']);
    });
  });

  describe('username', () => {
    it('accepts 3 to 20 lowercase letters, digits and underscores', () => {
      for (const username of ['abc', 'a_1', 'a'.repeat(20), '___']) assert.deepEqual(rejectedFields({ username }), []);
    });

    it('lowercases before applying the rule', () => {
      const result = validateRegister({ ...valid, username: '  Alice_01 ' });
      assert.ok(result.ok);
      assert.equal(result.value.username, 'alice_01');
    });

    it('rejects other lengths and characters', () => {
      for (const username of ['ab', 'a'.repeat(21), 'AB', 'al ice', 'al-ice', 'ali.ce', 'alicé', '']) {
        assert.deepEqual(rejectedFields({ username }), ['username'], username);
      }
    });
  });

  describe('first and last name', () => {
    it('accepts Unicode letters, spaces, hyphens and apostrophes', () => {
      for (const name of ['Zoé', 'Anne-Marie', "D'Artagnan", 'Jean Luc', 'Søren', '李']) {
        assert.deepEqual(rejectedFields({ firstName: name, lastName: name }), [], name);
      }
    });

    it('rejects empty, over 50 characters, digits and symbols', () => {
      for (const name of ['', '   ', 'a'.repeat(51), 'Al1ce', 'Alice!', 'Al<ice>', 'Al\u0000ice', 'Al‮ice', 'Alice_', 'Ax\u0301']) {
        assert.deepEqual(rejectedFields({ firstName: name }), ['firstName'], JSON.stringify(name));
        assert.deepEqual(rejectedFields({ lastName: name }), ['lastName'], JSON.stringify(name));
      }
    });

    it('accepts exactly 50 characters', () => {
      assert.deepEqual(rejectedFields({ firstName: 'a'.repeat(50) }), []);
    });
  });

  describe('password', () => {
    it('accepts 10 to 128 characters, counting code points', () => {
      for (const password of ['a'.repeat(10), 'a'.repeat(128), '\u{1f375}'.repeat(10)]) {
        assert.deepEqual(rejectedFields({ password }), [], password);
      }
    });

    it('rejects fewer than 10 or more than 128 characters', () => {
      for (const password of ['a'.repeat(9), 'a'.repeat(129), '\u{1f375}'.repeat(9), '', '         ']) {
        assert.deepEqual(rejectedFields({ password }), ['password'], password);
      }
    });
  });
});

describe('validateVerify', () => {
  const token = 'A'.repeat(43);

  it('accepts a 43-character base64url token', () => {
    assert.deepEqual(validateVerify({ token: `${'Ab-_9'.repeat(8)}xyz` }), { ok: true, value: { token: `${'Ab-_9'.repeat(8)}xyz` } });
    assert.deepEqual(validateVerify({ token }), { ok: true, value: { token } });
  });

  it('rejects other lengths, characters and types', () => {
    for (const bad of ['', 'A'.repeat(42), 'A'.repeat(44), `${'A'.repeat(42)}=`, `${'A'.repeat(42)}+`, 7, null]) {
      assert.equal(validateVerify({ token: bad }).ok, false, String(bad));
    }
    assert.ok(!validateVerify({}).ok);
    assert.ok(!validateVerify(undefined).ok);
  });
});

describe('validateLogin', () => {
  it('accepts a username and a password, lowercasing the username and normalising the password', () => {
    assert.deepEqual(validateLogin({ username: ' Alice_01 ', password: '  cafe\u0301 pass  ' }), {
      ok: true,
      value: { username: 'alice_01', password: 'caf\u00e9 pass' },
    });
  });

  it('applies the username rule and rejects an empty or oversized password', () => {
    for (const body of [
      { username: 'a b', password: 'x' },
      { username: 'alice_01', password: '' },
      { username: 'alice_01', password: '   ' },
      { username: 'alice_01', password: 'a'.repeat(129) },
      { username: 'alice_01' },
      null,
    ]) {
      assert.equal(validateLogin(body).ok, false, JSON.stringify(body));
    }
  });

  it('does not apply the registration password policy', () => {
    assert.equal(validateLogin({ username: 'alice_01', password: 'short' }).ok, true);
  });
});

describe('validatePasswordResetRequest', () => {
  it('trims and lowercases the email', () => {
    assert.deepEqual(validatePasswordResetRequest({ email: '  Alice@Example.COM ' }), { ok: true, value: { email: 'alice@example.com' } });
  });

  it('rejects a missing or malformed email', () => {
    for (const body of [{}, { email: 'alice' }, { email: 3 }, null]) {
      assert.equal(validatePasswordResetRequest(body).ok, false, JSON.stringify(body));
    }
  });
});

describe('validatePasswordReset', () => {
  const token = 'A'.repeat(43);

  it('accepts a token and a password of 10 to 128 characters, normalised like registration', () => {
    assert.deepEqual(validatePasswordReset({ token, password: '  café orchard 77 ' }), {
      ok: true,
      value: { token, password: 'café orchard 77' },
    });
  });

  it('reports each failing field', () => {
    const result = validatePasswordReset({ token: 'short', password: 'short' });
    assert.ok(!result.ok);
    assert.deepEqual(Object.keys(result.fields).sort(), ['password', 'token']);
    assert.equal(validatePasswordReset({ token, password: 'a'.repeat(129) }).ok, false);
  });
});

describe('validatePasswordChange', () => {
  it('accepts a current password of any strength and a new password of 10 to 128 characters', () => {
    assert.deepEqual(validatePasswordChange({ currentPassword: 'x', newPassword: '  café orchard 77 ' }), {
      ok: true,
      value: { currentPassword: 'x', newPassword: 'café orchard 77' },
    });
  });

  it('reports each failing field', () => {
    const result = validatePasswordChange({ currentPassword: '', newPassword: 'short' });
    assert.ok(!result.ok);
    assert.deepEqual(Object.keys(result.fields).sort(), ['currentPassword', 'newPassword']);
    assert.equal(validatePasswordChange({ currentPassword: 'x' }).ok, false);
  });
});

describe('validateEmailChange', () => {
  it('lowercases the email and accepts a current password of any strength', () => {
    assert.deepEqual(validateEmailChange({ email: ' New@Example.test ', currentPassword: 'x' }), {
      ok: true,
      value: { email: 'new@example.test', currentPassword: 'x' },
    });
  });

  it('reports each failing field', () => {
    const result = validateEmailChange({ email: 'not an email', currentPassword: '' });
    assert.ok(!result.ok);
    assert.deepEqual(Object.keys(result.fields).sort(), ['currentPassword', 'email']);
    assert.equal(validateEmailChange({ email: 'a@b.test' }).ok, false);
  });
});
