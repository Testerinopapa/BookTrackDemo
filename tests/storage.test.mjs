import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('../', import.meta.url));
const output = mkdtempSync(join(tmpdir(), 'booktrack-storage-'));
after(() => rmSync(output, { recursive: true, force: true }));
execFileSync(process.execPath, [require.resolve('typescript/bin/tsc'), '--strict', '--target', 'ES2022', '--module', 'commonjs', '--outDir', output, 'src/storage.ts', 'src/models.ts'], { cwd: root, stdio: 'inherit' });
const { loadLibrary, saveLibrary, STORAGE_KEY, readRepairableLibrary, repairLibrary } = require(join(output, 'storage.js'));

function library() {
  return {
    version: 1,
    books: [{ id: 'book-1', title: 'Example', author: 'Author', totalCopies: 2 }],
    borrowers: [{ id: 'borrower-1', name: 'Reader' }],
    loans: [{ id: 'loan-1', bookId: 'book-1', borrowerId: 'borrower-1', borrowedAt: '2026-01-01', dueAt: '2026-01-14', returnedAt: null }],
  };
}

function memoryStorage(initial = null) {
  let raw = initial;
  return {
    getItem(key) { assert.equal(key, STORAGE_KEY); return raw; },
    setItem(key, value) { assert.equal(key, STORAGE_KEY); raw = value; },
  };
}

test('initializes and persists an empty library', () => {
  const storage = memoryStorage();
  const empty = { version: 1, books: [], borrowers: [], loans: [] };
  assert.deepEqual(loadLibrary(storage), empty);
  assert.equal(storage.getItem(STORAGE_KEY), JSON.stringify(empty));
});

test('round trips valid active and returned loans', () => {
  const data = library();
  data.loans.push({ ...data.loans[0], id: 'loan-2', returnedAt: '2026-01-05' });
  const storage = memoryStorage();
  saveLibrary(data, storage);
  assert.deepEqual(loadLibrary(storage), data);
});

test('IDs may coincide across distinct record types', () => {
  const data = library();
  data.books[0].id = data.borrowers[0].id = data.loans[0].id = 'shared';
  data.loans[0].bookId = data.loans[0].borrowerId = 'shared';
  const storage = memoryStorage();
  saveLibrary(data, storage);
  assert.deepEqual(loadLibrary(storage), data);
});

const invalidCases = [
  ['duplicate book ID', data => data.books.push({ ...data.books[0] })],
  ['duplicate borrower ID', data => data.borrowers.push({ ...data.borrowers[0] })],
  ['duplicate loan ID', data => data.loans.push({ ...data.loans[0] })],
  ['missing book', data => { data.loans[0].bookId = 'missing'; }],
  ['missing borrower', data => { data.loans[0].borrowerId = 'missing'; }],
  ['returned loan with missing book', data => { data.loans[0].returnedAt = '2026-01-05'; data.books = []; }],
  ['invalid record shape', data => { data.books[0].totalCopies = -1; }],
  ['unsupported schema', data => { data.version = 2; }],
];

for (const [name, invalidate] of invalidCases) {
  test(`rejects ${name} on load without changing saved bytes`, () => {
    const data = library();
    invalidate(data);
    const raw = JSON.stringify(data);
    const storage = memoryStorage(raw);
    assert.throws(() => loadLibrary(storage), /Invalid or unsupported saved library data/);
    assert.equal(storage.getItem(STORAGE_KEY), raw);
  });
  test(`rejects ${name} on save without replacing valid data`, () => {
    const data = library();
    const raw = JSON.stringify(data);
    const storage = memoryStorage(raw);
    invalidate(data);
    assert.throws(() => saveLibrary(data, storage), /Invalid library data/);
    assert.equal(storage.getItem(STORAGE_KEY), raw);
  });
}

test('malformed JSON is preserved', () => {
  const raw = '{broken';
  const storage = memoryStorage(raw);
  assert.throws(() => loadLibrary(storage), SyntaxError);
  assert.equal(storage.getItem(STORAGE_KEY), raw);
});

test('storage access and write errors propagate to the caller', () => {
  const error = new Error('storage denied');
  const storage = { getItem() { throw error; }, setItem() { throw error; } };
  assert.throws(() => loadLibrary(storage), error);
  assert.throws(() => saveLibrary(library(), storage), error);
});

function recoveryStorage(raw) {
  const entries = new Map([[STORAGE_KEY, raw]]);
  return { getItem: key => entries.get(key) ?? null, setItem: (key, value) => entries.set(key, value) };
}

for (const [name, invalidate] of invalidCases.slice(0, 6)) {
  test(`explicitly repairs legacy ${name} and backs up the original`, () => {
    const data = library();
    invalidate(data);
    const raw = JSON.stringify(data, null, 2);
    const storage = recoveryStorage(raw);
    assert.equal(readRepairableLibrary(storage), raw);
    assert.equal(storage.getItem(STORAGE_KEY), raw);
    assert.deepEqual(repairLibrary(raw, JSON.stringify(library()), storage), library());
    assert.equal(storage.getItem(`${STORAGE_KEY}.backup.1`), raw);
    assert.deepEqual(loadLibrary(storage), library());
    assert.equal(readRepairableLibrary(storage), null);
  });
}

test('does not offer repair for malformed JSON, unsupported schemas or valid data', () => {
  for (const raw of ['{broken', JSON.stringify({ ...library(), version: 2 }), JSON.stringify(library()), null]) {
    assert.equal(readRepairableLibrary(recoveryStorage(raw)), null);
  }
});

test('rejects invalid corrections and stale originals without writing', () => {
  const data = library();
  data.loans[0].bookId = 'missing';
  const raw = JSON.stringify(data);
  const storage = recoveryStorage(raw);
  assert.throws(() => repairLibrary(raw, raw, storage), /Invalid library data/);
  assert.throws(() => repairLibrary(raw + ' ', JSON.stringify(library()), storage), /changed/);
  assert.equal(storage.getItem(STORAGE_KEY), raw);
  assert.equal(storage.getItem(`${STORAGE_KEY}.backup.1`), null);
});

test('preserves earlier backups and refuses to replace active data if backup fails', () => {
  const data = library();
  data.books.push({ ...data.books[0] });
  const raw = JSON.stringify(data);
  const storage = recoveryStorage(raw);
  storage.setItem(`${STORAGE_KEY}.backup.1`, 'earlier backup');
  const denied = { getItem: storage.getItem, setItem() { throw new Error('quota exceeded'); } };
  assert.throws(() => repairLibrary(raw, JSON.stringify(library()), denied), /quota exceeded/);
  assert.equal(storage.getItem(STORAGE_KEY), raw);
  repairLibrary(raw, JSON.stringify(library()), storage);
  assert.equal(storage.getItem(`${STORAGE_KEY}.backup.1`), 'earlier backup');
  assert.equal(storage.getItem(`${STORAGE_KEY}.backup.2`), raw);
});

test('retains the original and backup if writing the repaired data fails', () => {
  const data = library();
  data.loans[0].borrowerId = 'missing';
  const raw = JSON.stringify(data);
  const storage = recoveryStorage(raw);
  const denied = { getItem: storage.getItem, setItem(key, value) {
    if (key === STORAGE_KEY) throw new Error('write denied');
    storage.setItem(key, value);
  } };
  assert.throws(() => repairLibrary(raw, JSON.stringify(library()), denied), /write denied/);
  assert.equal(storage.getItem(STORAGE_KEY), raw);
  assert.equal(storage.getItem(`${STORAGE_KEY}.backup.1`), raw);
});
