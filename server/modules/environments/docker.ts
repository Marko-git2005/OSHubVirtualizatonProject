import { randomUUID } from 'node:crypto';
import Docker from 'dockerode';
import { ubuntuTemplate } from '../../templates/ubuntu.js';

const docker = new Docker({ socketPath: '/var/run/docker.sock' });
const templateLabel = 'oshub.template';
const idLabel = 'oshub.environment-id';
const limits = ubuntuTemplate.limits;
const idPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;

function view(id: string, status: string) {
  return { id, template: ubuntuTemplate.id, status, limits };
}

async function findLabs(id?: string) {
  const label = [`${templateLabel}=${ubuntuTemplate.id}`];
  if (id) label.push(`${idLabel}=${id}`);

  return docker.listContainers({ all: true, filters: { label } });
}

export async function findEnvironmentContainer(id: string) {
  if (!idPattern.test(id)) return undefined;

  const [lab] = await findLabs(id);
  return lab ? docker.getContainer(lab.Id) : undefined;
}

export async function listEnvironments() {
  const labs = await findLabs();

  return labs.flatMap((lab) => {
    const id = lab.Labels[idLabel];
    return id && idPattern.test(id) ? [view(id, lab.State)] : [];
  });
}

export async function createEnvironment() {
  const id = randomUUID();
  const memory = limits.memoryMiB * 1024 ** 2;

  await docker.createContainer({
    name: `oshub-${id}`,
    Image: ubuntuTemplate.image,
    Cmd: ['sleep', 'infinity'],
    User: '1000:1000',
    Labels: { [templateLabel]: ubuntuTemplate.id, [idLabel]: id },
    HostConfig: {
      Privileged: false,
      NetworkMode: 'none',
      CapDrop: ['ALL'],
      SecurityOpt: ['no-new-privileges:true'],
      NanoCpus: limits.cpuCores * 1_000_000_000,
      Memory: memory,
      MemorySwap: memory,
      PidsLimit: limits.pids,
    },
  });

  return view(id, 'created');
}
