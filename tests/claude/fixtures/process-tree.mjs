// Udaje Claude z procesem potomnym: zapisuje numery obu procesów do pliku i działa, aż ktoś je zamknie.
// Argumenty: ścieżka pliku i opcjonalnie `ignore`, czyli ignorowanie SIGTERM. Po 30 s kończy się samo.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const [pidFile, mode] = process.argv.slice(2);
const ignoreSignal = mode === 'ignore' ? "process.on('SIGTERM', () => {});" : '';
if (ignoreSignal) process.on('SIGTERM', () => {});

const child = spawn(process.execPath, ['-e', `${ignoreSignal} setTimeout(() => {}, 30_000)`], {
  stdio: 'inherit',
});
writeFileSync(pidFile, JSON.stringify([process.pid, child.pid]));
setTimeout(() => {}, 30_000);
