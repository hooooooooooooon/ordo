import { useState } from 'react';
import { Button } from '../ui/button.tsx';
import { Dialog } from '../ui/dialog.tsx';

type Props = {
  title: string;
  description: string;
  onClose(): void;
  onConfirm(): Promise<boolean>;
  confirmLabel?: string;
  destructive?: boolean;
};
export function ConfirmDialog({
  title,
  description,
  onClose,
  onConfirm,
  confirmLabel = '삭제',
  destructive = true,
}: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <Dialog title={title} description={description} onClose={onClose} busy={busy}>
      {error && (
        <p className="ui-validation" role="alert">
          {error}
        </p>
      )}
      <div className="ui-dialog-actions">
        <Button autoFocus disabled={busy} onClick={onClose}>
          취소
        </Button>
        <Button
          variant={destructive ? 'danger' : 'primary'}
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setError('');
            try {
              if (await onConfirm()) onClose();
              else setError('작업을 완료하지 못했습니다. 상태 메시지를 확인하세요.');
            } catch (e) {
              setError(String(e));
            } finally {
              setBusy(false);
            }
          }}
        >
          {confirmLabel}
        </Button>
      </div>
    </Dialog>
  );
}
