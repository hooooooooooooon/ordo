type Props = { message: string; error: boolean; busy: boolean };

export function StatusBar({ message, error, busy }: Props) {
  return (
    <footer className={'status' + (error ? ' error' : '')} role={error ? 'alert' : 'status'}>
      {busy ? '처리 중…' : message}
    </footer>
  );
}
