// Utilidades HTTP compartidas (src/lib/http.ts).
import { describe, expect, it } from 'vitest';
import { CDN_HOUR_CACHE, CDN_SHORT_CACHE, json, publicOrigin, scriptJson } from '../../../src/lib/http';

describe('json', () => {
  it('responde JSON con 200 por defecto', async () => {
    const res = json({ ok: true });
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('application/json');
    expect(await res.json()).toEqual({ ok: true });
  });

  it('acepta estado y cabeceras extra', async () => {
    const res = json({ error: 'x' }, 500, CDN_SHORT_CACHE);
    expect(res.status).toBe(500);
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=0, s-maxage=60, stale-while-revalidate=300');
  });

  it('la caché de 1 h es solo para el CDN (el navegador siempre revalida)', () => {
    expect(CDN_HOUR_CACHE['Cache-Control']).toBe('public, max-age=0, s-maxage=3600, stale-while-revalidate=86400');
  });
});

describe('publicOrigin', () => {
  const req = (headers: Record<string, string>, url = 'http://internal:3000/api/checkout') => new Request(url, { method: 'POST', headers });
  const vercel = (host: string, extra: Record<string, string> = {}) => ({ 'x-forwarded-host': host, 'x-forwarded-proto': 'https', ...extra });

  it('en Vercel usa el host reenviado, no el interno de request.url', () => {
    expect(publicOrigin(req(vercel('mariakokulina.com')))).toBe('https://mariakokulina.com');
    expect(publicOrigin(req({ 'x-forwarded-host': 'mariakokulina.com' }))).toBe('https://mariakokulina.com');
  });

  it('sin proxy (astro dev) usa el origen de la URL', () => {
    expect(publicOrigin(req({}, 'http://localhost:4321/api/checkout'))).toBe('http://localhost:4321');
  });

  it('ignora un Origin falso: el pago no puede volver a otro dominio', () => {
    expect(publicOrigin(req(vercel('mariakokulina.com', { origin: 'https://evil.example' })))).toBe('https://mariakokulina.com');
    expect(publicOrigin(req(vercel('mariakokulina.com', { origin: 'https://mariakokulina.com.evil.example' })))).toBe('https://mariakokulina.com');
    expect(publicOrigin(req({ origin: 'https://evil.example' }, 'http://localhost:4321/api/checkout'))).toBe('http://localhost:4321');
  });

  it('no acepta un Origin de otra preview de Vercel ni de localhost en producción', () => {
    expect(publicOrigin(req(vercel('mariakokulina.com', { origin: 'https://attacker-app.vercel.app' })))).toBe('https://mariakokulina.com');
    expect(publicOrigin(req(vercel('mariakokulina.com', { origin: 'http://localhost:4321' })))).toBe('https://mariakokulina.com');
  });

  it('ignora Origin «null» o mal formado', () => {
    expect(publicOrigin(req(vercel('mariakokulina.com', { origin: 'null' })))).toBe('https://mariakokulina.com');
    expect(publicOrigin(req(vercel('mariakokulina.com', { origin: 'javascript:alert(1)' })))).toBe('https://mariakokulina.com');
    expect(publicOrigin(req(vercel('mariakokulina.com', { origin: 'https://mariakokulina.com/ruta' })))).toBe('https://mariakokulina.com');
  });

  it('acepta el Origin del mismo host (producción o la preview a la que se llamó)', () => {
    const preview = 'mariakokulina-rebrand-git-main-maria.vercel.app';
    expect(publicOrigin(req(vercel(preview, { origin: `https://${preview}` })))).toBe(`https://${preview}`);
    expect(publicOrigin(req(vercel('mariakokulina.com', { origin: 'https://mariakokulina.com' })))).toBe('https://mariakokulina.com');
  });

  it('acepta el dominio canónico aunque el host reenviado sea otro (p. ej. el de Vercel)', () => {
    expect(publicOrigin(req(vercel('mariakokulina-rebrand.vercel.app', { origin: 'https://mariakokulina.com' })))).toBe('https://mariakokulina.com');
  });

  it('en local acepta localhost y 127.0.0.1 (otro puerto incluido)', () => {
    expect(publicOrigin(req({ origin: 'http://127.0.0.1:4321' }, 'http://localhost:4321/api/checkout'))).toBe('http://127.0.0.1:4321');
    expect(publicOrigin(req({ origin: 'http://localhost:3000' }, 'http://localhost:4321/api/checkout'))).toBe('http://localhost:3000');
  });
});

describe('scriptJson', () => {
  it('es JSON válido con los mismos datos', () => {
    const data = { a: '<b>&</b>', n: 1, list: ['</script>'] };
    expect(JSON.parse(scriptJson(data))).toEqual(data);
  });

  it('no deja «<» literal: ni «</script>» ni «<!--» pueden cerrar o romper la etiqueta', () => {
    const out = scriptJson({ title: 'x</script><img src=x onerror=alert(1)> <!--' });
    expect(out).not.toContain('<');
    expect(out).toContain('\\u003c/script>');
  });

  it('sin datos produce «null» (nunca «undefined», que no es JSON)', () => {
    expect(scriptJson(undefined)).toBe('null');
  });
});
