import Docker from 'dockerode';
import { findTemplate, type LabTemplate } from '../../templates/catalog.js';

let docker: Docker | undefined;
const templateLabel = 'oshub.template';
const idLabel = 'oshub.environment-id';
const idPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;

function getDocker() {
  const defaultSocketPath = process.platform === 'win32' ? '//./pipe/dockerDesktopLinuxEngine' : '/var/run/docker.sock';
  docker ??= new Docker({ socketPath: process.env.OSHUB_DOCKER_SOCKET_PATH || defaultSocketPath });
  return docker;
}

function view(id: string, status: string, template: LabTemplate) {
  return { id, template: template.id, status, limits: template.limits };
}

function volumeName(id: string) {
  return `oshub-${id}-files`;
}

async function findLabs(id?: string) {
  const label = [templateLabel];
  if (id) label.push(`${idLabel}=${id}`);

  const labs = await getDocker().listContainers({ all: true, filters: { label } });
  return labs.flatMap((lab) => {
    const labId = lab.Labels[idLabel];
    const template = findTemplate(lab.Labels[templateLabel]);
    if (!labId || !idPattern.test(labId) || !template || (id && labId !== id)) return [];
    return [{ dockerId: lab.Id, id: labId, state: lab.State, template }];
  });
}

export async function findEnvironmentContainer(id: string) {
  if (!idPattern.test(id)) return undefined;

  const [lab] = await findLabs(id);
  return lab ? getDocker().getContainer(lab.dockerId) : undefined;
}

export async function listEnvironments(allowedIds?: ReadonlySet<string>) {
  const labs = await findLabs();

  return labs.filter((lab) => !allowedIds || allowedIds.has(lab.id))
    .map((lab) => view(lab.id, lab.state, lab.template));
}

export async function createEnvironment(id: string, template: LabTemplate) {
  if (!idPattern.test(id)) throw new Error('Invalid environment ID.');
  const { limits } = template;
  const memory = limits.memoryMiB * 1024 ** 2;
  const files = volumeName(id);
  await getDocker().createVolume({ Name: files, Labels: { [idLabel]: id } });

  try {
    await getDocker().createContainer({
      name: `oshub-${id}`,
      Image: template.image,
      Cmd: ['sleep', 'infinity'],
      User: '1000:1000',
      WorkingDir: '/tmp',
      Env: ['HOME=/tmp'],
      Labels: { [templateLabel]: template.id, [idLabel]: id },
      HostConfig: {
        Privileged: false,
        NetworkMode: 'none',
        CapDrop: ['ALL'],
        SecurityOpt: ['no-new-privileges:true'],
        NanoCpus: limits.cpuCores * 1_000_000_000,
        Memory: memory,
        MemorySwap: memory,
        PidsLimit: limits.pids,
        Mounts: [{ Type: 'volume', Source: files, Target: '/tmp' }],
      },
    });
  } catch (error) {
    await getDocker().getVolume(files).remove().catch(() => {});
    throw error;
  }

  return view(id, 'created', template);
}

export async function deleteEnvironmentFiles(id: string) {
  try {
    await getDocker().getVolume(volumeName(id)).remove();
  } catch (error) {
    if (!(error instanceof Error && 'statusCode' in error && error.statusCode === 404)) throw error;
  }
}
