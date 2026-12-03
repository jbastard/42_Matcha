import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isUuid,
  normalise,
  normaliseTag,
  validateEmailChange,
  validateLocation,
  validateLocationQuery,
  validateLogin,
  validateProfilePatch,
  validateProfilePicture,
  validatePasswordChange,
  validatePasswordReset,
  validatePasswordResetRequest,
  validateRegister,
  validateTagPrefix,
  validateTags,
  validateVerify,
} from './validation.ts';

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

describe('validateProfilePatch', () => {
  const today = new Date('2026-06-15T10:00:00Z');

  function patch(input: unknown) {
    return validateProfilePatch(input, today);
  }

  function rejected(input: unknown): string[] {
    const result = patch(input);
    return result.ok ? [] : Object.keys(result.fields);
  }

  it('accepts an empty body and changes nothing', () => {
    assert.deepEqual(patch({}), { ok: true, value: {} });
  });

  it('accepts every field and returns trimmed, NFC values', () => {
    assert.deepEqual(
      patch({
        firstName: ' Zoé ',
        lastName: 'Martin',
        gender: 'woman',
        interestedIn: ['man'],
        biography: '  Hello\nthere  ',
        birthDate: '2000-02-29',
      }),
      {
        ok: true,
        value: { firstName: 'Zoé', lastName: 'Martin', gender: 'woman', interestedIn: ['man'], biography: 'Hello\nthere', birthDate: '2000-02-29' },
      },
    );
  });

  it('rejects a body that is not an object', () => {
    for (const input of [undefined, null, 'text', 42, []]) assert.equal(patch(input).ok, false);
  });

  it('rejects null on every field', () => {
    assert.deepEqual(
      rejected({ firstName: null, lastName: null, gender: null, interestedIn: null, biography: null, birthDate: null }).sort(),
      ['biography', 'birthDate', 'firstName', 'gender', 'interestedIn', 'lastName'],
    );
  });

  it('rejects unknown keys', () => {
    assert.deepEqual(rejected({ gender: 'man', isComplete: true, 'gender = NULL --': 'x' }), ['isComplete', 'gender = NULL --']);
  });

  it('rejects an invalid first or last name', () => {
    assert.deepEqual(rejected({ firstName: '', lastName: 'R2-D2' }), ['firstName', 'lastName']);
  });

  it('accepts man or woman as Gender, nothing else', () => {
    assert.equal(patch({ gender: 'man' }).ok, true);
    for (const gender of ['other', 'Man', '', 1]) assert.deepEqual(rejected({ gender }), ['gender']);
  });

  describe('interestedIn', () => {
    it('accepts one or both genders', () => {
      assert.equal(patch({ interestedIn: ['woman'] }).ok, true);
      assert.deepEqual(patch({ interestedIn: ['woman', 'man'] }), { ok: true, value: { interestedIn: ['man', 'woman'] } });
    });

    it('rejects an empty set, duplicates, unknown values and non-arrays', () => {
      for (const interestedIn of [[], ['man', 'man'], ['robot'], 'man', [1]]) {
        assert.deepEqual(rejected({ interestedIn }), ['interestedIn']);
      }
    });
  });

  describe('biography', () => {
    it('accepts 500 characters with line breaks', () => {
      assert.equal(patch({ biography: `${'é'.repeat(250)}\n${'a'.repeat(249)}` }).ok, true);
    });

    it('rejects an empty or a 501-character biography', () => {
      assert.deepEqual(rejected({ biography: '   ' }), ['biography']);
      assert.deepEqual(rejected({ biography: 'a'.repeat(501) }), ['biography']);
    });

    it('rejects control characters other than a line break', () => {
      for (const control of ['\u0000', '\t', '\r', '\u007f', '\u0085']) {
        assert.deepEqual(rejected({ biography: `a${control}b` }), ['biography']);
      }
    });

    it('rejects bidi overrides and isolates', () => {
      for (const bidi of ['‪', '‮', '⁦', '⁩']) {
        assert.deepEqual(rejected({ biography: `a${bidi}b` }), ['biography']);
      }
    });
  });

  describe('birthDate', () => {
    it('accepts an age of exactly 18 and exactly 120', () => {
      assert.equal(patch({ birthDate: '2008-06-15' }).ok, true);
      assert.equal(patch({ birthDate: '1905-06-16' }).ok, true);
    });

    it('rejects an age under 18 or over 120', () => {
      assert.deepEqual(rejected({ birthDate: '2008-06-16' }), ['birthDate']);
      assert.deepEqual(rejected({ birthDate: '1905-06-15' }), ['birthDate']);
    });

    it('rejects an impossible date or another format', () => {
      for (const birthDate of ['2001-02-29', '2000-13-01', '2000-1-01', '01/02/2000', '2000-01-01T00:00:00Z', '']) {
        assert.deepEqual(rejected({ birthDate }), ['birthDate']);
      }
    });
  });
});

describe('normaliseTag', () => {
  it('trims, lowercases and drops leading #', () => {
    assert.equal(normaliseTag('  #Vegan '), 'vegan');
    assert.equal(normaliseTag('##Rock-Climbing'), 'rock-climbing');
    assert.equal(normaliseTag('vegan'), 'vegan');
  });

  it('keeps a # that is not leading, for the charset to reject', () => {
    assert.equal(normaliseTag('c#'), 'c#');
  });
});

describe('validateTags', () => {
  const names = (count: number) => Array.from({ length: count }, (_, index) => `tag-${index}`);

  it('accepts 1 to 10 tags and returns them normalised', () => {
    assert.deepEqual(validateTags({ tags: ['#Vegan', 'Rock-Climbing', 'k2'] }), {
      ok: true,
      value: { tags: ['vegan', 'rock-climbing', 'k2'] },
    });
    assert.equal(validateTags({ tags: names(10) }).ok, true);
  });

  it('merges names that normalise to the same tag', () => {
    assert.deepEqual(validateTags({ tags: ['#Vegan', 'vegan', 'VEGAN'] }), { ok: true, value: { tags: ['vegan'] } });
  });

  it('rejects 0 or more than 10 tags', () => {
    assert.deepEqual(validateTags({ tags: [] }), { ok: false, fields: { tags: 'Choose 1 to 10 tags.' } });
    assert.deepEqual(validateTags({ tags: names(11) }), { ok: false, fields: { tags: 'Choose 1 to 10 tags.' } });
  });

  it('rejects a name outside the tag charset or length', () => {
    for (const tag of ['a', 'x'.repeat(31), 'c++', 'two words', 'café', "o'neil", '%', '<img src=x>', '#']) {
      const result = validateTags({ tags: ['vegan', tag] });
      assert.ok(!result.ok, tag);
      assert.deepEqual(Object.keys(result.fields), ['tags']);
    }
  });

  it('accepts names of exactly 2 and 30 characters', () => {
    assert.equal(validateTags({ tags: ['ab', 'x'.repeat(30)] }).ok, true);
  });

  it('rejects a body without a list of strings', () => {
    for (const input of [undefined, null, [], {}, { tags: 'vegan' }, { tags: [1] }, { tags: [null] }]) {
      assert.deepEqual(Object.keys((validateTags(input) as { fields: object }).fields), ['tags']);
    }
  });
});

describe('validateTagPrefix', () => {
  it('accepts 2 to 30 characters of the tag charset, normalised', () => {
    assert.deepEqual(validateTagPrefix({ prefix: 've' }), { ok: true, value: { prefix: 've' } });
    assert.deepEqual(validateTagPrefix({ prefix: '#Ve' }), { ok: true, value: { prefix: 've' } });
    assert.equal(validateTagPrefix({ prefix: 'x'.repeat(30) }).ok, true);
  });

  it('rejects a short prefix, LIKE wildcards and SQL payloads', () => {
    for (const prefix of ['v', '', 'x'.repeat(31), '%', 've%', '_a', 'a_', '\\a', "a'", "' OR 1=1 --", 'a; DROP TABLE tags', "' UNION SELECT email FROM users --"]) {
      assert.deepEqual(Object.keys((validateTagPrefix({ prefix }) as { fields: object }).fields), ['prefix'], prefix);
    }
  });

  it('rejects a missing or repeated prefix', () => {
    assert.equal(validateTagPrefix({}).ok, false);
    assert.equal(validateTagPrefix({ prefix: ['ve', 'vi'] }).ok, false);
  });
});

describe('isUuid', () => {
  it('accepts a uuid in either case', () => {
    assert.equal(isUuid('0193a1b2-c3d4-7e5f-8a6b-7c8d9e0f1a2b'), true);
    assert.equal(isUuid('0193A1B2-C3D4-7E5F-8A6B-7C8D9E0F1A2B'), true);
  });

  it('rejects anything else', () => {
    for (const value of ['', 'nope', '0193a1b2-c3d4-7e5f-8a6b-7c8d9e0f1a2', '0193a1b2c3d47e5f8a6b7c8d9e0f1a2b', "0193a1b2-c3d4-7e5f-8a6b-7c8d9e0f1a2' OR '1'='1", '0193a1b2-c3d4-7e5f-8a6b-7c8d9e0f1a2g']) {
      assert.equal(isUuid(value), false, value);
    }
  });
});

describe('validateProfilePicture', () => {
  it('accepts a uuid photoId', () => {
    const photoId = '0193a1b2-0000-7000-8000-000000000000';
    assert.deepEqual(validateProfilePicture({ photoId }), { ok: true, value: { photoId } });
  });

  it('rejects a missing, non-text or malformed photoId', () => {
    for (const input of [{}, { photoId: 42 }, { photoId: 'nope' }, { photoId: "1' OR '1'='1" }]) {
      assert.equal(validateProfilePicture(input).ok, false, JSON.stringify(input));
    }
  });
});

describe('validateLocationQuery', () => {
  it('accepts 2 to 200 characters, trimmed', () => {
    assert.deepEqual(validateLocationQuery({ q: '  Le Havre ' }), { ok: true, value: { q: 'Le Havre' } });
    assert.ok(validateLocationQuery({ q: 'x'.repeat(200) }).ok);
  });

  it('rejects a missing, short, long or control-character query', () => {
    for (const input of [{}, { q: 'x' }, { q: '  x  ' }, { q: 'x'.repeat(201) }, { q: 'Par\u0000is' }, { q: 'Paris\u202E' }, { q: ['Paris'] }]) {
      const result = validateLocationQuery(input);
      assert.ok(!result.ok, JSON.stringify(input));
      assert.deepEqual(Object.keys(result.fields), ['q']);
    }
  });
});

describe('validateLocation', () => {
  it('accepts a source and coordinates in range, ignoring other fields', () => {
    assert.deepEqual(validateLocation({ source: 'gps', lat: -90, lng: 180, label: 'Anywhere' }), {
      ok: true,
      value: { source: 'gps', lat: -90, lng: 180 },
    });
    assert.ok(validateLocation({ source: 'manual', lat: 48.8838, lng: -2.3215 }).ok);
  });

  it('rejects out-of-range, non-finite or non-number coordinates', () => {
    for (const [lat, lng] of [
      [90.0001, 0],
      [-91, 0],
      [0, 180.5],
      [0, -181],
      ['48.8', 2.3],
      [null, 2.3],
      [Number.NaN, 2.3],
      [48.8, Number.POSITIVE_INFINITY],
    ]) {
      const result = validateLocation({ source: 'gps', lat, lng });
      assert.ok(!result.ok, `${lat}, ${lng}`);
      assert.ok(Object.keys(result.fields).every((field) => field === 'lat' || field === 'lng'));
    }
  });

  it('rejects a source other than gps or manual', () => {
    const result = validateLocation({ source: 'ip', lat: 1, lng: 1 });
    assert.ok(!result.ok);
    assert.deepEqual(Object.keys(result.fields), ['source']);
  });

  it('rejects a body that is not an object', () => {
    assert.ok(!validateLocation(null).ok);
    assert.ok(!validateLocation([1, 2]).ok);
  });
});
