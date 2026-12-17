import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { acquireLock, readJson, saveJson } from './runtime.mjs';
import { prepareDailyAttachment } from './daily-attachment.mjs';
import { shiftDate } from './daily-plan.mjs';

const exec = promisify(execFile);
const helper = fileURLToPath(new URL('../scripts/feishu-drive-upload.py', import.meta.url));
export async function uploadDailyToDrive(root, date, { upload = async filename => {
  try {
    const { stdout } = await exec('python', [helper, filename], { timeout: 150000, windowsHide: true, encoding: 'utf8', env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
    try { return JSON.parse(stdout.trim().split(/\r?\n/).at(-1)); }
    catch (error) { error.uploadStarted = stdout.includes('UPLOAD_STARTED'); throw error; }
  } catch (error) {
    error.uploadStarted ||= error.stdout?.includes('UPLOAD_STARTED');
    throw error;
  }
} } = {}) {
  shiftDate(date, 0);
  const release = await acquireLock(path.join(root, 'data/runtime/drive-delivery.lock'));
  try {
    const state = await readJson(path.join(root, 'data/runtime/state.json'), { published: {} });
    if (!state.published?.[date]) throw new Error(`${date} 尚未出刊，无法上传`);
    const ledger = path.join(root, 'data/delivery-ledger', `${date}-drive.json`);
    const record = await readJson(ledger, { date, status: 'pending', attempts: 0 });
    if (record.status === 'uploaded') return 'already-uploaded';
    if (record.status === 'uploading' || record.status === 'uncertain') throw new Error(`${date} 上次上传结果不确定，请先检查飞书空间，避免重复上传`);
    const attachment = await prepareDailyAttachment(root, date);
    record.status = 'uploading'; record.attempts++; record.lastAttempt = new Date().toISOString();
    await saveJson(ledger, record);
    let uploadCompleted = false;
    try {
      const result = await upload(attachment.filename);
      uploadCompleted = true;
      if (!result.fileToken) throw Object.assign(new Error('上传结果缺少文件标识'), { uploadStarted: true });
      record.status = 'uploaded'; record.fileToken = result.fileToken; record.uploadedAt = new Date().toISOString();
      await saveJson(ledger, record);
      return 'uploaded';
    } catch (error) {
      record.status = (uploadCompleted || error.uploadStarted) ? 'uncertain' : 'failed';
      record.error = (error.stderr || error.message).trim();
      await saveJson(ledger, record);
      throw new Error(record.error);
    }
  } finally { await release(); }
}
