import { createRoot } from 'react-dom/client';
import { AppShell } from './components/layout/app-shell.tsx';
import './styles/app.css';

const root = document.getElementById('root');
if (!root) throw new Error('ORDO root missing');
createRoot(root).render(<AppShell />);
