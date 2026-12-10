// /disk/<galería> → la misma galería en Wfolio (src/pages/disk/[...path].ts): los enlaces de las galerías de
// clientes de la web anterior tienen que seguir abriéndose con la web nueva.
import { describe, expect, it } from 'vitest';
import type { APIContext } from 'astro';
import * as route from '../../../src/pages/disk/[...path]';

const visit = (path: string) => route.ALL({ url: new URL(path, 'https://www.mariakokulina.com') } as APIContext) as Response;

describe('galerías de clientes (/disk/…)', () => {
  it('se sirve en cada petición, no en el build', () => {
    expect(route.prerender).toBe(false);
  });

  it('redirige con un 301 a la misma galería en Wfolio', () => {
    const res = visit('/disk/love-story-08chzh');
    expect(res.status).toBe(301);
    expect(res.headers.get('Location')).toBe('https://mariakokulina.wfolio.pro/disk/love-story-08chzh');
  });

  it('cubre cualquier galería, también las que se creen después (con fecha, números, varios tramos)', () => {
    for (const path of ['/disk/2026-11-07-kiss-my-app-wbjpbs', '/disk/wedding-24-10-jj2c18', '/disk/krestiny-0rl59v', '/disk/a/b']) {
      expect(visit(path).headers.get('Location')).toBe(`https://mariakokulina.wfolio.pro${path}`);
    }
  });

  it('conserva los parámetros y la barra final', () => {
    expect(visit('/disk/photo-28qm4r/?pass=1234&lang=ru').headers.get('Location')).toBe(
      'https://mariakokulina.wfolio.pro/disk/photo-28qm4r/?pass=1234&lang=ru',
    );
  });

  it('copia la ruta tal cual, sin decodificarla ni codificarla dos veces', () => {
    expect(visit('/disk/%D1%85%D1%80%D0%B5%D1%89%D0%B5%D0%BD%D0%BD%D1%8F').headers.get('Location')).toBe(
      'https://mariakokulina.wfolio.pro/disk/%D1%85%D1%80%D0%B5%D1%89%D0%B5%D0%BD%D0%BD%D1%8F',
    );
  });

  it('nunca lleva a otro dominio', () => {
    for (const path of ['/disk//evil.example/x', '/disk/..%2F..%2Fevil', '/disk/@evil.example']) {
      expect(new URL(visit(path).headers.get('Location')!).host).toBe('mariakokulina.wfolio.pro');
    }
  });

  it('el CDN guarda la redirección', () => {
    expect(visit('/disk/photo-28qm4r').headers.get('Cache-Control')).toContain('s-maxage=');
  });
});
