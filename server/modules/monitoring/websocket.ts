import type Docker from 'dockerode';
import type { WebSocket } from 'ws';
import { findEnvironmentContainer } from '../environments/docker.js';

const sampleIntervalMs = 2000;

function summarize(stats: Docker.ContainerStats) {
  const current = stats.cpu_stats;
  const previous = stats.precpu_stats;
  const cpuDelta = current?.cpu_usage?.total_usage - previous?.cpu_usage?.total_usage;
  const systemDelta = current?.system_cpu_usage - previous?.system_cpu_usage;
  const cpuCount = current?.online_cpus || current?.cpu_usage?.percpu_usage?.length;
  const cpuCores = cpuCount && cpuDelta >= 0 && systemDelta > 0
    ? cpuDelta / systemDelta * cpuCount
    : null;
  const memory = stats.memory_stats;
  // Match Docker's Linux working-set calculation on cgroup v1 and v2.
  const inactive = memory?.stats?.total_inactive_file ?? memory?.stats?.inactive_file ?? 0;
  const memoryMiB = typeof memory?.usage === 'number'
    ? (inactive < memory.usage ? memory.usage - inactive : memory.usage) / 1024 ** 2
    : null;

  return { type: 'sample', timestamp: Date.now(), cpuCores, memoryMiB, pids: stats.pids_stats?.current ?? null };
}

export function streamMetrics(client: WebSocket, id: string) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  client.on('close', () => clearTimeout(timer));
  client.on('error', () => client.terminate());

  function finish(type: 'missing' | 'stopped' | 'error', closeCode: number) {
    if (client.readyState !== client.OPEN) return;
    client.send(JSON.stringify({ type }));
    client.close(closeCode);
  }

  async function sample() {
    try {
      const container = await findEnvironmentContainer(id);
      if (client.readyState !== client.OPEN) return;
      if (!container) return finish('missing', 4404);
      if (!(await container.inspect()).State.Running) return finish('stopped', 4409);
      if (client.readyState !== client.OPEN) return;

      const stats = await container.stats({ stream: false });
      if (client.readyState !== client.OPEN) return;
      if ((await container.inspect()).State.Running === false) return finish('stopped', 4409);
      if (client.readyState !== client.OPEN) return;
      if (client.bufferedAmount === 0) client.send(JSON.stringify(summarize(stats)));
      timer = setTimeout(() => void sample(), sampleIntervalMs);
    } catch (error) {
      if (error instanceof Error && 'statusCode' in error && error.statusCode === 404) {
        return finish('missing', 4404);
      }
      finish('error', 1011);
    }
  }

  void sample();
}
