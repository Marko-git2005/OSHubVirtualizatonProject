export const ubuntuTemplate = {
  id: 'ubuntu',
  image: 'ubuntu:24.04',
  limits: { cpuCores: 0.5, memoryMiB: 256, pids: 64 },
} as const;
