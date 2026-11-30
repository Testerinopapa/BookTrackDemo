export interface Book {
  id: string;
  title: string;
  author: string;
  isbn?: string;
  category?: string;
  totalCopies: number;
}

export interface Borrower {
  id: string;
  name: string;
  email?: string;
}

export interface Loan {
  id: string;
  bookId: string;
  borrowerId: string;
  borrowedAt: string;
  dueAt: string;
  returnedAt: string | null;
}

export interface LibraryData {
  version: 1;
  books: Book[];
  borrowers: Borrower[];
  loans: Loan[];
}

export function emptyLibrary(): LibraryData {
  return { version: 1, books: [], borrowers: [], loans: [] };
}
