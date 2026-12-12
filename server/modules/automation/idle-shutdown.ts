import { findEnvironmentContainer, listEnvironments } from '../environments/docker.js';
import { createIdleTracker } from './idle.js';

const checkIntervalMs = 60_000;

export function startIdleShutdown(idleTimeoutMs: number) {
    
    const tracker = createIdleTracker(idleTimeoutMs);
    
    async function stopLab(labId: string) {
        
        const container = await findEnvironmentContainer(labId);
        if (!container) return;
        
        try {
            await container.stop();
            console.log(`Stopped idle lab ${labId}.`);
        } catch (error) {
            if (error instanceof Error && 'statusCode' in error && error.statusCode === 304) return;
            console.error(`Could not stop idle lab ${labId}:`, error instanceof Error ? error.message : error);
        }
    }
    
    async function checkIdleLabs() {
        
        try {
            const labs = await listEnvironments();
            const runningLabIds = labs.filter((lab) => lab.status === 'running').map((lab) => lab.id);
            
            for (const labId of tracker.findIdleLabs(runningLabIds, Date.now())) {
                await stopLab(labId);
            }
        
        } catch (error) {
            console.error('Idle check failed:', error instanceof Error ? error.message : error);
        } finally {
            setTimeout(() => void checkIdleLabs(), checkIntervalMs).unref();
        }
    }
    
    void checkIdleLabs();
    return { recordActivity: tracker.recordActivity };
}