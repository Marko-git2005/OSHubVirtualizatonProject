import { ubuntuTemplate } from './ubuntu.js';

export const labTemplates = [
  { ...ubuntuTemplate, name: 'Ubuntu 24.04' },
  { id: 'python', name: 'Python 3.13', image: 'python:3.13-slim-bookworm', limits: ubuntuTemplate.limits },
  { id: 'nodejs', name: 'Node.js 24', image: 'node:24-bookworm-slim', limits: ubuntuTemplate.limits },
  { id: 'java', name: 'Java 21', image: 'eclipse-temurin:21-jdk', limits: ubuntuTemplate.limits },
  { id: 'debian', name: 'Debian 12', image: 'debian:bookworm-slim', limits: ubuntuTemplate.limits },
  { id: 'arch', name: 'Arch', image: 'archlinux:base', limits: ubuntuTemplate.limits },
] as const;

export type LabTemplate = (typeof labTemplates)[number];

export function findTemplate(id: unknown) {
  return labTemplates.find((template) => template.id === id);
}
