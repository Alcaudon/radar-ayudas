import { apiCache, fetchWithTimeout } from '../utils/cache.js';

const BDNS_BASE = 'https://www.infosubvenciones.es/bdnstrans/api';

// Official BDNS region mapping (Comunidad Autónoma -> NUTS prefix / keywords)
const CCAA_MATCHERS = {
  'andalucia': ['andaluc', 'es61'],
  'aragon': ['arag', 'es24'],
  'asturias': ['asturias', 'es12'],
  'illes balears': ['balears', 'baleares', 'es53'],
  'canarias': ['canarias', 'es70'],
  'cantabria': ['cantabria', 'es13'],
  'castilla y leon': ['castilla y le', 'es41'],
  'castilla-la mancha': ['castilla-la mancha', 'castilla la mancha', 'es42'],
  'cataluna': ['catalu', 'catalunya', 'es51'],
  'comunitat valenciana': ['valencia', 'valenciana', 'es52'],
  'extremadura': ['extremadura', 'es43'],
  'galicia': ['galicia', 'es11'],
  'comunidad de madrid': ['madrid', 'es30'],
  'region de murcia': ['murcia', 'es62'],
  'navarra': ['navarra', 'es22'],
  'pais vasco': ['vasco', 'euskadi', 'es21'],
  'la rioja': ['rioja', 'es23'],
  'ceuta': ['ceuta', 'es63'],
  'melilla': ['melilla', 'es64'],
};

function formatDateISO(dateStr) {
  if (!dateStr) return null;
  if (/^\d{4}-\d{2}-\d{2}/.test(dateStr)) return dateStr.slice(0, 10);
  const m = String(dateStr).match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  return null;
}

function formatDateBDNSParam(date) {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export async function getBdnsDetail(numConv) {
  const cleanId = String(numConv).replace(/^BDNS-/i, '').trim();
  const cacheKey = `bdns:detail:${cleanId}`;
  const cached = apiCache.get(cacheKey);
  if (cached) return cached;

  const url = `${BDNS_BASE}/convocatorias?numConv=${encodeURIComponent(cleanId)}&vpd=GE`;
  const res = await fetchWithTimeout(url, { headers: { Accept: 'application/json' } }, 10000);
  if (!res.ok) {
    throw new Error(`BDNS detalle HTTP ${res.status}`);
  }
  const data = await res.json();
  apiCache.set(cacheKey, data, 15 * 60 * 1000);
  return data;
}

function normalizeBdnsItem(summary, detail) {
  const num = String(detail?.codigoBDNS || summary?.numeroConvocatoria || '');
  const organoObj = detail?.organo || {};
  const nivel1 = organoObj.nivel1 || summary?.nivel1 || 'no disponible';
  const nivel2 = organoObj.nivel2 || summary?.nivel2 || '';
  const nivel3 = organoObj.nivel3 || summary?.nivel3 || '';
  const organoTexto = [nivel3, nivel2].filter(Boolean).join(' · ') || nivel1;

  const fechaInicio = formatDateISO(detail?.fechaInicioSolicitud) || null;
  const fechaCierre = formatDateISO(detail?.fechaFinSolicitud) || null;
  const today = new Date().toISOString().slice(0, 10);

  let estado = 'no disponible';
  if (detail) {
    if (detail.abierto === true) {
      estado = 'abierta';
    } else if (fechaCierre && fechaCierre < today) {
      estado = 'cerrada';
    } else if (fechaInicio && fechaInicio > today) {
      estado = 'proxima';
    } else if (detail.abierto === false && !fechaCierre) {
      // Often published recently awaiting official extract publication (textInicio: "al día siguiente...")
      const textIni = String(detail.textInicio || '').toLowerCase();
      if (textIni.includes('siguiente') || textIni.includes('publicaci') || textIni.includes('extracto')) {
        estado = 'proxima';
      } else {
        estado = 'cerrada';
      }
    } else {
      estado = 'cerrada';
    }
  }

  const beneficiariosList = (detail?.tiposBeneficiarios || [])
    .map((b) => b.descripcion)
    .filter(Boolean);
  const regionesList = (detail?.regiones || []).map((r) => r.descripcion).filter(Boolean);
  const instrumentosList = (detail?.instrumentos || []).map((i) => i.descripcion?.trim()).filter(Boolean);
  const sectoresList = (detail?.sectores || []).map((s) => s.descripcion).filter(Boolean);
  const fondosList = (detail?.fondos || []).map((f) => f.descripcion).filter(Boolean);

  return {
    uid: `bdns:${num}`,
    source: 'bdns',
    sourceLabel: 'España · BDNS',
    officialId: `BDNS ${num}`,
    rawId: num,
    title: detail?.descripcion || summary?.descripcion || 'Sin título',
    organo: organoTexto,
    ambito: nivel1,
    programa: detail?.descripcionFinalidad || (detail?.mrr ? 'PRTR / NextGenerationEU' : 'Subvención BDNS'),
    tipoAccion: detail?.tipoConvocatoria || 'no disponible',
    instrumentos: instrumentosList,
    beneficiarios: beneficiariosList.length ? beneficiariosList.join('; ') : 'no disponible',
    beneficiariosArray: beneficiariosList,
    regiones: regionesList,
    sectores: sectoresList,
    fondos: fondosList,
    presupuestoTotal: typeof detail?.presupuestoTotal === 'number' ? detail.presupuestoTotal : null,
    importeMaximo: typeof detail?.presupuestoTotal === 'number' ? detail.presupuestoTotal : null,
    moneda: 'EUR',
    porcentajeAyuda: 'no disponible',
    fechaPublicacion: formatDateISO(detail?.fechaRecepcion || summary?.fechaRecepcion),
    fechaInicio,
    fechaCierre,
    textoPlazoInicio: detail?.textInicio || null,
    textoPlazoFin: detail?.textFin || null,
    estado,
    exigeConsorcio: false,
    exigeCofinanciacion: null,
    pymeCoordinadora: null,
    mrr: Boolean(detail?.mrr || summary?.mrr),
    ayudaEstado: detail?.ayudaEstado || null,
    sedeElectronica: detail?.sedeElectronica || null,
    urlOficial: `https://www.infosubvenciones.es/bdnstrans/GE/es/convocatorias/${num}`,
    urlBasesReguladoras: detail?.urlBasesReguladoras || null,
    descripcionBases: detail?.descripcionBasesReguladoras || null,
    documentos: (detail?.documentos || []).map((doc) => ({
      id: doc.id,
      nombre: doc.nombreFic || doc.descripcion || 'Documento adjunto',
      descripcion: doc.descripcion || '',
      url: doc.id
        ? `https://www.infosubvenciones.es/bdnstrans/api/convocatorias/documentos?idDocumento=${doc.id}&vpd=GE`
        : null,
    })),
    rawDetailAvailable: Boolean(detail),
  };
}

async function mapWithConcurrency(items, limit, fn) {
  const results = new Array(items.length);
  let idx = 0;
  async function worker() {
    while (idx < items.length) {
      const current = idx++;
      try {
        results[current] = await fn(items[current], current);
      } catch {
        results[current] = null;
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

export async function searchBdns({
  query = '',
  ambito = 'todos',
  windowDays = 90,
  onlyOpen = true,
  limit = 18,
  comunidadAutonoma = '',
} = {}) {
  const cleanQuery = query.trim();
  const cacheKey = `bdns:search:${cleanQuery}:${ambito}:${windowDays}:${onlyOpen}:${limit}`;
  const cached = apiCache.get(cacheKey);
  if (cached) return cached;

  // Query recent calls (last 180 days) so we maximize the probability of open/upcoming calls
  const since = new Date();
  since.setDate(since.getDate() - 180);

  const params = new URLSearchParams({
    page: '0',
    pageSize: String(Math.min(Math.max(limit * 2, 24), 45)),
    vpd: 'GE',
    fechaDesde: formatDateBDNSParam(since),
  });

  if (cleanQuery) {
    params.set('descripcion', cleanQuery);
    params.set('descripcionTipoBusqueda', '1');
  }

  const url = `${BDNS_BASE}/convocatorias/busqueda?${params.toString()}`;
  const res = await fetchWithTimeout(url, { headers: { Accept: 'application/json' } }, 12000);
  if (!res.ok) {
    throw new Error(`BDNS búsqueda HTTP ${res.status}`);
  }
  const payload = await res.json();
  let rawItems = payload.content || [];

  // Pre-filter by administration scope if requested
  if (ambito && ambito !== 'todos') {
    const up = ambito.toUpperCase();
    rawItems = rawItems.filter((item) => String(item.nivel1 || '').toUpperCase().includes(up));
  }

  // Enrich top candidates in parallel to get real open status, deadlines, budget, beneficiaries & links
  const candidates = rawItems.slice(0, Math.min(rawItems.length, 28));
  const enriched = await mapWithConcurrency(candidates, 6, async (item) => {
    try {
      const detail = await getBdnsDetail(item.numeroConvocatoria);
      return normalizeBdnsItem(item, detail);
    } catch {
      return normalizeBdnsItem(item, null);
    }
  });

  const today = new Date();
  const todayISO = today.toISOString().slice(0, 10);
  const horizonDate = new Date(today);
  horizonDate.setDate(horizonDate.getDate() + Number(windowDays || 90));
  const horizonISO = horizonDate.toISOString().slice(0, 10);

  let items = enriched.filter(Boolean);

  if (onlyOpen) {
    items = items.filter((g) => {
      if (g.estado === 'abierta') return true;
      if (g.estado === 'proxima') {
        if (!g.fechaInicio) return true;
        return g.fechaInicio <= horizonISO;
      }
      if (g.fechaCierre && g.fechaCierre >= todayISO) return true;
      return false;
    });
  }

  // Optional soft boost/note if CCAA matches (we don't hard-drop national calls!)
  if (comunidadAutonoma) {
    const norm = comunidadAutonoma
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    const tokens = CCAA_MATCHERS[norm] || [norm];
    items.forEach((g) => {
      const regionBlob = `${g.organo} ${g.regiones.join(' ')}`
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
      g.regionMatchesProfile =
        String(g.ambito).toUpperCase().includes('ESTATAL') ||
        regionBlob.includes('es - espa') ||
        tokens.some((t) => regionBlob.includes(t));
    });
  }

  const result = {
    source: 'bdns',
    totalAvailable: payload.totalElements || items.length,
    items: items.slice(0, limit),
  };
  apiCache.set(cacheKey, result, 6 * 60 * 1000);
  return result;
}
