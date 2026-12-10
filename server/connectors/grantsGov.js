import { apiCache, fetchWithTimeout, stripHtml } from '../utils/cache.js';

const GRANTS_GOV_SEARCH = 'https://api.grants.gov/v1/api/search2';
const GRANTS_GOV_DETAIL = 'https://api.grants.gov/v1/api/fetchOpportunity';

function parseUsDate(mmddyyyy) {
  if (!mmddyyyy) return null;
  const m = String(mmddyyyy).match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (m) return `${m[3]}-${m[1]}-${m[2]}`;
  if (/^\d{4}-\d{2}-\d{2}/.test(String(mmddyyyy))) return String(mmddyyyy).slice(0, 10);
  return null;
}

export async function getGrantsGovDetail(opportunityId) {
  const cleanId = String(opportunityId).trim();
  const cacheKey = `grantsgov:detail:${cleanId}`;
  const cached = apiCache.get(cacheKey);
  if (cached) return cached;

  const res = await fetchWithTimeout(
    GRANTS_GOV_DETAIL,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ opportunityId: Number(cleanId) || cleanId }),
    },
    10000
  );

  if (!res.ok) {
    throw new Error(`Grants.gov detalle HTTP ${res.status}`);
  }
  const payload = await res.json();
  const d = payload.data || {};
  const syn = d.synopsis || {};

  const applicantTypes = (syn.applicantTypes || []).map((a) => a.description).filter(Boolean);
  const instruments = (syn.fundingInstruments || []).map((i) => i.description).filter(Boolean);
  const categories = (syn.fundingActivityCategories || []).map((c) => c.description).filter(Boolean);

  const normalized = {
    id: String(d.id || cleanId),
    opportunityNumber: d.opportunityNumber || cleanId,
    title: d.opportunityTitle || 'Sin título',
    agency: syn.agencyDetails?.agencyName || d.owningAgencyCode || 'US Federal Agency',
    topAgency: syn.topAgencyDetails?.agencyName || '',
    awardCeiling: syn.awardCeiling && Number(syn.awardCeiling) > 0 ? Number(syn.awardCeiling) : null,
    awardFloor: syn.awardFloor && Number(syn.awardFloor) > 0 ? Number(syn.awardFloor) : null,
    estimatedFunding: syn.estimatedFunding && Number(syn.estimatedFunding) > 0 ? Number(syn.estimatedFunding) : null,
    costSharing: syn.costSharing === true || String(syn.costSharing).toLowerCase() === 'yes',
    applicantTypes,
    applicantEligibilityDesc: stripHtml(syn.applicantEligibilityDesc || ''),
    synopsisDesc: stripHtml(syn.synopsisDesc || ''),
    instruments,
    categories,
    postingDate: parseUsDate(syn.postingDateStr || syn.postingDate),
    responseDate: parseUsDate(syn.responseDateStr || syn.responseDate || d.originalDueDate),
    urlOficial: `https://www.grants.gov/search-results-detail/${d.id || cleanId}`,
    contactEmail: syn.agencyContactEmail || null,
  };

  apiCache.set(cacheKey, normalized, 20 * 60 * 1000);
  return normalized;
}

export async function searchGrantsGov({ query = '', onlyOpen = true, limit = 10 } = {}) {
  const cleanQuery = query.trim();
  const cacheKey = `grantsgov:search:${cleanQuery}:${onlyOpen}:${limit}`;
  const cached = apiCache.get(cacheKey);
  if (cached) return cached;

  const body = {
    rows: Math.min(Math.max(limit, 5), 20),
    oppStatuses: onlyOpen ? 'forecasted|posted' : 'forecasted|posted|closed',
    keyword: cleanQuery || 'innovation',
  };

  const res = await fetchWithTimeout(
    GRANTS_GOV_SEARCH,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
    },
    10000
  );

  if (!res.ok) {
    throw new Error(`Grants.gov búsqueda HTTP ${res.status}`);
  }
  const payload = await res.json();
  const hits = payload?.data?.oppHits || [];

  const items = hits.slice(0, limit).map((hit) => {
    const estado =
      hit.oppStatus === 'posted' ? 'abierta' : hit.oppStatus === 'forecasted' ? 'proxima' : 'cerrada';
    return {
      uid: `grantsgov:${hit.id}`,
      source: 'grantsgov',
      sourceLabel: 'EE. UU. · Grants.gov',
      officialId: hit.number || `GRANTS-${hit.id}`,
      rawId: String(hit.id),
      title: hit.title || 'Sin título',
      organo: (hit.agency || hit.agencyCode || 'US Federal Agency').trim(),
      ambito: 'INTERNACIONAL',
      programa: `Grants.gov (${hit.agencyCode || 'Federal'})`,
      tipoAccion: hit.docType || 'Grant',
      instrumentos: ['Federal Grant'],
      beneficiarios: 'Entidades elegibles según convocatoria federal (verificar elegibilidad internacional en bases)',
      beneficiariosArray: ['Entidades elegibles Grants.gov'],
      regiones: ['Estados Unidos (algunas convocatorias abiertas a socios internacionales)'],
      sectores: [],
      presupuestoTotal: null,
      importeMaximo: null,
      moneda: 'USD',
      porcentajeAyuda: 'no disponible',
      fechaPublicacion: parseUsDate(hit.openDate),
      fechaInicio: parseUsDate(hit.openDate),
      fechaCierre: parseUsDate(hit.closeDate),
      estado,
      exigeConsorcio: false,
      exigeCofinanciacion: null,
      pymeCoordinadora: null,
      urlOficial: `https://www.grants.gov/search-results-detail/${hit.id}`,
    };
  });

  // Enrich top 4 items with ceiling/eligibility in parallel
  await Promise.all(
    items.slice(0, 4).map(async (item) => {
      try {
        const det = await getGrantsGovDetail(item.rawId);
        if (det.awardCeiling) item.importeMaximo = det.awardCeiling;
        if (det.estimatedFunding) item.presupuestoTotal = det.estimatedFunding;
        if (det.applicantTypes.length) item.beneficiarios = det.applicantTypes.slice(0, 4).join('; ');
        item.exigeCofinanciacion = det.costSharing;
      } catch {
        // Keep base summary fields
      }
    })
  );

  const result = {
    source: 'grantsgov',
    totalAvailable: payload?.data?.hitCount || items.length,
    items,
  };
  apiCache.set(cacheKey, result, 10 * 60 * 1000);
  return result;
}
