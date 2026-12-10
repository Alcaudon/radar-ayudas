import { apiCache, fetchWithTimeout, stripHtml } from '../utils/cache.js';

const KFW_BASE = 'https://www.kfw.de';

const KFW_CATALOG_PAGES = [
  {
    category: 'Creación y Sucesión (Gründen & Nachfolgen)',
    url: `${KFW_BASE}/inlandsfoerderung/Unternehmen/Gr%C3%BCnden-Nachfolgen/F%C3%B6rderprodukte/`,
  },
  {
    category: 'Innovación y Digitalización (Innovation)',
    url: `${KFW_BASE}/inlandsfoerderung/Unternehmen/Innovation/F%C3%B6rderprodukte/index-2.html`,
  },
  {
    category: 'Energía y Medio Ambiente (Energie & Umwelt)',
    url: `${KFW_BASE}/inlandsfoerderung/Unternehmen/Energie-Umwelt/F%C3%B6rderprodukte/F%C3%B6rderprodukte-(S3).html`,
  },
  {
    category: 'Vivienda y Construcción Empresarial (Wohnwirtschaft)',
    url: `${KFW_BASE}/inlandsfoerderung/Unternehmen/Wohnwirtschaft/F%C3%B6rderprodukte/F%C3%B6rderprodukte-(S3).html`,
  },
];

// Curated anchor list of core KfW corporate programs (verified URLs on kfw.de) as fallback/augmentation
const CORE_KFW_PROGRAMS = [
  {
    code: '067',
    title: 'ERP-Gründerkredit – StartGeld (067)',
    category: 'Creación y Sucesión',
    url: `${KFW_BASE}/inlandsfoerderung/Unternehmen/Gr%C3%BCnden-Nachfolgen/F%C3%B6rderprodukte/ERP-Gr%C3%BCnderkredit-Startgeld-(067)/`,
    beneficiarios: 'Autónomos, startups y pymes (< 5 años en Alemania)',
    importeMaximo: 125000,
    instrumento: 'Préstamo bonificado con asunción de riesgo 80%',
    keywords: ['startup', 'autonomo', 'creacion', 'pyme', 'gründen', 'startgeld', 'empresa'],
  },
  {
    code: '077',
    title: 'ERP-Förderkredit Gründung und Nachfolge (077)',
    category: 'Creación y Sucesión',
    url: `${KFW_BASE}/inlandsfoerderung/Unternehmen/Gr%C3%BCndung-und-Nachfolge/F%C3%B6rderprodukte/ERP-F%C3%B6rderkredit-Gr%C3%BCndung-und-Nachfolge-(077)/`,
    beneficiarios: 'Emprendedores, pymes y sucesión empresarial en Alemania',
    importeMaximo: 500000,
    instrumento: 'Préstamo bonificado ERP',
    keywords: ['pyme', 'sucesion', 'creacion', 'inversion', 'nachfolge'],
  },
  {
    code: '511',
    title: 'ERP-Förderkredit Digitalisierung (511 / 512)',
    category: 'Innovación y Digitalización',
    url: `${KFW_BASE}/inlandsfoerderung/Unternehmen/Innovation/F%C3%B6rderprodukte/ERP-F%C3%B6rderkredit-Digitalisierung-(511-512)/`,
    beneficiarios: 'Empresas y autónomos en Alemania con proyectos de digitalización e IA',
    importeMaximo: 25000000,
    instrumento: 'Préstamo bonificado (hasta 100% costes elegibles)',
    keywords: ['digitalizacion', 'digital', 'ia', 'software', 'ciberseguridad', 'cloud', 'innovacion', 'it'],
  },
  {
    code: '295',
    title: 'Bundesförderung für Energie- und Ressourceneffizienz in der Wirtschaft (295)',
    category: 'Energía y Medio Ambiente',
    url: `${KFW_BASE}/inlandsfoerderung/Unternehmen/Energie-Umwelt/F%C3%B6rderprodukte/Energieeffizienz-und-Prozessw%C3%A4rme-aus-Erneuerbaren-Energien-(295)/`,
    beneficiarios: 'Empresas industriales y pymes con inversiones de eficiencia energética',
    importeMaximo: 100000000,
    instrumento: 'Préstamo con tramo de subvención (Tilgungszuschuss)',
    keywords: ['energia', 'sostenibilidad', 'clima', 'eficiencia', 'verde', 'renovables', 'descarbonizacion'],
  },
  {
    code: '270',
    title: 'Erneuerbare Energien – Standard (270)',
    category: 'Energía y Medio Ambiente',
    url: `${KFW_BASE}/inlandsfoerderung/Unternehmen/Energie-Umwelt/F%C3%B6rderprodukte/Erneuerbare-Energien-Standard-(270)/`,
    beneficiarios: 'Empresas, autónomos, entidades públicas y particulares (solar, eólica, almacenamiento)',
    importeMaximo: 150000000,
    instrumento: 'Préstamo de inversión hasta el 100%',
    keywords: ['energia', 'solar', 'fotovoltaica', 'sostenibilidad', 'renovables', 'baterias'],
  },
  {
    code: '375',
    title: 'ERP-Förderkredit Innovation (375 / 376)',
    category: 'Innovación y Digitalización',
    url: `${KFW_BASE}/inlandsfoerderung/Unternehmen/Innovation/F%C3%B6rderprodukte/ERP-F%C3%B6rderkredit-Innovation-(375-376)/`,
    beneficiarios: 'Pymes, startups y empresas innovadoras en Alemania (I+D+i)',
    importeMaximo: 25000000,
    instrumento: 'Préstamo bonificado para I+D e innovación',
    keywords: ['innovacion', 'i+d', 'id', 'investigacion', 'desarrollo', 'tecnologia', 'ia'],
  },
];

async function fetchLiveKfwCatalog() {
  const cacheKey = 'kfw:live_catalog';
  const cached = apiCache.get(cacheKey);
  if (cached) return cached;

  const discovered = new Map();
  for (const item of CORE_KFW_PROGRAMS) {
    discovered.set(item.code, { ...item, verifiedLive: false });
  }

  await Promise.all(
    KFW_CATALOG_PAGES.map(async (page) => {
      try {
        const res = await fetchWithTimeout(page.url, {}, 8000);
        if (!res.ok) return;
        const html = await res.text();
        // Match KfW product links like /inlandsfoerderung/Unternehmen/...-(067)/
        const regex = /href="(\/inlandsfoerderung\/Unternehmen\/[^"]+\((\d{3}(?:-\d{3})?)\)[^"]*)"[^>]*>([\s\S]*?)<\/a>/gi;
        let match;
        while ((match = regex.exec(html)) !== null) {
          const href = match[1];
          const code = match[2].split('-')[0];
          const rawTitle = stripHtml(match[3]).replace(/\s+/g, ' ').trim();
          const fullUrl = href.startsWith('http') ? href : `${KFW_BASE}${href}`;

          if (discovered.has(code)) {
            const existing = discovered.get(code);
            existing.url = fullUrl;
            existing.verifiedLive = true;
            if (rawTitle && rawTitle.length > 6 && rawTitle.length < 140) {
              existing.title = rawTitle.includes(code) ? rawTitle : `${rawTitle} (${code})`;
            }
          } else {
            const slugTitle = decodeURIComponent(href.split('/').filter(Boolean).pop() || `KfW ${code}`).replace(/-/g, ' ');
            discovered.set(code, {
              code,
              title: rawTitle && rawTitle.length > 8 && rawTitle.length < 140 ? rawTitle : slugTitle,
              category: page.category,
              url: fullUrl,
              beneficiarios: 'Empresas y autónomos con actividad en Alemania (consultar condiciones KfW)',
              importeMaximo: null,
              instrumento: 'Préstamo / ayuda KfW',
              keywords: [page.category.toLowerCase(), slugTitle.toLowerCase()],
              verifiedLive: true,
            });
          }
        }
      } catch {
        // Ignore single category fetch failure
      }
    })
  );

  const list = Array.from(discovered.values());
  apiCache.set(cacheKey, list, 6 * 60 * 60 * 1000);
  return list;
}

export async function getKfwDetail(code) {
  const cleanCode = String(code).replace(/^KfW-/i, '').trim();
  const cacheKey = `kfw:detail:${cleanCode}`;
  const cached = apiCache.get(cacheKey);
  if (cached) return cached;

  const catalog = await fetchLiveKfwCatalog();
  const item = catalog.find((p) => p.code === cleanCode);
  if (!item) {
    throw new Error(`Programa KfW ${cleanCode} no encontrado`);
  }

  let liveSummary = '';
  try {
    const res = await fetchWithTimeout(item.url, {}, 9000);
    if (res.ok) {
      const html = await res.text();
      const metaDesc = html.match(/<meta\s+name="description"\s+content="([^"]+)"/i)?.[1] || '';
      const mainMatch = html.match(/<main[\s\S]*?<\/main>/i)?.[0] || html;
      liveSummary = [metaDesc, stripHtml(mainMatch).slice(0, 3500)].filter(Boolean).join('\n\n');
    }
  } catch {
    liveSummary = `Programa oficial KfW (${item.code}) en la categoría ${item.category}. Consultar ficha completa en kfw.de.`;
  }

  const detail = {
    code: item.code,
    title: item.title,
    category: item.category,
    urlOficial: item.url,
    beneficiarios: item.beneficiarios,
    importeMaximo: item.importeMaximo,
    instrumento: item.instrumento,
    descriptionText: liveSummary,
  };

  apiCache.set(cacheKey, detail, 60 * 60 * 1000);
  return detail;
}

export async function searchKfw({ query = '', limit = 8 } = {}) {
  const catalog = await fetchLiveKfwCatalog();
  const q = query
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  let matched = catalog;
  if (q) {
    const tokens = q.split(/\s+/).filter((t) => t.length >= 2);
    const filtered = catalog.filter((p) => {
      const blob = `${p.code} ${p.title} ${p.category} ${p.beneficiarios} ${(p.keywords || []).join(' ')}`
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
      return tokens.some((tok) => blob.includes(tok));
    });
    if (filtered.length > 0) matched = filtered;
  }

  const items = matched.slice(0, limit).map((p) => ({
    uid: `kfw:${p.code}`,
    source: 'kfw',
    sourceLabel: 'Alemania · KfW',
    officialId: `KfW ${p.code}`,
    rawId: p.code,
    title: p.title,
    organo: 'KfW Bankengruppe (Alemania)',
    ambito: 'INTERNACIONAL',
    programa: p.category,
    tipoAccion: p.instrumento,
    instrumentos: [p.instrumento],
    beneficiarios: p.beneficiarios,
    beneficiariosArray: ['PYME', 'Empresa', 'Autónomo (Alemania)'],
    regiones: ['Alemania'],
    sectores: [p.category],
    presupuestoTotal: null,
    importeMaximo: p.importeMaximo || null,
    moneda: 'EUR',
    porcentajeAyuda: 'Hasta 100% financiación bonificada (consultar condiciones)',
    fechaPublicacion: null,
    fechaInicio: null,
    fechaCierre: null,
    textoPlazoFin: 'Convocatoria permanente (abierta todo el año vía banco comercial)',
    estado: 'abierta',
    exigeConsorcio: false,
    exigeCofinanciacion: false,
    pymeCoordinadora: null,
    urlOficial: p.url,
  }));

  return {
    source: 'kfw',
    totalAvailable: matched.length,
    items,
  };
}
