// Start-then-poll (native-apps reference §6.5, asynchronous work handles): a start call returns a run id; the
// caller reads the run until its status is `complete` (the only finished job status), then reads the result.
// Report executions have their own terminal set (complete | failed | cancelled, §10.18; reports.js). Polling is a read and
// is safe to repeat; a START call is never repeated automatically (no idempotency key on any of them).

const sleep = (ms, signal) => new Promise((resolve, reject) => {
  const t = setTimeout(resolve, ms);
  if (signal) signal.addEventListener('abort', () => { clearTimeout(t); reject(signal.reason || new Error('aborted')); }, { once: true });
});

/**
 * read(): Promise<any>; isDone(value): boolean. Resolves with the first value isDone accepts.
 * Rejects with an Error whose `timedOut` is true when timeoutMs passes (the run keeps going on the server).
 */
export async function pollUntil(read, isDone, { intervalMs = 1500, timeoutMs = 120000, signal } = {}) {
  const deadline = Date.now() + timeoutMs;
  // One read, then wait and try again: each attempt chains on the previous one, so reads never overlap.
  const attempt = async () => {
    const value = await read();
    if (isDone(value)) return value;
    if (Date.now() + intervalMs > deadline) {
      const timeout = new Error('Still running after ' + Math.round(timeoutMs / 1000) + ' s — check again later');
      timeout.timedOut = true;
      timeout.last = value;
      throw timeout;
    }
    await sleep(intervalMs, signal);
    return attempt();
  };
  return attempt();
}
