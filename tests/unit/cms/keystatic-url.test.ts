// src/lib/cms/keystatic-url.ts: enlaces directos al panel de Keystatic (local o en GitHub/Keystatic Cloud).
import { afterEach, describe, expect, it, vi } from 'vitest';

const load = async () => {
  vi.resetModules();
  return import('../../../src/lib/cms/keystatic-url');
};

afterEach(() => vi.resetModules());

describe('keystaticUrl()', () => {
  it('en local (sin almacenamiento remoto) va directo a /keystatic', async () => {
    vi.stubEnv('PUBLIC_KEYSTATIC_CLOUD_PROJECT', '');
    vi.stubEnv('PUBLIC_KEYSTATIC_GITHUB_REPO', '');
    const { KEYSTATIC_BASE, keystaticUrl } = await load();
    expect(KEYSTATIC_BASE).toBe('/keystatic');
    expect(keystaticUrl('home')).toBe('/keystatic/singleton/home');
    expect(keystaticUrl('cities/malaga')).toBe('/keystatic/collection/cities/item/malaga');
  });

  it('con GitHub las rutas van bajo la rama (master por defecto)', async () => {
    vi.stubEnv('PUBLIC_KEYSTATIC_CLOUD_PROJECT', '');
    vi.stubEnv('PUBLIC_KEYSTATIC_GITHUB_REPO', 'maria/web');
    vi.stubEnv('PUBLIC_KEYSTATIC_BRANCH', '');
    const { KEYSTATIC_BASE, keystaticUrl } = await load();
    expect(KEYSTATIC_BASE).toBe('/keystatic/branch/master');
    expect(keystaticUrl('weddings')).toBe('/keystatic/branch/master/singleton/weddings');
  });

  it('con Keystatic Cloud y una rama propia, la rama va codificada', async () => {
    vi.stubEnv('PUBLIC_KEYSTATIC_CLOUD_PROJECT', 'maria/web');
    vi.stubEnv('PUBLIC_KEYSTATIC_BRANCH', 'feat/textos');
    const { keystaticUrl } = await load();
    expect(keystaticUrl('cities/san josé')).toBe('/keystatic/branch/feat%2Ftextos/collection/cities/item/san%20jos%C3%A9');
  });
});
