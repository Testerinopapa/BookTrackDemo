import type { LibraryData } from '../models';

export default function Dashboard({ data }: { data: LibraryData }) {
  const activeLoans = data.loans.filter(loan => loan.returnedAt === null);
  const activeLoansByBook = new Map<string, number>();
  for (const loan of activeLoans) {
    activeLoansByBook.set(loan.bookId, (activeLoansByBook.get(loan.bookId) ?? 0) + 1);
  }
  const availableCopies = data.books.reduce((sum, book) =>
    sum + Math.max(0, book.totalCopies - (activeLoansByBook.get(book.id) ?? 0)), 0);
  const metrics = [
    { label: 'Book titles', value: data.books.length },
    { label: 'Total copies', value: data.books.reduce((sum, book) => sum + book.totalCopies, 0) },
    { label: 'Available copies', value: availableCopies },
    { label: 'Active loans', value: activeLoans.length },
    { label: 'Completed loans', value: data.loans.length - activeLoans.length },
    { label: 'Borrowers', value: data.borrowers.length },
  ];
  return (
    <>
      <h1>Dashboard</h1>
      <p className="muted">A quick overview of your library.</p>
      <section className="metrics" aria-label="Library overview">
        {metrics.map(metric => (
          <article className="metric" key={metric.label}>
            <h2>{metric.label}</h2>
            <p>{metric.value}</p>
          </article>
        ))}
      </section>
      {data.books.length === 0 && <section className="empty-state">
        <h2>Your library is empty</h2>
        <p>Book management will be available in Phase 2.</p>
      </section>}
      <p className="muted">Library data is stored in this browser.</p>
    </>
  );
}
