import { useState } from 'react';
import { Button } from '../ui/button.tsx';
import { Input } from '../ui/input.tsx';
import { Dialog } from '../ui/dialog.tsx';

type Props = {
  title: string;
  label: string;
  initialValue?: string;
  onClose(): void;
  onSubmit(value: string): Promise<boolean>;
};
export function NameDialog({ title, label, initialValue = '', onClose, onSubmit }: Props) {
  const [value, setValue] = useState(initialValue);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <Dialog title={title} onClose={onClose} busy={busy}>
      <form
        className="ui-dialog-form"
        onSubmit={async (event) => {
          event.preventDefault();
          if (busy || !value.trim()) return;
          setBusy(true);
          setError('');
          try {
            if (await onSubmit(value.trim())) onClose();
            else setError('저장하지 못했습니다. 상태 메시지를 확인하세요.');
          } catch (e) {
            setError(String(e));
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          {label}
          <Input
            autoFocus
            required
            maxLength={300}
            value={value}
            disabled={busy}
            onChange={(event) => setValue(event.target.value)}
          />
        </label>
        {error && (
          <div className="ui-validation" role="alert">
            {error}
          </div>
        )}
        <div className="ui-dialog-actions">
          <Button disabled={busy} onClick={onClose}>
            취소
          </Button>
          <Button variant="primary" type="submit" disabled={busy || !value.trim()}>
            확인
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
