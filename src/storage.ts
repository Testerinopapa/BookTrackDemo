import { emptyLibrary, type LibraryData } from './models';

export const STORAGE_KEY = 'booktrack.library.v1';
type LibraryStorage = Pick<Storage, 'getItem' | 'setItem'>;

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function optionalString(value: unknown): boolean {
  return value === undefined || typeof value === 'string';
}

function hasLibraryShape(value: unknown): value is LibraryData {
  return record(value) && value.version === 1 &&
    Array.isArray(value.books) && value.books.every((book: unknown) =>
      record(book) && typeof book.id === 'string' && typeof book.title === 'string' &&
      typeof book.author === 'string' && optionalString(book.isbn) && optionalString(book.category) &&
      typeof book.totalCopies === 'number' && Number.isSafeInteger(book.totalCopies) && book.totalCopies >= 0) &&
    Array.isArray(value.borrowers) && value.borrowers.every((borrower: unknown) =>
      record(borrower) && typeof borrower.id === 'string' && typeof borrower.name === 'string' &&
      optionalString(borrower.email)) &&
    Array.isArray(value.loans) && value.loans.every((loan: unknown) =>
      record(loan) && typeof loan.id === 'string' && typeof loan.bookId === 'string' &&
      typeof loan.borrowerId === 'string' && typeof loan.borrowedAt === 'string' &&
      typeof loan.dueAt === 'string' && (loan.returnedAt === null || typeof loan.returnedAt === 'string'));
}

function isLibrary(value: unknown): value is LibraryData {
  if (!hasLibraryShape(value)) return false;
  const bookIds = new Set(value.books.map(book => book.id));
  const borrowerIds = new Set(value.borrowers.map(borrower => borrower.id));
  const loanIds = new Set(value.loans.map(loan => loan.id));
  return bookIds.size === value.books.length &&
    borrowerIds.size === value.borrowers.length &&
    loanIds.size === value.loans.length &&
    value.loans.every(loan => bookIds.has(loan.bookId) && borrowerIds.has(loan.borrowerId));
}

export function saveLibrary(data: LibraryData, storage: LibraryStorage = window.localStorage): void {
  if (!isLibrary(data)) throw new Error('Invalid library data');
  storage.setItem(STORAGE_KEY, JSON.stringify(data));
}

export function loadLibrary(storage: LibraryStorage = window.localStorage): LibraryData {
  const raw = storage.getItem(STORAGE_KEY);
  if (raw === null) {
    const data = emptyLibrary();
    saveLibrary(data, storage);
    return data;
  }
  const data: unknown = JSON.parse(raw);
  if (!isLibrary(data)) throw new Error('Invalid or unsupported saved library data');
  return data;
}

// Only version-1 data rejected by the newer integrity rules is eligible.
export function readRepairableLibrary(storage: LibraryStorage = window.localStorage): string | null {
  const raw = storage.getItem(STORAGE_KEY);
  if (raw === null) return null;
  let data: unknown;
  try { data = JSON.parse(raw); } catch { return null; }
  return hasLibraryShape(data) && !isLibrary(data) ? raw : null;
}

export function repairLibrary(expectedRaw: string, correctedRaw: string, storage: LibraryStorage = window.localStorage): LibraryData {
  if (readRepairableLibrary(storage) !== expectedRaw) throw new Error('Saved library changed or is not eligible for repair');
  const corrected: unknown = JSON.parse(correctedRaw);
  if (!isLibrary(corrected)) throw new Error('Invalid library data');

  // Preserve the exact original bytes before replacing the active library.
  let index = 1;
  let key = `${STORAGE_KEY}.backup.${index}`;
  let existing = storage.getItem(key);
  while (existing !== null && existing !== expectedRaw) {
    key = `${STORAGE_KEY}.backup.${++index}`;
    existing = storage.getItem(key);
  }
  if (existing === null) storage.setItem(key, expectedRaw);
  if (storage.getItem(STORAGE_KEY) !== expectedRaw) throw new Error('Saved library changed during repair');
  saveLibrary(corrected, storage);
  return corrected;
}
