export type TerminalActivityReason = 'session_opened' | 'terminal_input';

export type TerminalActivityEvent = {
  labId: string;
  timestamp: number;
  reason: TerminalActivityReason;
};

export type TerminalActivityHandler = (event: TerminalActivityEvent) => void | Promise<void>;

export type TerminalActivityReporterOptions = {
  onTerminalActivity?: TerminalActivityHandler;
  now?: () => number;
  inputThrottleMs?: number;
};

export type TerminalActivityReporter = {
  sessionOpened: (labId: string) => void;
  terminalInput: (labId: string, data: string) => void;
};

const defaultInputThrottleMs = 12_000;

export function createTerminalActivityReporter({
  onTerminalActivity = () => {},
  now = Date.now,
  inputThrottleMs = defaultInputThrottleMs,
}: TerminalActivityReporterOptions = {}): TerminalActivityReporter {
  const lastInputAt = new Map<string, number>();

  const emit = (event: TerminalActivityEvent) => {
    try {
      void Promise.resolve(onTerminalActivity(event)).catch((error: unknown) => {
        console.error('Terminal activity callback failed:', error);
      });
    } catch (error) {
      console.error('Terminal activity callback failed:', error);
    }
  };

  return {
    sessionOpened(labId) {
      emit({ labId, timestamp: now(), reason: 'session_opened' });
    },
    terminalInput(labId, data) {
      if (data.length === 0) return;

      const timestamp = now();
      const previousInputAt = lastInputAt.get(labId);
      if (previousInputAt !== undefined && timestamp - previousInputAt < inputThrottleMs) return;

      lastInputAt.set(labId, timestamp);
      emit({ labId, timestamp, reason: 'terminal_input' });
    },
  };
}