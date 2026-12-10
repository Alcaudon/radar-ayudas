export const CCAA_LIST = [
  'Andalucía',
  'Aragón',
  'Asturias',
  'Illes Balears',
  'Canarias',
  'Cantabria',
  'Castilla y León',
  'Castilla-La Mancha',
  'Cataluña',
  'Comunitat Valenciana',
  'Extremadura',
  'Galicia',
  'Comunidad de Madrid',
  'Región de Murcia',
  'Navarra',
  'País Vasco',
  'La Rioja',
  'Ceuta',
  'Melilla',
];

export const ORG_TYPES = [
  { value: 'pyme', label: 'PYME' },
  { value: 'startup', label: 'Startup / Base tecnológica' },
  { value: 'autonomo', label: 'Autónomo / Profesional' },
  { value: 'gran_empresa', label: 'Gran empresa' },
  { value: 'universidad', label: 'Universidad / Centro de investigación' },
  { value: 'asociacion', label: 'Asociación / Fundación / ONG' },
  { value: 'ayuntamiento', label: 'Ayuntamiento / Entidad pública' },
];

export const PROJECT_TYPES = [
  { id: 'digitalizacion', label: 'Digitalización' },
  { id: 'id', label: 'I+D+i' },
  { id: 'ia_datos', label: 'IA y Datos' },
  { id: 'contratacion', label: 'Contratación y Empleo' },
  { id: 'internacionalizacion', label: 'Internacionalización' },
  { id: 'formacion', label: 'Formación y Talento' },
  { id: 'sostenibilidad', label: 'Sostenibilidad y Energía' },
  { id: 'infraestructuras', label: 'Equipamiento e Inversión' },
];

export const PROFILE_PRESETS = [
  {
    label: 'PYME Tecnológica (Madrid)',
    data: {
      nombre: 'TechPymes Iberia S.L.',
      tipo: 'pyme',
      comunidadAutonoma: 'Comunidad de Madrid',
      provincia: 'Madrid',
      sector: 'Desarrollo de software e inteligencia artificial',
      cnae: '6201 - Actividades de programación informática',
      empleados: 22,
      facturacionAnual: '1.600.000 €',
      proyectos: ['digitalizacion', 'id', 'ia_datos', 'contratacion'],
      palabrasClave: 'inteligencia artificial, digitalización, ciberseguridad, cloud',
      capacidadCofinanciacion: '30% (hasta 180.000 €)',
      consorcioEuropeo: 'si_socio',
    },
  },
  {
    label: 'Startup Clima / Energía (Cataluña)',
    data: {
      nombre: 'GreenGrid Lab S.L.',
      tipo: 'startup',
      comunidadAutonoma: 'Cataluña',
      provincia: 'Barcelona',
      sector: 'Energías renovables y eficiencia energética',
      cnae: '7219 - Otra investigación y desarrollo experimental',
      empleados: 9,
      facturacionAnual: '380.000 €',
      proyectos: ['sostenibilidad', 'id', 'internacionalizacion'],
      palabrasClave: 'energía, clima, descarbonización, innovación, economía circular',
      capacidadCofinanciacion: '25% (hasta 80.000 €)',
      consorcioEuropeo: 'si_coordinador',
    },
  },
  {
    label: 'Universidad / Grupo I+D (Andalucía)',
    data: {
      nombre: 'Grupo de Investigación en Datos y Salud',
      tipo: 'universidad',
      comunidadAutonoma: 'Andalucía',
      provincia: 'Sevilla',
      sector: 'Investigación científica y educación superior',
      cnae: '8543 - Educación universitaria',
      empleados: 45,
      facturacionAnual: 'Entidad pública / investigación',
      proyectos: ['id', 'ia_datos', 'formacion'],
      palabrasClave: 'research, health, artificial intelligence, horizon, erasmus',
      capacidadCofinanciacion: '100% financiación pública preferida',
      consorcioEuropeo: 'si_coordinador',
    },
  },
  {
    label: 'Autónomo / Microempresa (Valencia)',
    data: {
      nombre: 'Estudio Digital Levante',
      tipo: 'autonomo',
      comunidadAutonoma: 'Comunitat Valenciana',
      provincia: 'Valencia',
      sector: 'Comercio y servicios digitales',
      cnae: '7311 - Agencias de publicidad y servicios digitales',
      empleados: 2,
      facturacionAnual: '110.000 €',
      proyectos: ['digitalizacion', 'contratacion', 'formacion'],
      palabrasClave: 'digitalización, autónomos, empleo, comercio, formación',
      capacidadCofinanciacion: '20% (hasta 15.000 €)',
      consorcioEuropeo: 'no',
    },
  },
];

async function apiFetch(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Error HTTP ${res.status}`);
  }
  return data;
}

export const api = {
  health: () => apiFetch('/api/health'),
  getProfile: () => apiFetch('/api/profile'),
  saveProfile: (profile) =>
    apiFetch('/api/profile', { method: 'PUT', body: JSON.stringify(profile) }),
  searchGrants: (payload) =>
    apiFetch('/api/search', { method: 'POST', body: JSON.stringify(payload) }),
  getGrantDetail: (grant, profileOverride) =>
    apiFetch('/api/grant/detail', {
      method: 'POST',
      body: JSON.stringify({ grant, profileOverride }),
    }),
  runAiVerify: (payload) =>
    apiFetch('/api/grant/ai-verify', { method: 'POST', body: JSON.stringify(payload) }),
  saveChecklist: (uid, checkedMap) =>
    apiFetch(`/api/checklists/${encodeURIComponent(uid)}`, {
      method: 'PUT',
      body: JSON.stringify({ checkedMap }),
    }),
  getSaved: () => apiFetch('/api/saved'),
  saveGrant: (grant) =>
    apiFetch('/api/saved/grants', { method: 'POST', body: JSON.stringify({ grant }) }),
  updateSavedGrant: (uid, patch) =>
    apiFetch(`/api/saved/grants/${encodeURIComponent(uid)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  deleteSavedGrant: (uid) =>
    apiFetch(`/api/saved/grants/${encodeURIComponent(uid)}`, { method: 'DELETE' }),
  searchCordis: (q, country = '') =>
    apiFetch(`/api/cordis?q=${encodeURIComponent(q)}&country=${encodeURIComponent(country)}`),
  savePartner: (partner) =>
    apiFetch('/api/saved/partners', { method: 'POST', body: JSON.stringify({ partner }) }),
  deletePartner: (id) =>
    apiFetch(`/api/saved/partners/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};

export function formatMoney(amount, currency = 'EUR') {
  if (amount === null || amount === undefined || Number.isNaN(Number(amount))) {
    return 'no disponible';
  }
  return new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency: currency || 'EUR',
    maximumFractionDigits: 0,
  }).format(Number(amount));
}

export function formatProfileAsPrompt(profile) {
  const projs = (profile.proyectos || [])
    .map((p) => PROJECT_TYPES.find((t) => t.id === p)?.label || p)
    .join(', ');
  const tipo = ORG_TYPES.find((t) => t.value === profile.tipo)?.label || profile.tipo;
  const consorcioMap = {
    no: 'No (preferimos solicitudes individuales)',
    si_socio: 'Sí, dispuestos a participar como socios en consorcios europeos',
    si_coordinador: 'Sí, dispuestos a coordinar o participar en consorcios europeos',
  };

  return `Este es el perfil de mi organización para buscar ayudas públicas:
- Organización: ${profile.nombre || 'no disponible'}
- Tipo: ${tipo}
- Sede y ámbito: ${profile.comunidadAutonoma || 'no disponible'} (${profile.provincia || 'no disponible'})
- Sector y CNAE: ${profile.sector || 'no disponible'} | CNAE: ${profile.cnae || 'no disponible'}
- Tamaño: ${profile.empleados || 'no disponible'} empleados y facturación aprox. ${profile.facturacionAnual || 'no disponible'}
- Proyectos que queremos financiar: ${projs || 'no disponible'} (${profile.palabrasClave || ''})
- Capacidad de cofinanciación: ${profile.capacidadCofinanciacion || 'no disponible'}
- Socios posibles: ${consorcioMap[profile.consorcioEuropeo] || 'no disponible'}
Usa este perfil en todas las búsquedas de ayudas de este proyecto.`;
}

export function exportGrantsCSV(grants = []) {
  const headers = [
    'ID Oficial',
    'Fuente',
    'Título',
    'Órgano / Programa',
    'Beneficiarios',
    'Importe Máximo / Presupuesto',
    'Porcentaje Ayuda',
    'Inicio Plazo',
    'Fecha Cierre',
    'Encaje',
    'Justificación',
    'Enlace Oficial',
  ];
  const esc = (v) => `"${String(v ?? 'no disponible').replace(/"/g, '""')}"`;
  const rows = grants.map((g) => [
    g.officialId,
    g.sourceLabel,
    g.title,
    `${g.organo} (${g.programa})`,
    g.beneficiarios,
    g.importeMaximo ? `${g.importeMaximo} ${g.moneda}` : 'no disponible',
    g.porcentajeAyuda || 'no disponible',
    g.fechaInicio || g.textoPlazoInicio || 'no disponible',
    g.fechaCierre || g.textoPlazoFin || 'no disponible',
    `${g.encajeNivel?.toUpperCase()} (${g.encajeScore}/100)`,
    g.encajeRazon,
    g.urlOficial,
  ]);
  const csv = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `radar-ayudas-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function grantsToMarkdownTable(grants = []) {
  const header =
    '| ID Oficial | Fuente | Título | Órgano / Programa | Importe | Cierre | Encaje | Enlace |\n|---|---|---|---|---|---|---|---|';
  const lines = grants.map((g) => {
    const clean = (s) => String(s ?? 'no disponible').replace(/\|/g, '/').replace(/\n/g, ' ');
    return `| ${clean(g.officialId)} | ${clean(g.sourceLabel)} | ${clean(g.title)} | ${clean(g.organo)} | ${clean(formatMoney(g.importeMaximo, g.moneda))} | ${clean(g.fechaCierre || g.textoPlazoFin || 'no disponible')} | **${clean(g.encajeNivel)}** — ${clean(g.encajeRazon)} | [Oficial](${g.urlOficial}) |`;
  });
  return [header, ...lines].join('\n');
}
