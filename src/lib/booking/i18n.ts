// Valor en el idioma pedido; el español es la reserva (el catálogo y los textos de reserva nacen en español).
import type { Lang } from './types';

export const localized = <T>(values: Record<Lang, T>, lang: Lang): T => values[lang] ?? values.es;
