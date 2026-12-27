import { spawnSync } from 'node:child_process';

export function windowsHttpsProxy() {
  const settings = spawnSync('reg.exe', [
    'query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings',
  ], { encoding: 'utf8', windowsHide: true, timeout: 3000 }).stdout;
  if (!settings?.match(/ProxyEnable\s+REG_DWORD\s+0x1\b/i)) return '';
  const server = settings.match(/ProxyServer\s+REG_SZ\s+([^\r\n]+)/i)?.[1].trim();
  const address = server?.includes('=') ? server.match(/(?:^|;)\s*https=([^;]+)/i)?.[1].trim() : server;
  if (!address || !/^(?:https?:\/\/)?[\w.-]+:\d+$/i.test(address)) return '';
  return address.includes('://') ? address : 'http://' + address;
}
