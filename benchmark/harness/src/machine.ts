import os from 'node:os';
import { run } from './proc.ts';
import type { Machine } from './schemas.ts';

export async function machineInfo(): Promise<Machine> {
  const docker = await run('docker', ['version', '--format', '{{.Server.Version}}']).catch(() => null);
  return {
    os: `${os.type()} ${os.release()}`,
    cpu: os.cpus()[0]?.model ?? 'unknown',
    cores: os.cpus().length,
    ramGb: Math.round(os.totalmem() / 1024 ** 3),
    docker: docker?.code === 0 ? docker.stdout.trim() : 'unavailable',
  };
}
