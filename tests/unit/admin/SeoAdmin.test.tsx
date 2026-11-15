// @vitest-environment happy-dom
// /admin/seo: nota media, filtros, idioma, dispositivo y tarjetas de cada página.
import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SeoAdmin from '../../../src/components/admin/SeoAdmin';
import type { SeoPageReport, SeoReport } from '../../../src/lib/seo/report';
import { PASSWORD, adminServer, signIn } from './server';

const langReport = (score: number, checks: { level: string; text: string }[] = []) => ({
  url: 'https://mariakokulina.com/es/x', title: 'Título', description: 'Descripción', titleSource: 'own', descriptionSource: 'own', score,
  checks: [{ level: 'ok', text: 'Título de buena longitud.' }, ...checks],
});
const page = (key: string, label: string, kind: SeoPageReport['kind'], es: number, checks: { level: string; text: string }[] = [], extra: Partial<SeoPageReport> = {}) => ({
  key, kind, label, editUrl: kind === 'album' ? `/admin?album=${key}` : '/keystatic/x', editIn: kind === 'album' ? 'admin' : 'keystatic',
  langs: { es: langReport(es, checks), en: langReport(100), uk: langReport(90) }, ...extra,
}) as unknown as SeoPageReport;

const report: SeoReport = {
  generatedAt: '2026-11-15',
  pages: [
    page('home', 'Inicio', 'page', 100),
    page('malaga', 'Málaga', 'city', 70, [{ level: 'warn', text: 'Título corto.' }]),
    page('boda', 'Boda Ana', 'album', 40, [{ level: 'error', text: 'Falta la descripción.' }]),
    page('borrador', 'Álbum oculto', 'album', 10, [{ level: 'error', text: 'Falta todo.' }], { draft: true }),
  ],
};

const cards = () => screen.queryAllByRole('listitem').filter((li) => li.classList.contains('seo-row')).map((li) => li.querySelector('b')?.textContent);

describe('SeoAdmin', () => {
  it('pide la contraseña y, al entrar, carga el informe', async () => {
    const server = adminServer({ seo: report });
    render(<SeoAdmin />);
    expect(await screen.findByText('SEO: cómo sale cada página en Google.')).toBeTruthy();
    await userEvent.type(screen.getByLabelText('Contraseña'), `${PASSWORD}{Enter}`);
    expect(await screen.findByText('Cómo te ve Google')).toBeTruthy();
    expect(server.fetch.mock.calls.some(([url]) => url === '/api/admin/seo')).toBe(true);
  });

  it('resumen del idioma: nota media y recuentos sin contar borradores', async () => {
    signIn();
    adminServer({ seo: report });
    render(<SeoAdmin />);
    expect(await screen.findByText('Nota media · Español')).toBeTruthy();
    expect(screen.getByText('3 páginas en Google · 1 perfectas · 1 con errores · 1 con avisos')).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Español · 70' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'English · 100' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Українська · 90' })).toBeTruthy();
  });

  it('por defecto «Por mejorar»: solo las publicadas con avisos, de peor a mejor', async () => {
    signIn();
    adminServer({ seo: report });
    render(<SeoAdmin />);
    await screen.findByText('Boda Ana');
    expect(cards()).toEqual(['Boda Ana', 'Málaga']);
  });

  it('filtros por tipo y «Todas» (borradores al final, marcados)', async () => {
    signIn();
    adminServer({ seo: report });
    render(<SeoAdmin />);
    await screen.findByText('Boda Ana');
    await userEvent.click(screen.getByRole('button', { name: 'Todas' }));
    expect(cards()).toEqual(['Boda Ana', 'Málaga', 'Inicio', 'Álbum oculto']);
    expect(screen.getByText('Borrador · no está en Google')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Ciudades' }));
    expect(cards()).toEqual(['Málaga']);
  });

  it('en un idioma sin problemas lo celebra', async () => {
    signIn();
    adminServer({ seo: report });
    render(<SeoAdmin />);
    await screen.findByText('Boda Ana');
    await userEvent.click(screen.getByRole('tab', { name: 'English · 100' }));
    expect(screen.getByText('Nada que mejorar en English. ¡Muy bien!')).toBeTruthy();
    expect(cards()).toEqual([]);
  });

  it('cada tarjeta enlaza a editar (Keystatic o el álbum) y a la página publicada', async () => {
    signIn();
    adminServer({ seo: report });
    render(<SeoAdmin />);
    await userEvent.click(await screen.findByRole('button', { name: 'Todas' }));
    const [boda, malaga] = screen.getAllByRole('listitem').filter((li) => li.classList.contains('seo-row'));
    expect(within(boda).getByText('Editar álbum').getAttribute('href')).toBe('/admin?album=boda');
    expect(within(malaga).getByText('Editar en Keystatic').getAttribute('target')).toBe('_blank');
    expect(within(boda).getByText('Probar en Google').getAttribute('href')).toContain(encodeURIComponent('https://mariakokulina.com/es/x'));
    const draft = screen.getAllByRole('listitem').find((li) => li.textContent?.includes('Álbum oculto'))!;
    expect(within(draft).queryByText('Ver página')).toBeNull();
  });

  it('«Ver todas las comprobaciones» despliega también las correctas', async () => {
    signIn();
    adminServer({ seo: report });
    render(<SeoAdmin />);
    const card = (await screen.findByText('Boda Ana')).closest('li')!;
    expect(within(card).queryByText('Título de buena longitud.')).toBeNull();
    await userEvent.click(within(card).getByRole('button', { name: 'Ver todas las comprobaciones' }));
    expect(within(card).getByText('Título de buena longitud.')).toBeTruthy();
    expect(within(card).getByRole('button', { name: 'Ver menos' })).toBeTruthy();
  });

  it('«Volver a revisar» pide el informe otra vez', async () => {
    signIn();
    const server = adminServer({ seo: report });
    render(<SeoAdmin />);
    await screen.findByText('Boda Ana');
    await userEvent.click(screen.getByRole('button', { name: 'Volver a revisar' }));
    expect(server.fetch.mock.calls.filter(([url]) => url === '/api/admin/seo')).toHaveLength(2);
  });

  it('si el informe falla, muestra el error', async () => {
    signIn();
    const server = adminServer();
    const real = server.fetch.getMockImplementation()!;
    server.fetch.mockImplementation(async (url: string, init?: RequestInit) =>
      url === '/api/admin/seo' ? new Response(JSON.stringify({ error: 'cms roto' }), { status: 500 }) : real(url, init));
    render(<SeoAdmin />);
    expect(await screen.findByText('cms roto')).toBeTruthy();
  });

  it('salir vuelve a la entrada', async () => {
    signIn();
    adminServer({ seo: report });
    render(<SeoAdmin />);
    await userEvent.click(await screen.findByRole('button', { name: 'Salir' }));
    expect(await screen.findByLabelText('Contraseña')).toBeTruthy();
  });
});
