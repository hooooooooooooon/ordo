import { useEffect, useRef } from 'react';
import { mountWorkspace } from '../client/workspace.ts';

export default function Home() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (root.current) {
      return mountWorkspace(root.current);
    }
  }, []);

  return <div ref={root} className="app-root" />;
}
