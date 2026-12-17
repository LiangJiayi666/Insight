import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { updateLedger, maintain } from '../src/operations.mjs';
import { uploadDailyToDrive } from '../src/drive-delivery.mjs';
import { syncGit } from '../src/git-sync.mjs';
import { acquireLock, chinaDate, readJson, saveJson } from '../src/runtime.mjs';
import { shiftDate } from '../src/daily-plan.mjs';
import { inspectHealth } from '../src/health.mjs';
const root = fileURLToPath(new URL('../', import.meta.url));
let release;
try {
  release = await acquireLock(path.join(root, 'data/runtime/operations.lock'));
  let notificationError;
  const now = new Date();
  const settings = await readJson(path.join(root, 'config/settings.json'));
  const chinaTime = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now);
  if (process.argv.includes('--notify') && chinaTime >= settings.deliveryLocalTime) {
    try { await updateLedger(root, shiftDate(chinaDate(now), -1)); console.log('daily-drive:', await uploadDailyToDrive(root, shiftDate(chinaDate(now), -1))); }
    catch (e) { notificationError = e; }
  } else await updateLedger(root, chinaDate());
  console.log(JSON.stringify(await maintain(root)));
  try { console.log('github:', (await syncGit(root)).status); }
  catch (e) { console.error(e.message); }
  const health = await inspectHealth(root);
  await saveJson(path.join(root, 'data/runtime/health.json'), health);
  if (health.status !== 'healthy') {
    console.error('项目健康检查未通过：' + health.findings.map(f => f.message).join('；'));
    process.exitCode = 1;
  }
  if (notificationError) throw notificationError;
} catch (e) { console.error(e.message); process.exitCode = 1; }
finally { await release?.(); }
