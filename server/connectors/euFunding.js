import { apiCache, fetchWithTimeout, stripHtml } from '../utils/cache.js';

const EU_SEARCH_URL = 'https://api.tech.ec.europa.eu/search-api/prod/rest/search';
const EU_TOPIC_DETAIL_BASE =
  'https://ec.europa.eu/info/funding-tenders/opportunities/data/topicDetails';
const EU_PORTAL_TOPIC_BASE =
  'https://ec.europa.eu/info/funding-tenders/opportunities/portal/screen/opportunities/topic-details';

export const EU_PROGRAMMES = {
  '43108390': { key: 'horizon', label: 'Horizonte Europa' },
  '43152860': { key: 'digital', label: 'Europa Digital' },
  '43252405': { key: 'life', label: 'LIFE (Medio Ambiente y Clima)' },
  '43353764': { key: 'erasmus', label: 'Erasmus+' },
  '43332642': { key: 'eu4health', label: 'EU4Health' },
  '43251567': { key: 'cef', label: 'Connecting Europe Facility (CEF)' },
  '43251814': { key: 'creative', label: 'Europa Creativa' },
  '43252476': { key: 'cerv', label: 'CERV (Ciudadanía y Derechos)' },
  '43252368': { key: 'singlemarket', label: 'Mercado Único (SMP)' },
  '43298916': { key: 'innovfund', label: 'Innovation Fund' },
};

const PROGRAMME_KEY_TO_ID = Object.fromEntries(
  Object.entries(EU_PROGRAMMES).map(([id, info]) => [info.key, id])
);

const STATUS_MAP = {
  '31094501': 'proxima',
  '31094502': 'abierta',
  '31094503': 'cerrada',
};

function firstVal(arr, fallback = null) {
  if (!Array.isArray(arr) || arr.length === 0) return fallback;
  return arr[0];
}

function parseEuDate(val) {
  if (!val) return null;
  if (typeof val === 'number' || /^\d{12,13}$/.test(String(val))) {
    const d = new Date(Number(val));
    if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  }
  const s = String(val);
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const d = new Date(s);
  if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  return null;
}

function detectActionShort(typesOfAction = '') {
  const s = String(typesOfAction).toUpperCase();
  if (s.includes('HORIZON-RIA') || s.includes('RESEARCH AND INNOVATION')) return 'RIA';
  if (s.includes('HORIZON-IA') || (s.includes('INNOVATION ACTION') && !s.includes('RESEARCH'))) return 'IA';
  if (s.includes('CSA') || s.includes('COORDINATION AND SUPPORT')) return 'CSA';
  if (s.includes('MSCA') || s.includes('MARIE')) return 'MSCA';
  if (s.includes('ERC')) return 'ERC';
  if (s.includes('EIC')) return 'EIC';
  if (s.includes('COFUND')) return 'COFUND';
  if (s.includes('PCP') || s.includes('PPI')) return 'PCP/PPI';
  if (s.includes('LUMP SUM') || s.includes('SIMPLE GRANTS')) return 'Grant';
  return typesOfAction || 'no disponible';
}

function extractBudgetFromDetail(topicDetails) {
  try {
    const budgetMap = topicDetails?.budgetOverviewJSONItem?.budgetTopicActionMap;
    if (!budgetMap || typeof budgetMap !== 'object') {
      return { totalBudget: null, minContrib: null, maxContrib: null, expectedGrants: null };
    }
    let totalBudget = 0;
    let minContrib = null;
    let maxContrib = null;
    let expectedGrants = null;

    for (const entries of Object.values(budgetMap)) {
      if (!Array.isArray(entries)) continue;
      for (const entry of entries) {
        if (entry.budgetYearMap && typeof entry.budgetYearMap === 'object') {
          for (const val of Object.values(entry.budgetYearMap)) {
            const num = Number(val);
            if (!Number.isNaN(num) && num > 0) totalBudget += num;
          }
        }
        if (entry.minContribution) {
          const n = Number(entry.minContribution);
          if (!Number.isNaN(n) && n > 0) minContrib = minContrib === null ? n : Math.min(minContrib, n);
        }
        if (entry.maxContribution) {
          const n = Number(entry.maxContribution);
          if (!Number.isNaN(n) && n > 0) maxContrib = maxContrib === null ? n : Math.max(maxContrib, n);
        }
        if (entry.expectedGrants) {
          expectedGrants = entry.expectedGrants;
        }
      }
    }
    return {
      totalBudget: totalBudget > 0 ? totalBudget : null,
      minContrib,
      maxContrib,
      expectedGrants,
    };
  } catch {
    return { totalBudget: null, minContrib: null, maxContrib: null, expectedGrants: null };
  }
}

export async function getEuTopicDetail(identifier) {
  const cleanId = String(identifier).trim();
  const slug = cleanId.toLowerCase();
  const cacheKey = `eu:detail:${slug}`;
  const cached = apiCache.get(cacheKey);
  if (cached) return cached;

  const url = `${EU_TOPIC_DETAIL_BASE}/${encodeURIComponent(slug)}.json`;
  const res = await fetchWithTimeout(url, { headers: { Accept: 'application/json' } }, 10000);
  if (!res.ok) {
    throw new Error(`EU Funding & Tenders detalle HTTP ${res.status}`);
  }
  const raw = await res.json();
  const td = raw.TopicDetails || raw;
  const budget = extractBudgetFromDetail(td);
  const conditionsText = stripHtml(td.conditions || '');
  const descriptionText = stripHtml(td.description || '');
  const combinedLower = `${conditionsText} ${descriptionText}`.toLowerCase();

  const exigeConsorcio =
    combinedLower.includes('consortium') ||
    combinedLower.includes('at least three independent legal entities') ||
    combinedLower.includes('minimum of three') ||
    combinedLower.includes('3 independent legal entities') ||
    ['RIA', 'IA'].includes(detectActionShort(td.actions?.[0]?.types?.[0]?.typeOfAction || ''));

  const pymeCoordinadora =
    td.sme === true ||
    combinedLower.includes('sme') ||
    !combinedLower.includes('only research organisations');

  // Detect funding rate hint from action type or text
  let porcentajeAyuda = 'no disponible';
  const actionStr = td.actions?.[0]?.types?.[0]?.typeOfAction || '';
  const rateMatch = combinedLower.match(/funding rate[^.\n]{0,60}?(\d{2,3}\s*%)/);
  if (rateMatch) {
    porcentajeAyuda = rateMatch[1];
  } else if (actionStr.toUpperCase().includes('RIA') || actionStr.toUpperCase().includes('CSA')) {
    porcentajeAyuda = '100% (típico RIA/CSA; confirmar en bases)';
  } else if (actionStr.toUpperCase().includes('INNOVATION ACTION')) {
    porcentajeAyuda = '70% empresas / 100% sin ánimo de lucro (típico IA; confirmar en bases)';
  } else if (String(td.frameworkProgramme?.abbreviation || '').toUpperCase() === 'DIGITAL') {
    porcentajeAyuda = '50% - 75% (típico Europa Digital; confirmar en bases)';
  } else if (String(td.frameworkProgramme?.abbreviation || '').toUpperCase() === 'LIFE') {
    porcentajeAyuda = '60% - 75% (típico LIFE; confirmar en bases)';
  }

  const normalized = {
    identifier: td.identifier || cleanId,
    title: td.title || cleanId,
    callIdentifier: td.callIdentifier || null,
    callTitle: td.callTitle || null,
    frameworkProgramme: td.frameworkProgramme?.description || td.frameworkProgramme?.abbreviation || 'Unión Europea',
    programmeAbbr: td.frameworkProgramme?.abbreviation || '',
    sme: Boolean(td.sme),
    allowPartnerSearch: Boolean(td.allowPartnerSearch),
    keywords: td.keywords || [],
    tags: td.tags || [],
    budget,
    exigeConsorcio,
    pymeCoordinadora,
    porcentajeAyuda,
    descriptionText: descriptionText.slice(0, 6000),
    conditionsText: conditionsText.slice(0, 6000),
    urlOficial: `${EU_PORTAL_TOPIC_BASE}/${slug}`,
    actions: td.actions || [],
  };

  apiCache.set(cacheKey, normalized, 20 * 60 * 1000);
  return normalized;
}

export async function searchEuFunding({
  query = '',
  programme = 'todos',
  windowDays = 90,
  onlyOpen = true,
  limit = 16,
} = {}) {
  const cleanQuery = query.trim() || '***';
  const cacheKey = `eu:search:${cleanQuery}:${programme}:${windowDays}:${onlyOpen}:${limit}`;
  const cached = apiCache.get(cacheKey);
  if (cached) return cached;

  const statuses = onlyOpen ? ['31094502', '31094501'] : ['31094502', '31094501', '31094503'];
  const must = [
    { terms: { type: ['1', '2', '8'] } },
    { terms: { status: statuses } },
  ];

  if (programme && programme !== 'todos' && PROGRAMME_KEY_TO_ID[programme]) {
    must.push({ terms: { frameworkProgramme: [PROGRAMME_KEY_TO_ID[programme]] } });
  }

  const boundary = '----RadarAyudasEUBoundary9x8k7';
  const queryJson = JSON.stringify({ bool: { must } });
  const languagesJson = JSON.stringify(['en']);
  const formBody =
    `--${boundary}\r\n` +
    `Content-Disposition: form-data; name="query"\r\n` +
    `Content-Type: application/json\r\n\r\n` +
    `${queryJson}\r\n` +
    `--${boundary}\r\n` +
    `Content-Disposition: form-data; name="languages"\r\n` +
    `Content-Type: application/json\r\n\r\n` +
    `${languagesJson}\r\n` +
    `--${boundary}--\r\n`;

  const params = new URLSearchParams({
    apiKey: 'SEDIA',
    text: cleanQuery,
    pageSize: String(Math.min(Math.max(limit * 2, 20), 40)),
    pageNumber: '1',
  });

  if (cleanQuery === '***') {
    params.set('sortField', 'startDate');
    params.set('sortOrder', 'DESC');
  }

  const res = await fetchWithTimeout(
    `${EU_SEARCH_URL}?${params.toString()}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
        Accept: 'application/json',
      },
      body: formBody,
    },
    12000
  );

  if (!res.ok) {
    throw new Error(`EU Funding & Tenders búsqueda HTTP ${res.status}`);
  }

  const data = await res.json();
  const rawResults = data.results || [];
  const todayISO = new Date().toISOString().slice(0, 10);
  const horizonDate = new Date();
  horizonDate.setDate(horizonDate.getDate() + Number(windowDays || 90));
  const horizonISO = horizonDate.toISOString().slice(0, 10);

  const seen = new Set();
  const normalized = [];

  for (const r of rawResults) {
    const m = r.metadata || {};
    const identifier = firstVal(m.identifier) || r.reference;
    if (!identifier || seen.has(identifier)) continue;
    seen.add(identifier);

    const statusCode = firstVal(m.status);
    let estado = STATUS_MAP[statusCode] || 'no disponible';
    const fechaInicio = parseEuDate(firstVal(m.startDate));
    const deadlines = Array.isArray(m.deadlineDate) ? m.deadlineDate.map(parseEuDate).filter(Boolean).sort() : [];
    // Choose the next future deadline if multi-cut-off, otherwise latest
    const futureDeadlines = deadlines.filter((d) => d >= todayISO);
    const fechaCierre = futureDeadlines[0] || deadlines[deadlines.length - 1] || null;

    if (onlyOpen) {
      if (fechaCierre && fechaCierre < todayISO) continue;
      if (estado === 'cerrada') continue;
      if (estado === 'proxima' && fechaInicio && fechaInicio > horizonISO) continue;
    }

    const fpId = firstVal(m.frameworkProgramme);
    const progInfo = EU_PROGRAMMES[fpId];
    const typesRaw = firstVal(m.typesOfAction, '');
    const actionShort = detectActionShort(typesRaw);

    const exigeConsorcio =
      ['RIA', 'IA', 'COFUND'].includes(actionShort) ||
      String(typesRaw).toLowerCase().includes('research and innovation') ||
      String(typesRaw).toLowerCase().includes('innovation action');

    const pymeCoordinadora =
      ['RIA', 'IA', 'EIC', 'CSA', 'Grant'].includes(actionShort) ||
      !String(typesRaw).toUpperCase().includes('ERC');

    let porcentajeAyuda = 'no disponible';
    if (actionShort === 'RIA' || actionShort === 'CSA') porcentajeAyuda = '100% (RIA/CSA)';
    else if (actionShort === 'IA') porcentajeAyuda = '70% empresas / 100% sin ánimo lucro';
    else if (progInfo?.key === 'digital') porcentajeAyuda = '50% - 75% (Europa Digital)';
    else if (progInfo?.key === 'life') porcentajeAyuda = '60% - 75% (LIFE)';

    normalized.push({
      uid: `eu:${identifier}`,
      source: 'eu',
      sourceLabel: 'UE · Funding & Tenders',
      officialId: identifier,
      rawId: identifier,
      title: firstVal(m.title) || r.summary || identifier,
      organo: progInfo ? `Comisión Europea · ${progInfo.label}` : 'Comisión Europea',
      ambito: 'EUROPEA',
      programa: progInfo?.label || firstVal(m.callIdentifier) || 'Programa UE',
      programaKey: progInfo?.key || 'otros',
      tipoAccion: actionShort,
      tipoAccionCompleto: typesRaw || 'no disponible',
      instrumentos: typesRaw ? [typesRaw] : [],
      beneficiarios: exigeConsorcio
        ? 'Consorcio europeo (pymes, empresas, universidades, centros I+D, entidades públicas)'
        : 'Entidades legales elegibles de la UE y países asociados (pymes, centros, organizaciones)',
      beneficiariosArray: ['PYME', 'Empresa', 'Universidad', 'Centro de investigación', 'Entidad pública'],
      regiones: ['Unión Europea y países asociados'],
      sectores: Array.isArray(m.keywords) ? m.keywords.slice(0, 6) : [],
      presupuestoTotal: null,
      importeMaximo: null,
      moneda: 'EUR',
      porcentajeAyuda,
      fechaPublicacion: fechaInicio,
      fechaInicio,
      fechaCierre,
      estado,
      exigeConsorcio,
      exigeCofinanciacion: actionShort === 'IA' || progInfo?.key === 'digital' || progInfo?.key === 'life',
      pymeCoordinadora,
      urlOficial: `${EU_PORTAL_TOPIC_BASE}/${encodeURIComponent(identifier.toLowerCase())}`,
      callIdentifier: firstVal(m.callIdentifier) || null,
    });

    if (normalized.length >= limit) break;
  }

  // Enrich top 6 EU topics with exact budget figures from topicDetails JSON in parallel
  const topToEnrich = normalized.slice(0, 6);
  await Promise.all(
    topToEnrich.map(async (item) => {
      try {
        const det = await getEuTopicDetail(item.rawId);
        if (det.budget?.maxContrib) item.importeMaximo = det.budget.maxContrib;
        else if (det.budget?.totalBudget) item.importeMaximo = det.budget.totalBudget;
        if (det.budget?.totalBudget) item.presupuestoTotal = det.budget.totalBudget;
        if (det.porcentajeAyuda && det.porcentajeAyuda !== 'no disponible') {
          item.porcentajeAyuda = det.porcentajeAyuda;
        }
        item.exigeConsorcio = det.exigeConsorcio;
        item.pymeCoordinadora = det.pymeCoordinadora;
        item.smeFocused = det.sme;
      } catch {
        // Leave metadata values as-is if topicDetails JSON is unavailable
      }
    })
  );

  const result = {
    source: 'eu',
    totalAvailable: data.totalResults || normalized.length,
    items: normalized,
  };
  apiCache.set(cacheKey, result, 10 * 60 * 1000);
  return result;
}
