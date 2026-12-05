import { test, expect } from '@playwright/test';
import type { Snapshot } from '../app/core/model.ts';
import { snapDelta } from '../app/core/timeline.ts';

test('move, resize, undo, redo, reopen against actual SQLite', async ({ page, request }) => {
  const created = await request.post('/api', {
    data: { op: 'create', name: 'Browser test', demo: true },
  });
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
    const x = b.x + b.width / 2,
      y = b.y + b.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y, { steps: 6 });
    await page.mouse.up();
  }

  async function expectSaved(start: number, end: number) {
    revision++;
    // API may expose the committed revision before the browser receives the
    // response and replaces its SVG. Wait for both independent witnesses.
    await expect
      .poll(async () => {
        const s = await read();
        const current = s.activities.find((x) => x.id === a.id)!;
        return { revision: s.project.revision, start: current.start_day, end: current.end_day };
      })
      .toEqual({ revision, start, end });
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
  expect(cancelled.activities.find((x) => x.id === a.id)).toMatchObject({
    start_day: a.start_day,
    end_day: a.end_day,
  });
  // Release an actual browser capture while the pointer is still depressed.
  const svg = page.locator('.gantt svg');
  await svg.evaluate((el) => {
    el.addEventListener(
      'gotpointercapture',
      (event) => el.setAttribute('data-test-capture', String((event as PointerEvent).pointerId)),
      { once: true },
    );
  });
  await page.mouse.move(before.x + before.width / 2, before.y + before.height / 2);
  await page.mouse.down();
  await page.mouse.move(before.x + before.width / 2 + 36, before.y + before.height / 2);
  await expect(svg).toHaveAttribute('data-test-capture', /\d+/);
  await expect(group.first()).toHaveAttribute('opacity', '.2');
  const preview = svg.locator('[data-gesture-preview]');
  await expect(preview).toHaveCount(1);
  await expect(preview).toHaveAttribute('aria-hidden', 'true');
  await expect(preview.locator('[tabindex]')).toHaveCount(0);
  await preview.evaluate((el) => el.setAttribute('data-test-retained', 'true'));
  await page.mouse.move(before.x + before.width / 2 + 37, before.y + before.height / 2);
  await expect(preview).toHaveAttribute('data-test-retained', 'true');
  await svg.evaluate((el) => {
    const id = Number(el.getAttribute('data-test-capture'));
    if (!el.hasPointerCapture(id)) throw Error('Expected active capture');
    el.releasePointerCapture(id);
  });
  await page.mouse.move(before.x + before.width / 2 + 48, before.y + before.height / 2);
  await expect(group).toHaveCount(1);
  await expect(group).not.toHaveAttribute('opacity', '.2');
  await page.mouse.up();
  expect(await read()).toEqual(p);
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
  expect(reopened.activities.find((x) => x.id === a.id)).toMatchObject({
    start_day: a.start_day + 10,
    end_day: a.end_day + 4,
  });
});

test('edge autoscroll keeps one captured preview and supports escape and commit', async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 1200, height: 800 });
  const created = await request.post('/api', {
    data: { op: 'create', name: 'Auto scroll', demo: true },
  });
  expect(created.ok()).toBeTruthy();
  const initial: Snapshot = await created.json();
  const a = initial.activities[1]!;
  const read = async (): Promise<Snapshot> => {
    const result = await request.get('/api?project=' + encodeURIComponent(initial.project.id));
    expect(result.ok()).toBeTruthy();
    return result.json();
  };
  await page.goto('/');
  await page.getByRole('combobox', { name: '프로젝트 선택' }).selectOption(initial.project.id);
  await expect(page.locator('.top .muted').filter({ hasText: /^SQLite · r\d+$/ })).toHaveText(
    'SQLite · r' + initial.project.revision,
  );
  const pane = page.locator('.gantt');
  const move = pane.locator(`[data-id="${a.id}"] [data-mode="move"]`);
  async function begin() {
    await expect(move).toBeVisible();
    await expect(async () => {
      await move.scrollIntoViewIfNeeded({ timeout: 1000 });
    }).toPass({ timeout: 5000 });
    const bar = await move.boundingBox();
    const bounds = await pane.boundingBox();
    if (!bar || !bounds) throw Error('Missing gesture geometry');
    const scroll = await pane.evaluate((el) => ({
      x: el.scrollLeft,
      width: el.clientWidth,
    }));
    const x = bar.x + bar.width / 2;
    const y = bar.y + bar.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(bounds.x + scroll.width - 5, y, { steps: 5 });
    await expect.poll(() => pane.evaluate((el) => el.scrollLeft)).toBeGreaterThan(scroll.x + 80);
    return { x, y, scroll, bounds };
  }
  await begin();
  await page.keyboard.press('Escape');
  await page.mouse.up();
  expect(await read()).toEqual(initial);
  await pane.evaluate((el) => {
    el.scrollLeft = 0;
  });
  const drag = await begin();
  const finishX = drag.bounds.x + drag.scroll.width - 100;
  await page.mouse.move(finishX, drag.y);
  const endScroll = await pane.evaluate((el) => el.scrollLeft);
  const delta = snapDelta((finishX - drag.x + endScroll - drag.scroll.x) / 12, 'half-week');
  await page.mouse.up();
  await expect.poll(async () => (await read()).project.revision).toBe(initial.project.revision + 1);
  const saved = await read();
  expect(saved.activities.find((row) => row.id === a.id)).toMatchObject({
    start_day: a.start_day + delta,
    end_day: a.end_day + delta,
  });
});

test('short bars and milestones retain distinct hit areas at month scale', async ({
  page,
  request,
}) => {
  const r = await request.post('/api', { data: { op: 'create', name: 'Compact hit areas' } });
  expect(r.ok()).toBeTruthy();
  let p: Snapshot = await r.json();
  const start = Math.floor(Date.now() / 86400000);
  const saved = await request.post('/api', {
    data: {
      op: 'save',
      project: p.project.id,
      revision: p.project.revision,
      table: 'activities',
      patches: [
        { id: 'short', name: 'Short', group_name: '건축', start_day: start, end_day: start + 1 },
        {
          id: 'milestone',
          name: 'Milestone',
          group_name: '건축',
          start_day: start + 3,
          end_day: start + 3,
          milestone: 1,
        },
      ],
    },
  });
  expect(saved.ok()).toBeTruthy();
  p = await saved.json();
  await page.goto('/');
  await page.getByRole('combobox', { name: '프로젝트 선택' }).selectOption(p.project.id);
  await page.getByRole('combobox', { name: '달력 단위' }).selectOption('month');
  await page.getByRole('combobox', { name: '스냅 단위' }).selectOption('day');
  const short = page.locator('[data-id="short"]');
  const left = short.locator('[data-mode="start"]');
  const center = short.locator('[data-mode="move"]');
  const right = short.locator('[data-mode="end"]');
  const milestone = page.locator('[data-id="milestone"] [data-mode="move"]');
  await expect(left).toHaveAttribute('width', '12');
  await expect(center).toHaveAttribute('width', '12');
  await expect(right).toHaveAttribute('width', '12');
  await expect(milestone).toHaveAttribute('width', '24');
  const area = await right.boundingBox();
  if (!area) throw Error('Missing resize hit area');
  const x = area.x + area.width / 2;
  const y = area.y + area.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 8, y, { steps: 4 });
  await page.mouse.up();
  await expect
    .poll(async () => {
      const response = await request.get('/api?project=' + encodeURIComponent(p.project.id));
      const current: Snapshot = await response.json();
      return current.activities.find((a) => a.id === 'short')?.end_day;
    })
    .toBe(start + 3);
  await expect(page.locator('.gantt')).toHaveAttribute('aria-busy', 'false');
  await milestone.focus();
  await milestone.press('ArrowRight');
  await expect
    .poll(async () => {
      const response = await request.get('/api?project=' + encodeURIComponent(p.project.id));
      const current: Snapshot = await response.json();
      const a = current.activities.find((item) => item.id === 'milestone');
      return [a?.start_day, a?.end_day];
    })
    .toEqual([start + 4, start + 4]);
  await expect(milestone).toBeFocused();
  await expect(page.locator('.gantt')).toHaveAttribute('aria-busy', 'false');
  const read = async (): Promise<Snapshot> => {
    const response = await request.get('/api?project=' + encodeURIComponent(p.project.id));
    expect(response.ok()).toBeTruthy();
    return response.json();
  };
  const beforeTouch = await read();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
  async function touchDrag(target: typeof milestone, cancel: boolean) {
    const box = await target.boundingBox();
    if (!box) throw Error('Missing touch target');
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    const mode = await target.getAttribute('data-mode');
    await expect
      .poll(() =>
        page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.getAttribute('data-mode'), {
          x,
          y,
        }),
      )
      .toBe(mode);
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x, y, id: 1 }],
    });
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: x + 12, y, id: 1 }],
    });
    await expect(page.locator('.gantt [data-id][opacity=".2"]')).toHaveCount(1);
    await cdp.send('Input.dispatchTouchEvent', {
      type: cancel ? 'touchCancel' : 'touchEnd',
      touchPoints: [],
    });
  }
  await touchDrag(center, true);
  await expect(page.locator('.gantt [data-id][opacity=".2"]')).toHaveCount(0);
  expect(await read()).toEqual(beforeTouch);
  await touchDrag(milestone, false);
  await expect
    .poll(async () => (await read()).project.revision)
    .toBe(beforeTouch.project.revision + 1);
  const afterTouch = await read();
  expect(afterTouch.activities.find((a) => a.id === 'milestone')).toMatchObject({
    start_day: start + 7,
    end_day: start + 7,
  });
  await expect(page.locator('.gantt')).toHaveAttribute('aria-busy', 'false');
  await touchDrag(center, false);
  await expect
    .poll(async () => (await read()).project.revision)
    .toBe(beforeTouch.project.revision + 2);
  expect((await read()).activities.find((a) => a.id === 'short')).toMatchObject({
    start_day: start + 3,
    end_day: start + 6,
  });
  await expect(page.locator('.gantt')).toHaveAttribute('aria-busy', 'false');
  await touchDrag(right, false);
  await expect
    .poll(async () => (await read()).project.revision)
    .toBe(beforeTouch.project.revision + 3);
  expect((await read()).activities.find((a) => a.id === 'short')).toMatchObject({
    start_day: start + 3,
    end_day: start + 9,
  });
  await expect(page.locator('.gantt')).toHaveAttribute('aria-busy', 'false');
  await touchDrag(left, false);
  await expect
    .poll(async () => (await read()).project.revision)
    .toBe(beforeTouch.project.revision + 4);
  expect((await read()).activities.find((a) => a.id === 'short')).toMatchObject({
    start_day: start + 6,
    end_day: start + 9,
  });
  await expect(page.locator('.gantt')).toHaveAttribute('aria-busy', 'false');
  await expect(page.locator('[data-gesture-preview]')).toHaveCount(0);
  await cdp.detach();
});
