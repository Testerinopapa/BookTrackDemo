import { useEffect, useState } from 'react';
import Layout, { type Page } from './components/Layout';
import Dashboard from './components/Dashboard';
import type { LibraryData } from './models';
import { loadLibrary } from './storage';

const descriptions: Record<Exclude<Page, 'Dashboard'>, string> = {
  Books: 'Manage your library collection in Phase 2.',
  Borrowers: 'Register borrowers in Phase 3.',
  Loans: 'Manage borrowing and returns in Phase 3.',
  Reports: 'Explore library reports in Phase 4.',
};

export default function App() {
  const [page, setPage] = useState<Page>('Dashboard');
  const [data, setData] = useState<LibraryData | null>(null);
  const [error, setError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    setError(false);
    try {
      setData(loadLibrary());
    } catch {
      setError(true);
    }
  }, [loadAttempt]);

  return (
    <Layout page={page} onNavigate={setPage}>
      {error && <div className="error">
        <p role="alert">Library storage could not be loaded. Existing saved data has not been overwritten.</p>
        <button type="button" onClick={() => setLoadAttempt(attempt => attempt + 1)}>Retry loading library</button>
      </div>}
      {page === 'Dashboard' ? (
        data ? <Dashboard data={data} /> : <><h1>Dashboard</h1>{!error && <p role="status">Loading library…</p>}</>
      ) : <><h1>{page}</h1><p>{descriptions[page]}</p></>}
    </Layout>
  );
}
