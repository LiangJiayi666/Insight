import { fileURLToPath } from 'node:url';
import { chinaDate } from '../src/runtime.mjs';
import { shiftDate } from '../src/daily-plan.mjs';
import { uploadDailyToDrive } from '../src/drive-delivery.mjs';
const root = fileURLToPath(new URL('../', import.meta.url));
try {
  console.log(await uploadDailyToDrive(root, process.argv[2] || shiftDate(chinaDate(), -1)));
} catch (error) { console.error(error.message); process.exitCode = 1; }
