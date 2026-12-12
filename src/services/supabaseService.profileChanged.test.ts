import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  upserts: 0,
  invoked: [] as Array<[string, unknown]>,
  /** What `streamnook_api_post` does: 'throw' is an app that cannot reach the site. */
  api: 'throw' as 'throw' | 'ok',
}));

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    from: () => ({
      upsert: async () => {
        state.upserts += 1;
        return { error: null };
      },
    }),
  }),
  RealtimeChannel: class {},
  SupabaseClient: class {},
}));
vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(async (command: string, args?: unknown) => {
    state.invoked.push([command, args]);
    if (command === 'streamnook_api_post') {
      if (state.api === 'throw') throw new Error('offline');
      return { status: 200, ok: true, body: '' };
    }
    return undefined;
  }),
}));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn().mockResolvedValue(() => {}) }));

vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon');

const load = () => import('./supabaseService');

describe('hidden-sections save', () => {
  beforeEach(() => {
    state.upserts = 0;
    state.invoked = [];
    state.api = 'throw';
  });

  it('never writes the table with the public key when the site cannot be reached, and still resolves', async () => {
    await expect((await load()).setHiddenSections('42', ['messages'])).resolves.toBeUndefined();
    expect(state.upserts).toBe(0);
    expect(state.invoked.map(([command]) => command)).toEqual(['streamnook_api_post']);
  });

  it('goes through the site API and writes nothing itself', async () => {
    state.api = 'ok';
    await (await load()).setHiddenSections('42', ['messages']);
    expect(state.upserts).toBe(0);
    expect(state.invoked.map(([command]) => command)).toEqual(['streamnook_api_post']);
  });

  it('sends the visibility catalog so the site keeps keys an older app never knew', async () => {
    state.api = 'ok';
    await (await load()).setHiddenSections('42', ['watch_week']);
    const post = state.invoked.find(([command]) => command === 'streamnook_api_post');
    expect(post?.[1]).toEqual({ path: '/api/v1/profile/prefs', body: { hidden_sections: ['watch_week'], catalog: 2 } });
  });
});

describe('accolades are saved by Rust only', () => {
  it('the webview has no direct accolade writer or day claim left', async () => {
    const service = (await load()) as Record<string, unknown>;
    expect(service.grantAccolade).toBeUndefined();
    expect(service.claimLoginAccolades).toBeUndefined();
    expect(typeof service.getAccolades).toBe('function');
  });
});

describe('the webview has no direct stat or view writer left', () => {
  it('exports neither incrementStat nor incrementProfileView', async () => {
    const service = (await load()) as Record<string, unknown>;
    expect(service.incrementStat).toBeUndefined();
    expect(service.incrementProfileView).toBeUndefined();
    expect(typeof service.getProfileViews).toBe('function');
  });
});
