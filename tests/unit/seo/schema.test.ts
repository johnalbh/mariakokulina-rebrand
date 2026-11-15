// Datos estructurados JSON-LD (src/lib/seo/schema.ts) con el contenido real de content/.
import { describe, expect, it } from 'vitest';
import { settings, cities, WA } from '../../../src/lib/cms';
import { breadcrumbs, faqPage, graph, imageGallery, photographyService, siteNodes } from '../../../src/lib/seo/schema';

const IMAGE = 'https://mariakokulina.com/_assets/share.jpg';

describe('siteNodes', () => {
  const [website, business] = siteNodes(IMAGE);

  it('WebSite con nombre, idiomas y editor = el negocio', () => {
    expect(website).toEqual({
      '@type': 'WebSite',
      '@id': 'https://mariakokulina.com/#website',
      url: 'https://mariakokulina.com/',
      name: 'Maria Kokulina Photography',
      inLanguage: ['es', 'en', 'uk'],
      publisher: { '@id': 'https://mariakokulina.com/#business' },
    });
  });

  it('negocio local con teléfono, Instagram y valoración de Ajustes y contacto', () => {
    expect(business['@type']).toEqual(['LocalBusiness', 'ProfessionalService']);
    expect(business['@id']).toBe('https://mariakokulina.com/#business');
    expect(business.image).toBe(IMAGE);
    expect(business.telephone).toBe(`+${WA}`);
    expect(business.sameAs).toEqual([settings.instagram, `https://wa.me/${WA}`]);
    expect(business.founder).toMatchObject({ '@type': 'Person', name: 'Maria Kokulina', sameAs: settings.instagram });
    expect(business.address).toMatchObject({ addressLocality: 'Málaga', addressCountry: 'ES' });
    expect(business.aggregateRating).toEqual({ '@type': 'AggregateRating', ratingValue: String(settings.rating?.value), reviewCount: String(settings.rating?.count) });
  });

  it('zona de servicio: todas las ciudades + Tarifa y Costa del Sol, sin repetir', () => {
    const area = business.areaServed as string[];
    for (const c of cities) expect(area).toContain(c.name);
    expect(area).toContain('Tarifa');
    expect(area).toContain('Costa del Sol');
    expect(new Set(area).size).toBe(area.length);
  });

  it('sin nº de reseñas no publica la valoración; sin valor usa 5', () => {
    const saved = settings.rating;
    try {
      (settings as { rating: unknown }).rating = { value: '', count: 0 };
      expect(siteNodes(IMAGE)[1].aggregateRating).toBeUndefined();
      (settings as { rating: unknown }).rating = { value: '', count: 3 };
      expect(siteNodes(IMAGE)[1].aggregateRating).toMatchObject({ ratingValue: '5', reviewCount: '3' });
    } finally {
      (settings as { rating: unknown }).rating = saved;
    }
  });
});

describe('nodos por página', () => {
  it('faqPage: una Question con su Answer por pregunta', () => {
    expect(faqPage([{ q: '¿Cuándo?', a: 'Pronto.' }])).toEqual({
      '@type': 'FAQPage',
      mainEntity: [{ '@type': 'Question', name: '¿Cuándo?', acceptedAnswer: { '@type': 'Answer', text: 'Pronto.' } }],
    });
  });

  it('breadcrumbs: empieza en la home del idioma y numera desde 1', () => {
    expect(breadcrumbs('uk', [{ name: 'Весілля', path: 'bodas' }])).toEqual({
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Maria Kokulina', item: 'https://mariakokulina.com/uk/' },
        { '@type': 'ListItem', position: 2, name: 'Весілля', item: 'https://mariakokulina.com/uk/bodas/' },
      ],
    });
  });

  it('photographyService: en una ciudad o en la Costa del Sol', () => {
    expect(photographyService({ name: 'X', area: 'Ronda' })).toMatchObject({
      '@type': 'Service', serviceType: 'Photography', areaServed: { '@type': 'City', name: 'Ronda' },
      provider: { '@id': 'https://mariakokulina.com/#business' }, availableLanguage: ['es', 'en', 'uk'],
    });
    expect(photographyService({ name: 'Y', serviceType: 'Wedding photography' })).toMatchObject({ serviceType: 'Wedding photography', areaServed: 'Costa del Sol' });
  });

  it('imageGallery: cada foto como ImageObject con URL absoluta y su texto alternativo', () => {
    const node = imageGallery({
      name: 'Boda', description: 'D', url: 'https://mariakokulina.com/es/portafolio/boda/', lang: 'es',
      photos: [{ src: '/photos/1.jpg', alt: 'Boda (1/2)' }, { src: 'https://cdn.example.com/2.jpg', alt: 'Boda (2/2)' }],
    });
    expect(node).toMatchObject({ '@type': 'ImageGallery', inLanguage: 'es', creator: { '@id': 'https://mariakokulina.com/#business' } });
    expect(node.image).toEqual([
      { '@type': 'ImageObject', contentUrl: 'https://mariakokulina.com/photos/1.jpg', caption: 'Boda (1/2)' },
      { '@type': 'ImageObject', contentUrl: 'https://cdn.example.com/2.jpg', caption: 'Boda (2/2)' },
    ]);
  });
});

describe('graph', () => {
  it('documento con @context y @graph', () => {
    expect(JSON.parse(graph([{ '@type': 'Thing' }]))).toEqual({ '@context': 'https://schema.org', '@graph': [{ '@type': 'Thing' }] });
  });

  it('un texto con «</script>» no puede cerrar la etiqueta del JSON-LD (y los datos no cambian)', () => {
    const nodes = [{ '@type': 'ImageGallery', name: 'Boda </script><script>alert(1)</script> <!-- x' }];
    const out = graph(nodes);
    expect(out).not.toMatch(/<\/script/i);
    expect(out).not.toContain('<!--');
    expect(JSON.parse(out)['@graph']).toEqual(nodes);
  });
});
