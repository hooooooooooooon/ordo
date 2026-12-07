import { test, expect } from '@playwright/test';
import { toDay, type Snapshot } from '../app/core/model.ts';

test('WBS workspace creates a node, assigns an activity and navigates grouped schedule', async ({
  page,
  request,
}) => {
  const created = await request.post('/api', {
    data: { op: 'create', name: 'WBS browser', demo: true },
  });
  expect(created.ok()).toBeTruthy();
  const snapshot: Snapshot = await created.json();
  const activity = snapshot.activities[1]!;
  await page.goto('/');
  await page.getByRole('combobox', { name: '프로젝트 선택' }).selectOption(snapshot.project.id);
  await page
    .getByRole('navigation', { name: '작업공간' })
    .getByRole('button', { name: 'WBS', exact: true })
    .click();
  await page.getByRole('button', { name: '+ WBS', exact: true }).click();
  await page.getByLabel('WBS Code', { exact: true }).fill('01');
  await page.getByLabel('명칭', { exact: true }).fill('Design package');
  await page.getByRole('button', { name: 'WBS 저장' }).click();
  await expect(
    page.getByRole('table', { name: 'WBS 계층' }).getByText('Design package'),
  ).toBeVisible();
  const table = page.getByRole('table', { name: 'Activity WBS 분류' });
  const row = table.getByRole('row').filter({ hasText: activity.name });
  await row.getByRole('textbox', { name: activity.name + ' Activity Code' }).fill('A100');
  await row
    .getByRole('combobox', { name: activity.name + ' WBS' })
    .selectOption({ label: '01 · Design package' });
  await row.getByRole('button', { name: '저장', exact: true }).click();
  await expect(row.getByRole('button', { name: '저장', exact: true })).toBeDisabled();
  const current = await request.get('/api?project=' + encodeURIComponent(snapshot.project.id));
  const persisted: Snapshot = await current.json();
  expect(persisted.activityControls.find((c) => c.activity_id === activity.id)).toMatchObject({
    activity_code: 'A100',
    wbs_id: persisted.wbs[0]!.id,
  });
  await page
    .getByRole('navigation', { name: '작업공간' })
    .getByRole('button', { name: 'Master Schedule', exact: true })
    .click();
  await page.getByRole('combobox', { name: '간트 그룹 기준' }).selectOption('wbs');
  await expect(
    page
      .locator('.gantt [data-frozen-layer="labels"]')
      .getByText('01 · Design package', { exact: false }),
  ).toHaveCount(1);
  await expect(page.locator('.gantt [data-id="' + activity.id + '"]')).toBeVisible();
});

test('create directly inside a WBS and retain assignment through schedule undo and redo', async ({
  page,
  request,
}) => {
  const response = await request.post('/api', {
    data: { op: 'create', name: 'WBS direct creation', demo: true },
  });
  expect(response.ok()).toBeTruthy();
  const created: Snapshot = await response.json();
  const pid = created.project.id;
  const saved = await request.post('/api', {
    data: {
      op: 'wbs_save',
      project: pid,
      revision: created.project.revision,
      patch: {
        id: 'direct-wbs',
        parent_id: null,
        code: '01',
        name: 'Direct package',
        sort_order: 0,
      },
    },
  });
  expect(saved.ok()).toBeTruthy();
  async function read(): Promise<Snapshot> {
    const r = await request.get('/api?project=' + encodeURIComponent(pid));
    expect(r.ok()).toBeTruthy();
    return r.json();
  }
  await page.goto('/');
  await page.getByRole('combobox', { name: '프로젝트 선택' }).selectOption(pid);
  const nav = page.getByRole('navigation', { name: '작업공간' });
  await nav.getByRole('button', { name: 'WBS', exact: true }).click();
  await page.getByRole('button', { name: 'Direct package Activity 추가' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByLabel('WBS', { exact: true })).toHaveValue('direct-wbs');
  await dialog.getByLabel('업무명').fill('Direct activity');
  await dialog.getByLabel('공종').selectOption('기계');
  await dialog.getByRole('button', { name: '저장', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  const after = await read();
  const activity = after.activities.find((a) => a.name === 'Direct activity')!;
  expect(activity.group_name).toBe('기계');
  expect(after.activityControls.find((c) => c.activity_id === activity.id)?.wbs_id).toBe(
    'direct-wbs',
  );
  await nav.getByRole('button', { name: 'Master Schedule', exact: true }).click();
  await page.getByRole('combobox', { name: '간트 그룹 기준' }).selectOption('wbs');
  const bar = page.locator('[data-id="' + activity.id + '"]');
  await expect(bar).toBeVisible();
  await page.getByRole('button', { name: '↶ 실행 취소' }).click();
  await expect(bar).toHaveCount(0);
  await page.getByRole('button', { name: '↷ 다시 실행' }).click();
  await expect(bar).toBeVisible();
  expect((await read()).activityControls.find((c) => c.activity_id === activity.id)?.wbs_id).toBe(
    'direct-wbs',
  );
});

test('drag creation in WBS and detail reassignment preserve dates and discipline', async ({
  page,
  request,
}) => {
  const response = await request.post('/api', {
    data: { op: 'create', name: 'WBS drag creation', demo: true },
  });
  expect(response.ok()).toBeTruthy();
  let snapshot: Snapshot = await response.json();
  const pid = snapshot.project.id;
  for (const [id, code] of [
    ['drag-a', '01'],
    ['drag-b', '02'],
  ]) {
    const r = await request.post('/api', {
      data: {
        op: 'wbs_save',
        project: pid,
        revision: snapshot.project.revision,
        patch: { id, parent_id: null, code, name: id, sort_order: Number(code) },
      },
    });
    expect(r.ok()).toBeTruthy();
    snapshot = await r.json();
  }
  async function read(): Promise<Snapshot> {
    const r = await request.get('/api?project=' + encodeURIComponent(pid));
    expect(r.ok()).toBeTruthy();
    return r.json();
  }
  await page.goto('/');
  await page.getByRole('combobox', { name: '프로젝트 선택' }).selectOption(pid);
  await page.getByRole('combobox', { name: '간트 그룹 기준' }).selectOption('wbs');
  const pane = page.locator('.gantt');
  const group = pane.locator('[data-group="wbs:drag-a"]');
  await expect(group).toBeVisible();
  const bounds = await pane.boundingBox();
  const row = await group.boundingBox();
  if (!bounds || !row) throw Error('WBS gesture target missing');
  const x = Math.max(bounds.x + 350, row.x + 20);
  const y = row.y + row.height / 2;
  async function drag() {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 84, y, { steps: 6 });
    await page.mouse.up();
  }
  await drag();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByLabel('WBS', { exact: true })).toHaveValue('drag-a');
  const start = toDay(await dialog.getByLabel('착수일', { exact: true }).inputValue());
  const finish = toDay(await dialog.getByLabel('종료 경계일 (당일 미포함)').inputValue());
  expect(finish - start).toBe(7);
  await dialog.getByRole('button', { name: '취소' }).click();
  expect((await read()).project.revision).toBe(snapshot.project.revision);
  await drag();
  await dialog.getByLabel('업무명').fill('Gesture created');
  await dialog.getByLabel('공종').selectOption('전기');
  await dialog.getByRole('button', { name: '저장', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  const created = await read();
  const activity = created.activities.find((a) => a.name === 'Gesture created')!;
  expect(activity).toMatchObject({ start_day: start, end_day: finish, group_name: '전기' });
  expect(created.activityControls.find((c) => c.activity_id === activity.id)?.wbs_id).toBe(
    'drag-a',
  );
  expect(created.project.revision).toBe(snapshot.project.revision + 1);
  const bar = pane.locator('[data-id="' + activity.id + '"] [data-mode="move"]');
  await expect(bar).toBeVisible();
  await bar.click();
  const detail = page.getByRole('complementary', { name: 'Activity 상세' });
  await expect(detail).toBeVisible();
  await detail.getByRole('combobox', { name: 'WBS', exact: true }).selectOption('drag-b');
  await detail.getByRole('button', { name: '분류 저장' }).click();
  await expect
    .poll(
      async () =>
        (await read()).activityControls.find((c) => c.activity_id === activity.id)?.wbs_id,
    )
    .toBe('drag-b');
  const reassigned = await read();
  expect(reassigned.activities.find((a) => a.id === activity.id)).toEqual(activity);
  expect(reassigned.project.revision).toBe(created.project.revision + 1);
  await page.reload();
  await expect(page.locator('[data-id="' + activity.id + '"]')).toBeVisible();
  expect((await read()).activityControls.find((c) => c.activity_id === activity.id)?.wbs_id).toBe(
    'drag-b',
  );
});

test('WBS sibling order, collapse and parent move persist without moving activities', async ({
  page,
  request,
}) => {
  const response = await request.post('/api', {
    data: { op: 'create', name: 'WBS hierarchy', demo: true },
  });
  expect(response.ok()).toBeTruthy();
  let snapshot: Snapshot = await response.json();
  const pid = snapshot.project.id;
  for (const [id, parent_id, sort_order] of [
    ['alpha', null, 0],
    ['beta', null, 1],
    ['child', 'alpha', 0],
  ] as const) {
    const saved = await request.post('/api', {
      data: {
        op: 'wbs_save',
        project: pid,
        revision: snapshot.project.revision,
        patch: { id, parent_id, code: id, name: id, sort_order },
      },
    });
    expect(saved.ok()).toBeTruthy();
    snapshot = await saved.json();
  }
  async function read(): Promise<Snapshot> {
    const result = await request.get('/api?project=' + encodeURIComponent(pid));
    expect(result.ok()).toBeTruthy();
    return result.json();
  }
  await page.goto('/');
  await page.getByRole('combobox', { name: '프로젝트 선택' }).selectOption(pid);
  await page
    .getByRole('navigation', { name: '작업공간' })
    .getByRole('button', { name: 'WBS', exact: true })
    .click();
  const table = page.getByRole('table', { name: 'WBS 계층' });
  const codes = () => table.locator('tbody tr td:first-child').allTextContents();
  await expect.poll(codes).toEqual(['alpha', 'child', 'beta']);
  await expect(table.getByRole('button', { name: 'alpha 위로' })).toBeDisabled();
  await expect(table.getByRole('button', { name: 'beta 아래로' })).toBeDisabled();
  await table.getByRole('button', { name: 'alpha 하위 WBS' }).click();
  await expect.poll(codes).toEqual(['alpha', 'beta']);
  expect((await read()).project.revision).toBe(snapshot.project.revision);
  await table.getByRole('button', { name: 'beta 위로' }).click();
  await expect.poll(codes).toEqual(['beta', 'alpha']);
  await expect(table.getByRole('button', { name: 'beta 위로' })).toBeDisabled();
  await table.getByRole('button', { name: 'alpha 하위 WBS' }).click();
  await expect.poll(codes).toEqual(['beta', 'alpha', 'child']);
  await table
    .getByRole('row')
    .filter({ has: page.getByRole('cell', { name: 'alpha', exact: true }) })
    .getByRole('button', { name: '편집' })
    .click();
  await expect(page.getByLabel('상위 WBS').locator('option[value="child"]')).toHaveCount(0);
  await expect(page.getByLabel('상위 WBS').locator('option[value="alpha"]')).toHaveCount(0);
  await page.getByLabel('상위 WBS').selectOption('beta');
  await page.getByRole('button', { name: 'WBS 저장' }).click();
  await expect
    .poll(async () => (await read()).wbs.find((n) => n.id === 'alpha')?.parent_id)
    .toBe('beta');
  const after = await read();
  expect(after.activities).toEqual(snapshot.activities);
  expect(after.activityControls).toEqual(snapshot.activityControls);
  expect(after.project.revision).toBe(snapshot.project.revision + 2);
  await page.reload();
  await page
    .getByRole('navigation', { name: '작업공간' })
    .getByRole('button', { name: 'WBS', exact: true })
    .click();
  await expect.poll(codes).toEqual(['beta', 'alpha', 'child']);
  expect((await read()).wbs).toEqual(after.wbs);
});

test('WBS activity order is persisted and shared with the grouped Master Schedule', async ({
  page,
  request,
}) => {
  const response = await request.post('/api', {
    data: { op: 'create', name: 'WBS Activity order' },
  });
  expect(response.ok()).toBeTruthy();
  let snapshot: Snapshot = await response.json();
  const pid = snapshot.project.id;
  const command = async (op: string, fields: object) => {
    const r = await request.post('/api', {
      data: { op, project: pid, revision: snapshot.project.revision, ...fields },
    });
    expect(r.ok()).toBeTruthy();
    snapshot = await r.json();
  };
  const group = pid + '-package';
  await command('wbs_save', {
    patch: { id: group, parent_id: null, code: '01', name: 'Package', sort_order: 0 },
  });
  const a = pid + '-a';
  const b = pid + '-b';
  const start = toDay('2026-12-04');
  await command('save', {
    table: 'activities',
    patches: [
      {
        id: a,
        name: 'Order A',
        group_name: '건축',
        start_day: start,
        end_day: start + 3,
        create_wbs_id: group,
        sort_order: 10,
      },
      {
        id: b,
        name: 'Order B',
        group_name: '기계',
        start_day: start,
        end_day: start + 3,
        create_wbs_id: group,
        sort_order: 20,
      },
    ],
  });
  await page.goto('/');
  await page.getByRole('combobox', { name: '프로젝트 선택' }).selectOption(pid);
  const nav = page.getByRole('navigation', { name: '작업공간' });
  await nav.getByRole('button', { name: 'WBS', exact: true }).click();
  const table = page.getByRole('table', { name: 'Activity WBS 분류' });
  const upA = table.getByRole('button', { name: 'Order A Activity 위로' });
  const upB = table.getByRole('button', { name: 'Order B Activity 위로' });
  await expect(upA).toBeDisabled();
  await upB.click();
  await expect(upB).toBeDisabled();
  const read = async (): Promise<Snapshot> => {
    const r = await request.get('/api?project=' + encodeURIComponent(pid));
    expect(r.ok()).toBeTruthy();
    return r.json();
  };
  const after = await read();
  expect(after.activities).toEqual(snapshot.activities);
  expect(after.project.revision).toBe(snapshot.project.revision + 1);
  const order = () => table.locator('tbody tr td:first-child').allTextContents();
  await expect.poll(order).toEqual(['Order B기계', 'Order A건축']);
  await nav.getByRole('button', { name: 'Master Schedule', exact: true }).click();
  await page.getByRole('combobox', { name: '간트 그룹 기준' }).selectOption('wbs');
  const bars = page.locator('.gantt [data-id]');
  await expect
    .poll(() => bars.evaluateAll((items) => items.map((el) => el.getAttribute('data-id'))))
    .toEqual([b, a]);
  const source = page.locator('.gantt [data-reorder="' + b + '"]');
  const target = page.locator('.gantt [data-reorder="' + a + '"]');
  await expect(source).toBeVisible();
  const from = await source.boundingBox();
  const to = await target.boundingBox();
  if (!from || !to) throw Error('WBS reorder handles missing');
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 6 });
  await page.mouse.up();
  await expect
    .poll(() => bars.evaluateAll((items) => items.map((el) => el.getAttribute('data-id'))))
    .toEqual([a, b]);
  const dragged = await read();
  expect(dragged.project.revision).toBe(after.project.revision + 1);
  expect(dragged.activities).toEqual(after.activities);
  await page.reload();
  await nav.getByRole('button', { name: 'WBS', exact: true }).click();
  await expect.poll(order).toEqual(['Order A건축', 'Order B기계']);
  expect(await read()).toEqual(dragged);
});

test('WBS reorder scrolls vertically, cancels hidden drops, and commits one visible target', async ({
  page,
  request,
}) => {
  const response = await request.post('/api', {
    data: { op: 'create', name: 'WBS vertical reorder' },
  });
  expect(response.ok()).toBeTruthy();
  let snapshot: Snapshot = await response.json();
  const pid = snapshot.project.id;
  const command = async (op: string, fields: object) => {
    const r = await request.post('/api', {
      data: { op, project: pid, revision: snapshot.project.revision, ...fields },
    });
    expect(r.ok()).toBeTruthy();
    snapshot = await r.json();
  };
  const read = async (): Promise<Snapshot> => {
    const r = await request.get('/api?project=' + encodeURIComponent(pid));
    expect(r.ok()).toBeTruthy();
    return r.json();
  };
  const group = pid + '-scroll';
  await command('wbs_save', {
    patch: { id: group, parent_id: null, code: '01', name: 'Scroll package', sort_order: 0 },
  });
  const start = toDay('2026-12-04');
  const ids = Array.from({ length: 80 }, (_, i) => pid + '-scroll-' + i);
  await command('save', {
    table: 'activities',
    patches: ids.map((id, i) => ({
      id,
      name: 'Scroll activity ' + i,
      group_name: '건축',
      start_day: start,
      end_day: start + 3,
      create_wbs_id: group,
      sort_order: i * 10,
    })),
  });
  await page.goto('/');
  await page.getByRole('combobox', { name: '프로젝트 선택' }).selectOption(pid);
  await page.getByRole('combobox', { name: '간트 그룹 기준' }).selectOption('wbs');
  const pane = page.locator('.gantt');
  const handles = pane.locator('[data-reorder]');
  const source = pane.locator('[data-reorder="' + ids[0] + '"]');
  await expect(handles).toHaveCount(ids.length);
  const begin = async () => {
    await pane.evaluate((el) => {
      el.scrollTop = 0;
    });
    const from = await source.boundingBox();
    const bounds = await pane.boundingBox();
    if (!from || !bounds) throw Error('Missing reorder geometry');
    const x = from.x + from.width / 2;
    const y = from.y + from.height / 2;
    const clientHeight = await pane.evaluate((el) => el.clientHeight);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, bounds.y + clientHeight - 8, { steps: 6 });
    await expect.poll(() => pane.evaluate((el) => el.scrollTop)).toBeGreaterThan(180);
    return { x, bounds, clientHeight };
  };
  await begin();
  await page.keyboard.press('Escape');
  await page.mouse.up();
  expect(await read()).toEqual(snapshot);

  const hidden = await begin();
  await page.mouse.move(hidden.x, hidden.bounds.y + 20);
  await page.mouse.up();
  expect(await read()).toEqual(snapshot);

  const drag = await begin();
  const y = drag.bounds.y + drag.clientHeight / 2;
  await page.mouse.move(drag.x, y);
  const target = await handles.evaluateAll((elements, clientY) => {
    const element = elements.find((el) => el.getBoundingClientRect().top >= clientY);
    if (!element) return null;
    const box = element.getBoundingClientRect();
    return { id: element.getAttribute('data-reorder'), y: box.top + box.height / 2 };
  }, y);
  if (!target?.id) throw Error('Missing visible drop target');
  await page.mouse.move(drag.x, target.y);
  const targetId = target.id;
  expect(targetId).toBeTruthy();
  expect(targetId).not.toBe(ids[0]);
  await page.mouse.up();
  await expect
    .poll(async () => (await read()).project.revision)
    .toBe(snapshot.project.revision + 1);
  const after = await read();
  const rank = (p: Snapshot, id: string) =>
    p.activityControls.find((c) => c.activity_id === id)?.wbs_sort_order;
  expect(rank(after, ids[0]!)).toBe(rank(snapshot, targetId!));
  expect(after.activities).toEqual(snapshot.activities);
});

test('captured WBS reorder cannot commit another group or a target outside the pane', async ({
  page,
  request,
}) => {
  const created = await request.post('/api', {
    data: { op: 'create', name: 'WBS invalid drops' },
  });
  expect(created.ok()).toBeTruthy();
  let p: Snapshot = await created.json();
  const pid = p.project.id;
  const command = async (op: string, fields: object) => {
    const response = await request.post('/api', {
      data: { op, project: pid, revision: p.project.revision, ...fields },
    });
    expect(response.ok()).toBeTruthy();
    p = await response.json();
  };
  const read = async (): Promise<Snapshot> => {
    const response = await request.get('/api?project=' + encodeURIComponent(pid));
    expect(response.ok()).toBeTruthy();
    return response.json();
  };
  const first = pid + '-first';
  const second = pid + '-second';
  for (const [id, order] of [
    [first, 0],
    [second, 1],
  ] as const) {
    await command('wbs_save', {
      patch: { id, parent_id: null, code: String(order + 1), name: id, sort_order: order },
    });
  }
  const a = pid + '-a';
  const b = pid + '-b';
  const c = pid + '-c';
  const start = toDay('2026-12-04');
  await command('save', {
    table: 'activities',
    patches: [a, b, c].map((id, i) => ({
      id,
      name: id,
      group_name: '건축',
      start_day: start,
      end_day: start + 3,
      sort_order: i * 10,
      create_wbs_id: i === 2 ? second : first,
    })),
  });
  await page.goto('/');
  await page.getByRole('combobox', { name: '프로젝트 선택' }).selectOption(pid);
  await page.getByRole('combobox', { name: '간트 그룹 기준' }).selectOption('wbs');
  const pane = page.locator('.gantt');
  const handle = (id: string) => pane.locator('[data-reorder="' + id + '"]');
  const preview = pane.locator('[data-gesture-preview]');
  await expect(handle(a)).toBeVisible();
  const begin = async () => {
    const box = await handle(a).boundingBox();
    if (!box) throw Error('Missing source handle');
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
  };
  const target = await handle(b).boundingBox();
  const foreign = await handle(c).boundingBox();
  const bounds = await pane.boundingBox();
  if (!target || !foreign || !bounds) throw Error('Missing WBS drop geometry');
  await begin();
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2);
  await expect(preview).toHaveCount(1);
  await page.mouse.move(foreign.x + foreign.width / 2, foreign.y + foreign.height / 2);
  await expect(preview).toHaveCount(0);
  await page.mouse.up();
  expect(await read()).toEqual(p);

  await begin();
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2);
  await expect(preview).toHaveCount(1);
  await page.mouse.move(bounds.x - 8, target.y + target.height / 2);
  await expect(preview).toHaveCount(0);
  await page.mouse.up();
  expect(await read()).toEqual(p);

  await begin();
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2);
  await page.mouse.up();
  await expect.poll(async () => (await read()).project.revision).toBe(p.project.revision + 1);
  const saved = await read();
  expect(saved.activityControls.find((item) => item.activity_id === a)?.wbs_sort_order).toBe(1);
  expect(saved.activityControls.find((item) => item.activity_id === c)).toEqual(
    p.activityControls.find((item) => item.activity_id === c),
  );
  expect(saved.activities).toEqual(p.activities);
});
