import { Links, Meta, Outlet, Scripts, ScrollRestoration } from 'react-router';
import styles from './client/style.css?url';
export const links = () => [{ rel: 'stylesheet', href: styles }];
export function Layout({ children }: {
    children: React.ReactNode;
}) { return <html lang="ko"><head><meta charSet="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/><title>ORDO</title><link rel="icon" type="image/svg+xml" href="/favicon.svg"/><Meta /><Links /></head><body>{children}<ScrollRestoration /><Scripts /></body></html>; }
export default function App() { return <Outlet />; }
