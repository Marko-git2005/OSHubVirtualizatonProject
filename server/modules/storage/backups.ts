import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, readdir, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import type Docker from 'dockerode';


const backupFolder = 'backups';
const backupNamePattern = /^([0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})-(\d+)\.tar$/;

function describe(name: string, sizeBytes: number) {
    const time = backupNamePattern.exec(name)?.[2];
    return { name, createdAt: Number(time), sizeBytes };
}

export async function createBackup(labId: string, container: Docker.Container) {
    await mkdir(backupFolder, { recursive: true });
    const name = `${labId}-${Date.now()}.tar`;
    const path = join(backupFolder, name);
    
    try {
        const archive = await container.getArchive({ path: '/tmp' });
        await pipeline(archive, createWriteStream(path));
    } catch (error) {
        await rm(path, { force: true });
        throw error;
    }
    
    const { size } = await stat(path);
    return describe(name, size);
}

export async function listBackups(labId: string) {
    const names = await readdir(backupFolder).catch(() => [] as string[]);
    const backups = [];
    
    for (const name of names) {
        if (backupNamePattern.exec(name)?.[1] !== labId) continue;
        const { size } = await stat(join(backupFolder, name));
        backups.push(describe(name, size));
    }
    
    return backups.sort((a, b) => b.createdAt - a.createdAt);
}

export async function backupExists(labId: string, name: string) {
    if (backupNamePattern.exec(name)?.[1] !== labId) return false;
    return stat(join(backupFolder, name)).then(() => true, () => false);
}

export async function restoreBackup(container: Docker.Container, name: string) {
    await container.putArchive(createReadStream(join(backupFolder, name)), { path: '/' });
}