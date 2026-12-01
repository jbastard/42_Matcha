import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findDestructiveOperations } from './destructive-migrations.ts';

const rules = (sql: string) => findDestructiveOperations(sql).map(({ rule }) => rule);

test('flags DROP of a table, a column or a default', () => {
  assert.deepEqual(rules('DROP TABLE likes;'), ['DROP']);
  assert.deepEqual(rules('ALTER TABLE users DROP COLUMN bio;'), ['DROP']);
  assert.deepEqual(rules('ALTER TABLE users ALTER COLUMN bio DROP DEFAULT;'), ['DROP']);
});

test('flags RENAME of a table or a column', () => {
  assert.deepEqual(rules('ALTER TABLE users RENAME TO members;'), ['RENAME']);
  assert.deepEqual(rules('ALTER TABLE users RENAME COLUMN bio TO about;'), ['RENAME']);
});

test('flags a column type change, with or without COLUMN and SET DATA', () => {
  assert.deepEqual(rules('ALTER TABLE users ALTER COLUMN age TYPE bigint;'), ['ALTER ... TYPE']);
  assert.deepEqual(rules('ALTER TABLE users ALTER age TYPE bigint;'), ['ALTER ... TYPE']);
  assert.deepEqual(rules('ALTER TABLE users ALTER COLUMN "age" SET DATA TYPE bigint;'), ['ALTER ... TYPE']);
});

test('flags SET NOT NULL', () => {
  assert.deepEqual(rules('ALTER TABLE users ALTER COLUMN bio SET NOT NULL;'), ['SET NOT NULL']);
});

test('flags ADD ... NOT NULL only when the clause has no DEFAULT', () => {
  assert.deepEqual(rules('ALTER TABLE users ADD COLUMN score int NOT NULL;'), ['ADD ... NOT NULL without DEFAULT']);
  assert.deepEqual(rules('ALTER TABLE users ADD COLUMN score int NOT NULL DEFAULT 0;'), []);
  assert.deepEqual(
    rules('ALTER TABLE users ADD COLUMN a int NOT NULL DEFAULT 0, ADD COLUMN b numeric(5, 2) NOT NULL;'),
    ['ADD ... NOT NULL without DEFAULT'],
  );
});

test('flags nothing in an additive migration', () => {
  const sql = `
    CREATE TABLE tags (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, name text NOT NULL UNIQUE);
    ALTER TABLE users ADD COLUMN bio text;
    CREATE INDEX users_bio_idx ON users (bio);
    ALTER TABLE users ALTER COLUMN bio SET DEFAULT ''
  `;
  assert.deepEqual(rules(sql), []);
});

test('ignores keywords inside comments, string literals and quoted identifiers', () => {
  const sql = `
    -- DROP TABLE users;
    /* RENAME everything
       later */
    INSERT INTO notes (body) VALUES ('DROP TABLE users; SET NOT NULL');
    CREATE TABLE "drop" (id int);
  `;
  assert.deepEqual(rules(sql), []);
});

test('ignores a column named type and an ALTER TYPE on an enum', () => {
  assert.deepEqual(rules('ALTER TABLE photos ADD COLUMN type text;'), []);
  assert.deepEqual(rules("ALTER TYPE mood ADD VALUE 'calm';"), []);
});

test('reports the line where each flagged statement starts', () => {
  const sql = 'CREATE TABLE a (id int);\n\n-- note\nALTER TABLE a\n  DROP COLUMN id;\n';
  assert.deepEqual(findDestructiveOperations(sql), [
    { rule: 'DROP', line: 4, statement: 'ALTER TABLE a DROP COLUMN id' },
  ]);
});
