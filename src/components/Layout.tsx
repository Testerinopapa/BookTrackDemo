import type { ReactNode } from 'react';

const pages = ['Dashboard', 'Books', 'Borrowers', 'Loans', 'Reports'] as const;
export type Page = typeof pages[number];

interface Props {
  page: Page;
  onNavigate: (page: Page) => void;
  children: ReactNode;
}

export default function Layout({ page, onNavigate, children }: Props) {
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">BookTrack</div>
        <nav aria-label="Library navigation">
          {pages.map(item => (
            <button key={item} type="button" aria-current={page === item ? 'page' : undefined}
              onClick={() => onNavigate(item)}>{item}</button>
          ))}
        </nav>
      </aside>
      <main className="content">{children}</main>
    </div>
  );
}
