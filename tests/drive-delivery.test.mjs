import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { saveJson } from '../src/runtime.mjs';
import { uploadDailyToDrive } from '../src/drive-delivery.mjs';

test('uploads the exact edition once, retries preflight failures, and stops on uncertain upload', async t => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'insight-drive-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const date = '2026-12-15';
  await saveJson(path.join(root, 'data/runtime/state.json'), { published: { [date]: { count: 1 } } });
  const archive = path.join(root, 'public/issues/2026/12/15');
  await mkdir(archive, { recursive: true });
  await writeFile(path.join(archive, 'index.html'), '<link rel="stylesheet" href="styles.css"><p>2026-12-15</p><script src="app.js" defer></script>');
  await writeFile(path.join(archive, 'styles.css'), 'body{}');
  await writeFile(path.join(archive, 'app.js'), '');
  await assert.rejects(uploadDailyToDrive(root, '2026-12-14', { upload: async () => { throw Error('must not upload'); } }), /尚未出刊/);
  await assert.rejects(uploadDailyToDrive(root, date, { upload: async () => { throw Error('authorization needed'); } }), /authorization needed/);
  let count = 0;
  assert.equal(await uploadDailyToDrive(root, date, { upload: async filename => {
    count++;
    assert.match(path.basename(filename), /2026-12-15\.html$/);
    assert.match(await readFile(filename, 'utf8'), /2026-12-15/);
    return { fileToken: 'test' };
  } }), 'uploaded');
  assert.equal(await uploadDailyToDrive(root, date, { upload: async () => { count++; } }), 'already-uploaded');
  assert.equal(count, 1);
  await saveJson(path.join(root, 'data/delivery-ledger', date + '-drive.json'), { date, status: 'failed', attempts: 0 });
  await assert.rejects(uploadDailyToDrive(root, date, { upload: async () => { throw Object.assign(Error('connection lost'), { uploadStarted: true }); } }), /connection lost/);
  await assert.rejects(uploadDailyToDrive(root, date, { upload: async () => { count++; } }), /结果不确定/);
  assert.equal(count, 1);
});
