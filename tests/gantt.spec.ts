import { test, expect } from '@playwright/test';
import type { Snapshot } from '../app/core/model.ts';

test('move, resize, undo, redo, reopen against actual SQLite', async ({ page, request }) => {
    const created = await request.post('/api', { data: { op: 'create', name: 'Browser test', demo: true } });
    expect(created.ok()).toBeTruthy();
    const p: Snapshot = await created.json();
    const a = p.activities[1]!;
    let revision = p.project.revision;
    async function read(): Promise<Snapshot> {
        const response = await request.get('/api?project=' + encodeURIComponent(p.project.id));
        expect(response.ok()).toBeTruthy();
        return response.json();
    }
    await page.goto('/');
    await page.locator('.top select').selectOption(p.project.id);
    const group = page.locator(`[data-id="${a.id}"]`);
    const revisionLabel = page.locator('.top .muted').filter({ hasText: /^SQLite · r\d+$/ });
    await expect(revisionLabel).toHaveText('SQLite · r' + revision);
    await expect(group).toBeVisible();

    async function drag(mode: 'move' | 'start' | 'end', dx: number) {
        const handle = group.locator(`[data-mode="${mode}"]`);
        await expect(handle).toBeVisible();
        await handle.scrollIntoViewIfNeeded();
        const b = await handle.boundingBox();
        if (!b) throw Error('bar missing: ' + mode);
        const x = b.x + b.width / 2, y = b.y + b.height / 2;
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + dx, y, { steps: 6 });
        await page.mouse.up();
    }

    async function expectSaved(start: number, end: number) {
        revision++;
        // API may expose the committed revision before the browser receives the
        // response and replaces its SVG. Wait for both independent witnesses.
        await expect.poll(async () => {
            const s = await read();
            const current = s.activities.find(x => x.id === a.id)!;
            return { revision: s.project.revision, start: current.start_day, end: current.end_day };
        }).toEqual({ revision, start, end });
        await expect(revisionLabel).toHaveText('SQLite · r' + revision);
        await expect(group.locator('[data-mode="move"]')).toBeVisible();
    }

    // Cancel from a real pointer gesture without requiring SVG keyboard focus.
    const move = group.locator('[data-mode="move"]');
    await move.scrollIntoViewIfNeeded();
    const before = await move.boundingBox();
    if (!before) throw Error('missing initial move target');
    await page.mouse.move(before.x + before.width / 2, before.y + before.height / 2);
    await page.mouse.down();
    await page.mouse.move(before.x + before.width / 2 + 84, before.y + before.height / 2);
    await page.keyboard.press('Escape');
    await page.mouse.up();
    const cancelled = await read();
    expect(cancelled.project.revision).toBe(revision);
    expect(cancelled.activities.find(x=>x.id===a.id)).toMatchObject({start_day:a.start_day,end_day:a.end_day});
    await drag('move', 84);
    await expectSaved(a.start_day + 7, a.end_day + 7);
    await drag('start', 36);
    await expectSaved(a.start_day + 10, a.end_day + 7);
    await drag('end', -36);
    await expectSaved(a.start_day + 10, a.end_day + 4);
    const undo = page.getByRole('button', { name: '↶ 실행 취소' });
    const redo = page.getByRole('button', { name: '↷ 다시 실행' });
    await expect(undo).toBeEnabled();
    await undo.click();
    await expectSaved(a.start_day + 10, a.end_day + 7);
    await expect(redo).toBeEnabled();
    await redo.click();
    await expectSaved(a.start_day + 10, a.end_day + 4);
    await page.reload();
    await expect(revisionLabel).toHaveText('SQLite · r' + revision);
    await expect(group).toBeVisible();
    const reopened = await read();
    expect(reopened.activities.find(x => x.id === a.id)).toMatchObject({
        start_day: a.start_day + 10, end_day: a.end_day + 4,
    });
});
