import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(__dirname, '..', '..');
const read = (path: string) => readFileSync(resolve(root, path), 'utf8').replace(/\r\n/g, '\n');
const workflow = read('.github/workflows/build-release.yml');
const helpers = read('scripts/release-client-config.ps1');

const createRelease = workflow.indexOf('- name: Create GitHub Release');
const readStep = workflow.indexOf('- name: Read the published update manifest');

const functionBody = (name: string): string => {
  const start = helpers.indexOf(`function ${name} `);
  expect(start, `${name} exists`).toBeGreaterThan(-1);
  const next = helpers.indexOf('\nfunction ', start + 1);
  return helpers.slice(start, next === -1 ? undefined : next);
};

describe('the release carries client_config from the published manifest', () => {
  it('reads and checks it in the manifest-reading step, before the release is created', () => {
    expect(readStep).toBeGreaterThan(-1);
    expect(createRelease).toBeGreaterThan(readStep);
    const step = workflow.slice(readStep, createRelease);
    expect(step).toContain('. ./scripts/release-client-config.ps1');
    expect(step).toContain('Get-ClientConfigCarry -ManifestText (Get-Content ./prev-latest.json -Raw)');
    expect(step).toContain('./client-config.carry.json');
  });

  it('never runs the reader that throws once the release exists', () => {
    const after = workflow.slice(createRelease);
    expect(after).not.toContain('Get-ClientConfigCarry');
    expect(after).toContain('Get-KeptClientConfigBlock');
    expect(after).toContain('Get-FreshClientConfigBlock');
  });

  it('keeps every helper that runs after the release free of throw', () => {
    for (const name of ['Get-KeptClientConfigBlock', 'Get-FreshClientConfigBlock', 'Write-ManifestClientConfig']) {
      expect(functionBody(name), name).not.toMatch(/\bthrow\b/);
    }
    expect(functionBody('Get-ClientConfigCarry')).toMatch(/\bthrow\b/);
  });

  it('writes the carried block into the manifest as text and again right before the manifest is uploaded', () => {
    const build = workflow.indexOf('- name: Build the update manifests');
    const push = workflow.indexOf('- name: Push the update manifests to Cloudflare R2');
    expect(build).toBeGreaterThan(createRelease);
    expect(push).toBeGreaterThan(build);
    const buildStep = workflow.slice(build, push);
    expect(buildStep).toContain('Write-ManifestClientConfig -ManifestPath ./latest.json -BlockJson (Get-KeptClientConfigBlock');
    expect(buildStep).not.toMatch(/\$prev\.client_config/);
    const pushStep = workflow.slice(push, workflow.indexOf('\n  # Joins the two parallel builds', push));
    const get = pushStep.indexOf('r2 object get "streamnook-downloads/latest.json"');
    const merge = pushStep.indexOf('Get-FreshClientConfigBlock');
    const put = pushStep.indexOf('r2 object put "streamnook-downloads/latest.json"');
    expect(get).toBeGreaterThan(pushStep.indexOf('Uploaded tauri/latest.json'));
    expect(get).toBeLessThan(merge);
    expect(merge).toBeLessThan(put);
  });

  it('leaves the macOS and Linux finalize jobs to patch a fresh copy without touching client_config', () => {
    const finalizeMac = workflow.indexOf('- name: Patch macOS into latest.json');
    const finalizeLinux = workflow.indexOf('- name: Patch Linux into latest.json');
    expect(finalizeMac).toBeGreaterThan(-1);
    expect(finalizeLinux).toBeGreaterThan(finalizeMac);
    const tail = workflow.slice(finalizeMac);
    expect(tail).not.toContain('client_config');
    expect(tail.match(/r2 object get "streamnook-downloads\/latest\.json"/g)?.length).toBe(2);
  });
});

const pwsh = spawnSync('pwsh', ['-NoProfile', '-Command', '$PSVersionTable.PSVersion.Major'], { encoding: 'utf8' });

describe('the carry helpers, run against a fixture manifest for every shape', () => {
  it.skipIf(pwsh.status !== 0)('carries true, an object, one id, two ids, absent keys and the live shape byte for byte, and refuses every bad shape', () => {
    const run = spawnSync('pwsh', ['-NoProfile', '-File', resolve(root, 'scripts', 'release-client-config.test.ps1')], { encoding: 'utf8' });
    expect(run.stdout + run.stderr).toContain('all passed');
    expect(run.status).toBe(0);
  });
});

describe('the release helper ships with the workflow that sources it', () => {
  const git = spawnSync('git', ['--version'], { encoding: 'utf8' });
  it.skipIf(git.status !== 0)('is not ignored by git, so a commit cannot leave the workflow without it', () => {
    for (const path of ['scripts/release-client-config.ps1', 'scripts/release-client-config.test.ps1']) {
      const ignored = spawnSync('git', ['check-ignore', '--no-index', '-q', path], { cwd: root });
      expect(ignored.status, `${path} must not be ignored`).toBe(1);
    }
  });
});
