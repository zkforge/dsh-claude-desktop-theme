import type { HostServices } from '../contracts/ports.ts';

interface AccountControls {
  hooks: { account: {
    getSnapshot(): { view?: { status: string }; details?: { profile?: { status: string } } };
    subscribe(listener: () => void): () => void;
  } };
  refreshAccount(): Promise<void>;
}

/** The launcher loads identity separately from sign-in. Retry a failed read
 * through its own refresh action so both the name and avatar update together. */
export function mountAccountProfileRetry(slots: HostServices['slots']) {
  // The desktop account plugin declares these slots outside our SDK baseline.
  const accountSlots = slots as {
    inject(name: string, mount: () => () => void): () => void;
    entries(name: string): ReturnType<typeof slots.entries>;
  };
  return accountSlots.inject('settings.launcher.notifications', () => {
    const launcher = accountSlots.entries('settings.launcher').find(entry =>
      entry.children?.['settings.launcher.notifications'] !== undefined);
    const controls = launcher?.inject?.() as Partial<AccountControls> | undefined;
    const account = controls?.hooks?.account;
    if (!account || typeof controls?.refreshAccount !== 'function') return () => {};
    const refresh = controls.refreshAccount;
    const delays = [2000, 8000, 30000];
    let timer: number | undefined;
    let attempts = 0;
    let stopped = false;
    let pending = false;
    const sync = () => {
      if (stopped) return;
      const snapshot = account.getSnapshot();
      if (snapshot.view?.status !== 'credential-stored' || snapshot.details?.profile?.status !== 'failed') {
        window.clearTimeout(timer); timer = undefined;
        attempts = 0;
        return;
      }
      const delay = delays[attempts];
      if (pending || timer !== undefined || delay === undefined) return;
      timer = window.setTimeout(async () => {
        timer = undefined;
        attempts++;
        pending = true;
        try { await refresh(); }
        catch { /* The host publishes profile status separately from other refresh tasks. */ }
        finally { pending = false; sync(); }
      }, delay);
    };
    const online = () => { attempts = 0; sync(); };
    const unsubscribe = account.subscribe(sync);
    window.addEventListener('online', online);
    sync();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      window.removeEventListener('online', online);
      unsubscribe();
    };
  });
}
