# 🎨 Estudio de color y tipografía basado en evidencia (CRO)

Investigación multi-fuente con verificación adversarial (104 agentes, 22 fuentes, 25 afirmaciones
verificadas; votación ≥2/3 para confirmar). Aplicado a la web de Maria Kokulina.

## Conclusión honesta
**Ningún color ni tipografía garantiza conversión.** El color/CTA por sí solo da lifts pequeños
(~2-3%) y solo cuando los fundamentos ya están optimizados. Los motores reales de reserva son:
**(1) fotos impecables, (2) prueba social (testimonios/reseñas reales), (3) un CTA único e inequívoco.**

## Hallazgos verificados → acción aplicada

| Hallazgo (verificado 3-0 salvo nota) | Fuente | Acción |
|---|---|---|
| No existe color "mágico" de CTA; convierte el **contraste/aislamiento** (Von Restorff). Oro y marfil son los peores para el botón (se mimetizan con el fondo crema + marca dorada). | CXL (2.588 tests), Von Restorff peer-reviewed | CTAs **oro → rosé sólido `#A8544A`**, blanco, **WCAG AA ~5:1**, reservado solo para acciones |
| "Tal color = tal emoción/venta" es **MITO** (refutado). El color influye vía **saturación/valor + congruencia**, no por tono. | Labrecque & Milne 2012 (JAMS) | Rosé elegido por **contraste**, no por "rosa=amor". Rosé decorativo revertido a oro |
| Fondo **neutro/baja saturación** preserva el color real de la foto (contraste simultáneo). | Nature 2020, PNAS | **Marfil `#F8F4EE` se mantiene** |
| **Cormorant Garamond (titulares) + Inter (cuerpo)** es sólido; Inter está diseñada para legibilidad en pantalla. | rsms.me/inter, NN/g | **Se mantienen** |
| Carga de webfonts afecta LCP (<2.5s) → conversión. | Google web.dev, DebugBear | Carga de fuentes **no bloqueante** (preload + display:swap + noscript) |

## Lo que NO se tocó (por rigor)
- **Cultura de color de boda RU/UK vs occidental:** sin evidencia verificada → sin cambios "culturales".
- **Claro vs oscuro en portfolios:** solo se confirmó "baja saturación" (valida el marfil); no hubo test A/B claro vs oscuro directo.

## Fuentes
- CXL — which color converts best: https://cxl.com/blog/which-color-converts-the-best/
- Labrecque & Milne 2012 (JAMS): https://link.springer.com/article/10.1007/s11747-010-0245-y
- Nature 2020 (contraste simultáneo): https://www.nature.com/articles/s41598-020-77241-5
- PNAS (percepción de color): https://www.pnas.org/doi/10.1073/pnas.210369597
- Von Restorff / Convertize: https://tactics.convertize.com/tactic/choose-a-contrasting-button-colour-and-size-for-your-call-to-action
- Google web.dev — optimize LCP: https://web.dev/articles/optimize-lcp
- Inter (diseñador): https://rsms.me/inter/
- NN/g — glanceable fonts: https://www.nngroup.com/articles/glanceable-fonts/
- SitePoint — button UX red/green: https://www.sitepoint.com/button-ux-red-green/

> Mitos descartados en verificación: "rojo +21% vence a verde" como propiedad del color (es contraste);
> estadísticas "2026" sin fuente primaria; "Cormorant ilegible <20px" (refutado).
