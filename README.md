# Prototipo: itinerario de 8 días de M/V Galapagos George

Caso práctico de Desarrollador Web y SEO. **M/V Galapagos George es un barco ficticio**; tarifas y capacidad son ilustrativas.

- **Página publicada:** https://dasv0731.github.io/galapagos-george/itineraries/8-day-western-galapagos-cruise/
- **URL de producción propuesta:** `https://www.galapagosgeorge.com/itineraries/8-day-western-galapagos-cruise/`

## Cómo está hecho

| Pieza | Archivo | Por qué |
|---|---|---|
| Datos del itinerario y FAQ | `data/itinerary.json` | Un solo origen para lo visible y el JSON-LD: no pueden divergir. En HubSpot equivale a una tabla HubDB o a un módulo con campos repetibles. |
| Generador | `src/build.mjs` | Genera HTML estático: el itinerario está en el HTML de origen, legible por Google sin ejecutar JS. |
| Interacción | `docs/assets/itinerary.js` | Mejora progresiva: selector de día, anterior/siguiente, filtro por actividad y enlace directo `#day-N`. Sin JS se ven los 8 días. |
| Verificador SEO | `src/check.mjs` | 54 comprobaciones: title, meta, canonical, un H1, jerarquía sin saltos, `alt` y dimensiones de imágenes, enlaces internos, JSON-LD (tipos presentes, FAQ con texto idéntico al visible y mismo número de días). No compara precio visible ni breadcrumb. |

Datos estructurados (`@graph` conectado por `@id`): `Organization`, `WebSite`, `WebPage`, `BreadcrumbList`, `TouristTrip` (con `itinerary` día por día), `Product` + `Offer` y `FAQPage`. Sin `aggregateRating` ni reseñas: no hay reseñas reales que marcar.

```bash
node src/build.mjs   # genera docs/
node src/check.mjs   # verifica; sale con 1 si algo falla
```

GitHub Pages sirve la carpeta `docs/` de la rama `main`.

## Evidencia

- Rich Results Test, 4-dic-2026 13:25: 3 elementos válidos, 0 errores (`evidencia/rich-results-test-2026-12-04.jpg`). Google retiró los resultados enriquecidos de FAQ el 7-may-2026, por eso `FAQPage` no aparece ahí; se valida en validator.schema.org (0 errores, 0 advertencias).
- Lighthouse móvil: Accesibilidad 100, Buenas prácticas 100, SEO 100.
