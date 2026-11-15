// Motor del snippet de Google (src/lib/seo/snippet.ts): resolución por idioma, palabras clave,
// comprobaciones, nota y URL en migas.
import { describe, expect, it } from 'vitest';
import {
  FOCUS, LIMITS, SCORE_TONES, breadcrumbUrl, checkSnippet, cityKeyword, kw, norm, placeKeyword, plain,
  resolveSnippet, scoreTone, snippetScore, type Check, type ResolvedSnippet,
} from '../../../src/lib/seo/snippet';

const GOOD_TITLE = 'Fotógrafa de bodas en Málaga y Marbella | Maria Kokulina'; // 56
const GOOD_DESC = 'Bodas, parejas y familias en Málaga, Marbella y la Costa del Sol. Fotografía editorial en luz natural, en tu idioma. Consulta tu fecha hoy.'; // 136

const snippet = (over: Partial<ResolvedSnippet> = {}): ResolvedSnippet => ({
  title: GOOD_TITLE, description: GOOD_DESC, titleSource: 'own', descriptionSource: 'own', ...over,
});
const levels = (checks: Check[]) => checks.map((c) => c.level);
const texts = (checks: Check[]) => checks.map((c) => c.text).join('\n');

describe('plain', () => {
  it('quita los asteriscos de énfasis y junta las líneas', () => {
    expect(plain('Tu *historia*,\n  en Málaga ')).toBe('Tu historia, en Málaga');
    expect(plain('a\r\nb')).toBe('a b');
  });
});

describe('resolveSnippet', () => {
  it('usa el texto propio del idioma', () => {
    const r = resolveSnippet({ title: { en: 'Own *title*' }, description: { en: 'Own desc' } }, 'en', 'es');
    expect(r).toEqual({ title: 'Own title', description: 'Own desc', titleSource: 'own', descriptionSource: 'own' });
  });

  it("con fallback 'es' cae al español y, sin él, al inglés", () => {
    expect(resolveSnippet({ title: { es: 'Título' } }, 'uk', 'es')).toMatchObject({ title: 'Título', titleSource: 'es' });
    expect(resolveSnippet({ title: { es: '  ', en: 'Title' } }, 'uk', 'es')).toMatchObject({ title: 'Title', titleSource: 'es' });
  });

  it("con fallback 'es' y nada escrito queda vacío (no usa el automático)", () => {
    const r = resolveSnippet({}, 'uk', 'es', { title: 'Auto', description: 'Auto' });
    expect(r).toEqual({ title: '', description: '', titleSource: 'empty', descriptionSource: 'empty' });
  });

  it("con fallback 'auto' usa el texto automático ya limpio", () => {
    const r = resolveSnippet({ title: { es: 'Solo en español' } }, 'en', 'auto', { title: 'Auto *t*', description: 'Auto\nd' });
    expect(r).toEqual({ title: 'Auto t', description: 'Auto d', titleSource: 'auto', descriptionSource: 'auto' });
  });

  it("con fallback 'auto' sin automático queda vacío", () => {
    expect(resolveSnippet(null, 'es', 'auto')).toMatchObject({ title: '', titleSource: 'empty', descriptionSource: 'empty' });
  });

  it('un texto propio solo de espacios cuenta como vacío', () => {
    expect(resolveSnippet({ title: { es: '   ' } }, 'es', 'auto', { title: 'Auto', description: '' }).titleSource).toBe('auto');
  });
});

describe('palabras clave', () => {
  it('norm compara sin tildes ni mayúsculas', () => {
    expect(norm('Málaga')).toBe('malaga');
    expect(norm('SESIÓN')).toBe('sesion');
  });

  it('kw normaliza las raíces y usa la etiqueta si no hay raíces', () => {
    expect(kw('Fotógrafa')).toEqual({ label: 'Fotógrafa', match: ['fotografa'] });
    expect(kw('Sesión', ['Sesión', 'SESIONES'])).toEqual({ label: 'Sesión', match: ['sesion', 'sesiones'] });
  });

  it('FOCUS tiene servicio + zona para cada página fija y cada idioma', () => {
    for (const page of Object.values(FOCUS)) {
      for (const list of Object.values(page)) {
        expect(list).toHaveLength(2);
        expect(list[1].label).toBe('Málaga / Marbella');
      }
    }
  });

  it('cityKeyword: en español/inglés, el nombre; en ucraniano, la forma declinada', () => {
    expect(cityKeyword('Málaga', 'en Málaga')).toEqual({ label: 'Málaga', match: ['malaga', 'malag'] });
    const uk = cityKeyword('Málaga', 'у Малазі');
    expect(uk.label).toBe('Малазі');
    expect(uk.match).toContain('malaga');
    expect(uk.match).toContain(norm('Малаз'));
  });

  it('cityKeyword sin «en <ciudad>» usa solo el nombre', () => {
    expect(cityKeyword('Nerja', '')).toEqual({ label: 'Nerja', match: ['nerja'] });
  });

  it('placeKeyword acepta cualquier parte de «Finca X, Marbella» y descarta lo muy corto', () => {
    expect(placeKeyword('Finca La Concepción, Marbella')).toEqual({ label: 'Finca La Concepción, Marbella', match: ['finca la concepcion', 'marbella'] });
    expect(placeKeyword('  ')).toBeNull();
    expect(placeKeyword('')).toBeNull();
    expect(placeKeyword('Ab, Ronda')!.match).toEqual(['ronda']);
  });
});

describe('checkSnippet: título', () => {
  it('título correcto: ok y sin consejo de marca', () => {
    const checks = checkSnippet(snippet());
    expect(checks[0]).toEqual({ level: 'ok', text: `Título de buena longitud (${GOOD_TITLE.length} caracteres).` });
    expect(texts(checks)).not.toContain('Termina el título');
  });

  it('sin título: error (y sin consejo de marca)', () => {
    const checks = checkSnippet(snippet({ title: '' }));
    expect(checks[0].level).toBe('error');
    expect(texts(checks)).not.toContain('Termina el título');
  });

  it(`más de ${LIMITS.title.max} caracteres: aviso de título largo`, () => {
    const checks = checkSnippet(snippet({ title: `${'x'.repeat(50)} | Maria Kokulina` }));
    expect(checks[0]).toMatchObject({ level: 'warn' });
    expect(checks[0].text).toContain('Título largo (67 caracteres)');
  });

  it(`más de ${LIMITS.title.px} px aunque quepa en caracteres: también largo`, () => {
    expect(checkSnippet(snippet(), { titlePx: 640 })[0].text).toContain('Título largo');
    expect(checkSnippet(snippet(), { titlePx: 590 })[0].level).toBe('ok');
  });

  it(`menos de ${LIMITS.title.min} caracteres: aviso de título corto`, () => {
    expect(checkSnippet(snippet({ title: 'Bodas | Maria Kokulina' }))[0].text).toContain('Título corto (22 caracteres)');
  });

  it('sin el nombre de Maria: consejo (latino o cirílico cuentan)', () => {
    expect(texts(checkSnippet(snippet({ title: 'Fotógrafa de bodas en Málaga y Marbella, Costa' })))).toContain('Termina el título con «| Maria Kokulina»');
    expect(texts(checkSnippet(snippet({ title: 'Весільний фотограф у Малазі | Марія Кокуліна' })))).not.toContain('Termina el título');
  });
});

describe('checkSnippet: descripción', () => {
  it('correcta: ok', () => {
    expect(checkSnippet(snippet())).toContainEqual({ level: 'ok', text: `Descripción de buena longitud (${GOOD_DESC.length} caracteres).` });
  });

  it('vacía: error', () => {
    expect(checkSnippet(snippet({ description: '' }))).toContainEqual(expect.objectContaining({ level: 'error', text: expect.stringContaining('Falta la descripción') }));
  });

  it(`más de ${LIMITS.description.max}: larga`, () => {
    expect(texts(checkSnippet(snippet({ description: 'd'.repeat(161) })))).toContain('Descripción larga (161 caracteres)');
  });

  it(`menos de ${LIMITS.description.min}: corta`, () => {
    expect(texts(checkSnippet(snippet({ description: 'd'.repeat(69) })))).toContain('Descripción corta (69 caracteres)');
  });

  it('justo en los límites es correcta', () => {
    expect(texts(checkSnippet(snippet({ description: 'd'.repeat(160) })))).toContain('Descripción de buena longitud (160');
    expect(texts(checkSnippet(snippet({ description: 'd'.repeat(70) })))).toContain('Descripción de buena longitud (70');
  });
});

describe('checkSnippet: palabras clave y origen', () => {
  const boda = kw('boda');
  const ronda = kw('Ronda');

  it('en el título: ok · solo en la descripción: consejo · en ninguno: aviso', () => {
    const r = snippet({ title: 'Fotógrafa de bodas en Málaga | Maria Kokulina', description: `${GOOD_DESC} Ronda.` });
    const checks = checkSnippet(r, { focus: [boda, ronda, kw('Tarifa')] });
    expect(checks).toContainEqual({ level: 'ok', text: 'El título incluye «boda».' });
    expect(checks).toContainEqual(expect.objectContaining({ level: 'tip', text: expect.stringContaining('«Ronda» está en la descripción') }));
    expect(checks).toContainEqual(expect.objectContaining({ level: 'warn', text: expect.stringContaining('No aparece «Tarifa»') }));
  });

  it('ignora las palabras clave nulas y no las revisa si no hay texto', () => {
    expect(checkSnippet(snippet(), { focus: [null] })).toHaveLength(checkSnippet(snippet()).length);
    expect(texts(checkSnippet(snippet({ title: '', description: '' }), { focus: [boda] }))).not.toContain('boda');
  });

  it('compara sin tildes (Málaga ↔ malaga)', () => {
    const checks = checkSnippet(snippet({ title: 'Fotografa en MALAGA | Maria Kokulina' }), { focus: [kw('Málaga', ['malag'])] });
    expect(checks).toContainEqual({ level: 'ok', text: 'El título incluye «Málaga».' });
  });

  it("texto en español en otro idioma ('es'): aviso de sin traducir", () => {
    expect(checkSnippet(snippet({ descriptionSource: 'es' }))).toContainEqual(expect.objectContaining({ level: 'warn', text: expect.stringContaining('Sin traducir') }));
  });

  it("texto automático ('auto'): información", () => {
    expect(checkSnippet(snippet({ titleSource: 'auto' }))).toContainEqual(expect.objectContaining({ level: 'info', text: expect.stringContaining('texto automático') }));
  });

  it('orden: título, descripción, palabras clave, origen', () => {
    const checks = checkSnippet(snippet({ titleSource: 'es', descriptionSource: 'auto' }), { focus: [boda] });
    expect(levels(checks)).toEqual(['ok', 'ok', 'ok', 'warn', 'info']);
  });
});

describe('snippetScore y scoreTone', () => {
  it('resta por gravedad y nunca baja de 0', () => {
    expect(snippetScore([])).toBe(100);
    expect(snippetScore([{ level: 'ok', text: '' }, { level: 'info', text: '' }])).toBe(100);
    expect(snippetScore([{ level: 'warn', text: '' }, { level: 'tip', text: '' }])).toBe(81);
    expect(snippetScore([{ level: 'error', text: '' }, { level: 'error', text: '' }, { level: 'error', text: '' }])).toBe(0);
  });

  it('un snippet bien escrito saca 100', () => {
    expect(snippetScore(checkSnippet(snippet(), { focus: FOCUS.weddings.es }))).toBe(100);
  });

  it('colores: verde desde 85, ámbar desde 60, rojo por debajo', () => {
    expect(SCORE_TONES).toEqual({ good: 85, fair: 60 });
    expect([100, 85, 84, 60, 59, 0].map(scoreTone)).toEqual(['good', 'good', 'fair', 'fair', 'poor', 'poor']);
  });
});

describe('breadcrumbUrl', () => {
  it('pinta la URL como Google: dominio › segmentos', () => {
    expect(breadcrumbUrl('https://mariakokulina.com/es/bodas/')).toBe('https://mariakokulina.com › es › bodas');
    expect(breadcrumbUrl('https://mariakokulina.com/')).toBe('https://mariakokulina.com');
  });

  it('decodifica los segmentos y devuelve tal cual lo que no es una URL', () => {
    expect(breadcrumbUrl('https://mariakokulina.com/uk/%D0%B0')).toBe('https://mariakokulina.com › uk › а');
    expect(breadcrumbUrl('no es una url')).toBe('no es una url');
    expect(breadcrumbUrl('https://mariakokulina.com/%E0%A4%A')).toBe('https://mariakokulina.com/%E0%A4%A');
  });
});
