import { useState } from 'react';
import Layout, { type Page } from './components/Layout';

const descriptions: Record<Exclude<Page, 'Dashboard'>, string> = {
  Books: 'Manage your library collection in Phase 2.',
  Borrowers: 'Register borrowers in Phase 3.',
  Loans: 'Manage borrowing and returns in Phase 3.',
  Reports: 'Explore library reports in Phase 4.',
};

export default function App() {
  const [page, setPage] = useState<Page>('Dashboard');
  return (
    <Layout page={page} onNavigate={setPage}>
      <h1>{page}</h1>
      <p>{page === 'Dashboard' ? 'Welcome to BookTrack.' : descriptions[page]}</p>
    </Layout>
  );
}
