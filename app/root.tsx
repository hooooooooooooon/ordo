import { Links, Meta, Outlet, Scripts, ScrollRestoration } from 'react-router';
import styles from './styles/app.css?url';
import { THEME_BOOTSTRAP } from './client/theme.ts';
export const links = () => [{ rel: 'stylesheet', href: styles }];
export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>ORDO</title>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP }} />
        <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}
export default function App() {
  return <Outlet />;
}
