import { createRoot } from 'react-dom/client';
import { AppShell } from './components/layout/app-shell.tsx';
import './client/style.css';

const root = document.getElementById('root');
if (!root) throw new Error('ORDO root missing');
createRoot(root).render(<AppShell />);
