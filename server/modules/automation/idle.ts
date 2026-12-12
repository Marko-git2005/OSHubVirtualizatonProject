export function createIdleTracker(idleTimeoutMs: number){

    const lastActivity = new Map<string, number>();

    return{
        recordActivity(labId: string, timestamp: number){
            const previous = lastActivity.get(labId) ?? 0;
            lastActivity.set(labId, Math.max(previous, timestamp));
        },

        findIdleLabs(runningLabIds: string[], now: number) {
            for (const labId of lastActivity.keys()) {
                if (!runningLabIds.includes(labId)) lastActivity.delete(labId);
            }

            const idleLabIds: string[] = [];
            
            for (const labId of runningLabIds){
                if (!lastActivity.has(labId)) lastActivity.set(labId, now);
                const lastUsed = lastActivity.get(labId) ?? now;
                if (now - lastUsed >= idleTimeoutMs) idleLabIds.push(labId);
            }
 
        return idleLabIds;

        },
    };
}