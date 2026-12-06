import { useEffect, useState } from 'react';
import Layout, { type Page } from './components/Layout';
import Dashboard from './components/Dashboard';
import type { LibraryData } from './models';
import { loadLibrary, readRepairableLibrary, repairLibrary } from './storage';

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
  const [repairSource, setRepairSource] = useState<string | null>(null);
  const [repairDraft, setRepairDraft] = useState('');
  const [repairError, setRepairError] = useState('');

  useEffect(() => {
    setError(false);
    setRepairSource(null);
    setRepairDraft('');
    setRepairError('');
    try {
      setData(loadLibrary());
    } catch {
      setData(null);
      setError(true);
      try {
        const raw = readRepairableLibrary();
        setRepairSource(raw);
        if (raw !== null) setRepairDraft(raw);
      } catch { /* Storage may be inaccessible; keep the normal retry option. */ }
    }
  }, [loadAttempt]);

  function applyRepair() {
    if (repairSource === null) return;
    try {
      setData(repairLibrary(repairSource, repairDraft));
      setError(false);
      setRepairSource(null);
      setRepairDraft('');
      setRepairError('');
    } catch {
      setRepairError('Repair failed. Check the JSON, unique IDs, and loan references, or retry loading if saved data has changed. The original was not replaced by this failed repair.');
    }
  }

  return (
    <Layout page={page} onNavigate={setPage}>
      {error && <div className="error">
        <p role="alert">Library storage could not be loaded. Existing saved data has not been overwritten.</p>
        <button type="button" onClick={() => setLoadAttempt(attempt => attempt + 1)}>Retry loading library</button>
        {repairSource !== null && <section aria-label="Repair saved library">
          <h2>Repair saved library</h2>
          <p>Duplicate IDs or missing book or borrower references were found. Correct the JSON below. Saving requires valid records and keeps a backup of the original in this browser.</p>
          <label htmlFor="repair-json">Saved library JSON</label>
          <textarea id="repair-json" rows={12} value={repairDraft}
            onChange={event => setRepairDraft(event.target.value)} />
          <button type="button" onClick={applyRepair}>Back up original and save repaired library</button>
          {repairError && <p role="alert">{repairError}</p>}
        </section>}
      </div>}
      {page === 'Dashboard' ? (
        data ? <Dashboard data={data} /> : <><h1>Dashboard</h1>{!error && <p role="status">Loading library…</p>}</>
      ) : <><h1>{page}</h1><p>{descriptions[page]}</p></>}
    </Layout>
  );
}
