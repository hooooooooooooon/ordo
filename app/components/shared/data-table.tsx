import type { ReactNode } from 'react';

export type Column = { key: string; label: string; numeric?: boolean };
type Props = {
  columns: readonly Column[];
  children: ReactNode;
  empty?: boolean;
  emptyMessage?: string;
  label: string;
};

export function DataTable({
  columns,
  children,
  empty = false,
  emptyMessage = '표시할 항목이 없습니다.',
  label,
}: Props) {
  return (
    <div className="table-wrap">
      <table className="ui-table" aria-label={label}>
        <thead>
          <tr>
            {columns.map((column) => (
              <th scope="col" key={column.key} className={column.numeric ? 'numeric' : undefined}>
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {empty ? (
            <tr>
              <td colSpan={columns.length} className="ui-empty">
                {emptyMessage}
              </td>
            </tr>
          ) : (
            children
          )}
        </tbody>
      </table>
    </div>
  );
}
