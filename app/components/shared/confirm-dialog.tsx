import { useState } from 'react';
import { Button } from '../ui/button.tsx';
import { Dialog } from '../ui/dialog.tsx';

type Props = { title: string; description: string; onClose(): void; onConfirm(): Promise<boolean> };
export function ConfirmDialog({ title, description, onClose, onConfirm }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <Dialog title={title} description={description} onClose={onClose} busy={busy}>
      {error && <p className="ui-validation" role="alert">{error}</p>}
      <div className="ui-dialog-actions">
        <Button autoFocus disabled={busy} onClick={onClose}>취소</Button>
        <Button variant="danger" disabled={busy} onClick={async () => {
          setBusy(true); setError('');
          try { if (await onConfirm()) onClose(); else setError('삭제하지 못했습니다. 상태 메시지를 확인하세요.'); }
          catch (e) { setError(String(e)); }
          finally { setBusy(false); }
        }}>삭제</Button>
      </div>
    </Dialog>
  );
}
