// Shared HTTP transport for React Router and the compiled offline entry.
export async function api<T>(body?: unknown, projectId?: string): Promise<T> {
  const url = '/api' + (projectId ? '?project=' + encodeURIComponent(projectId) : '');
  const response = await fetch(
    url,
    body === undefined
      ? undefined
      : {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        },
  );
  const payload: unknown = await response.json();
  if (!response.ok) {
    const message =
      payload &&
      typeof payload === 'object' &&
      'error' in payload &&
      typeof payload.error === 'string'
        ? payload.error
        : '저장 실패';
    throw Error(message);
  }
  return payload as T;
}
