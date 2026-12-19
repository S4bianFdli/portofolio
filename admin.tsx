import { createRoot } from 'react-dom/client';
import { AdminApp } from './AdminApp';
import { ErrorBoundary } from './ErrorBoundary';
import './index.css';

const container = document.getElementById('admin-root');
if (container) {
  const root = createRoot(container);
  root.render(
    <ErrorBoundary>
      <AdminApp />
    </ErrorBoundary>
  );
}
