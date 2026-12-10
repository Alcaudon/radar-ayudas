/**
 * Deterministic scoring engine & Paso 5 verification checklist generator.
 * Works 100% locally at zero cost using live metadata returned by official connectors.
 */

const PROJECT_KEYWORDS = {
  digitalizacion: ['digital', 'digitalizac', 'software', 'cloud', 'erp', 'crm', 'transformacion', 'kit digital', 'tic', 'tecnolog', 'ciber', 'cyber'],
  id: ['i+d', 'investigac', 'innovac', 'research', 'development', 'desarrollo', 'tecnolog', 'horizon', 'patent', 'prototip'],
  ia_datos: ['inteligencia artificial', 'artificial intelligence', ' ai ', 'datos', 'data', 'machine learning', 'algoritm', 'robotic', 'automatiz'],
  contratacion: ['contratac', 'empleo', 'talent', 'personal', 'joven', 'indefinid', 'insercion', 'employment', 'hiring'],
  internacionalizacion: ['internacional', 'exportac', 'exterior', 'icex', 'mercado', 'global', 'trade', 'expansion'],
  formacion: ['formac', 'capacitac', 'educac', 'skills', 'erasmus', 'training', 'talento', 'competencias', 'beca'],
  sostenibilidad: ['sostenib', 'energ', 'clima', 'verde', 'green', 'life', 'renovable', 'eficiencia', 'descarboniz', 'circular', 'environment', 'solar'],
  infraestructuras: ['infraestruct', 'equipam', 'maquinaria', 'inversion', 'obra', 'edific', 'instalac', 'moderniz'],
};

const ORG_TYPE_MATCHERS = {
  autonomo: ['autonom', 'personas fisicas que desarrollan actividad', 'emprended', 'pyme', 'microempresa', 'self-employed', 'small business'],
  pyme: ['pyme', 'pequena y mediana', 'empresa', 'sme', 'microempresa', 'actividad economica', 'small business', 'unternehmen', 'for-profit'],
  startup: ['startup', 'pyme', 'innovad', 'emprended', 'sme', 'empresa', 'eic', 'spin-off', 'gründer', 'startgeld'],
  gran_empresa: ['gran empresa', 'empresa', 'large enterprise', 'unternehmen', 'all enterprises', 'for-profit'],
  universidad: ['universidad', 'investigac', 'centro tecnol', 'research', 'higher education', 'academia', 'public bodies', 'entidades sin fin de lucro'],
  asociacion: ['asociac', 'fundac', 'sin fin de lucro', 'sin animo de lucro', 'tercer sector', 'ong', 'nonprofit', 'non-profit', 'civil society'],
  ayuntamiento: ['ayuntamiento', 'entidad local', 'corporacion local', 'administracion publica', 'public', 'municip', 'city', 'government'],
};

function norm(str = '') {
  return String(str)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function daysUntil(dateISO) {
  if (!dateISO) return null;
  const target = new Date(`${dateISO}T23:59:59Z`);
  if (Number.isNaN(target.getTime())) return null;
  const now = new Date();
  return Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

export function recommendedStartDate(grant) {
  if (!grant.fechaCierre) {
    return grant.source === 'kfw' ? 'Abierta todo el año (solicitable en cualquier momento)' : 'Revisar apertura en portal oficial';
  }
  const daysLeft = daysUntil(grant.fechaCierre);
  if (daysLeft !== null && daysLeft <= 7) {
    return '¡Inmediatamente! (cierre inminente)';
  }
  // Lead time: EU consortium grants need ~35 days; national/regional ~14 days
  const leadDays = grant.source === 'eu' ? 35 : grant.source === 'grantsgov' ? 25 : 14;
  const closeDate = new Date(`${grant.fechaCierre}T12:00:00Z`);
  closeDate.setUTCDate(closeDate.getUTCDate() - leadDays);
  const now = new Date();
  if (closeDate <= now) {
    return 'Esta semana (margen ajustado)';
  }
  return closeDate.toISOString().slice(0, 10);
}

export function scoreGrant(grant, profile = {}) {
  let score = 34; // Neutral baseline for an open/relevant result
  const positives = [];
  const cautions = [];

  const thematicBlob = norm(
    `${grant.title} ${grant.programa} ${(grant.sectores || []).join(' ')}`
  );
  const geoBlob = norm(
    `${grant.organo} ${(grant.regiones || []).join(' ')} ${grant.title}`
  );
  const benefBlob = norm(`${grant.beneficiarios || ''} ${grant.title}`);

  // 1. Organization type compatibility (+16 / -26)
  const orgType = profile.tipo || 'pyme';
  const matchers = ORG_TYPE_MATCHERS[orgType] || ORG_TYPE_MATCHERS.pyme;
  const matchesType = matchers.some((m) => benefBlob.includes(m));
  const explicitlyNonBusiness =
    ['autonomo', 'pyme', 'startup', 'gran_empresa'].includes(orgType) &&
    (benefBlob.includes('no desarrollan actividad economica') ||
      benefBlob.includes('exclusivamente ayuntamientos') ||
      benefBlob.includes('personas fisicas que no'));

  if (explicitlyNonBusiness) {
    score -= 26;
    cautions.push('orientada a beneficiarios sin actividad económica');
  } else if (matchesType) {
    score += 14;
    positives.push(`admite perfil ${orgType.replace('_', ' ')}`);
  } else if (grant.source === 'eu' && grant.pymeCoordinadora && ['pyme', 'startup'].includes(orgType)) {
    score += 11;
    positives.push('admite pymes como participantes/coordinadoras');
  }

  // 2. Thematic / Project alignment (+28 max — strictly on title, programme & sectors)
  const selectedProjects = Array.isArray(profile.proyectos) ? profile.proyectos : [];
  const matchedThemes = [];
  for (const proj of selectedProjects) {
    const kws = PROJECT_KEYWORDS[proj] || [norm(proj)];
    if (kws.some((kw) => thematicBlob.includes(kw))) {
      matchedThemes.push(proj.replace('_', '/'));
    }
  }

  // Custom keywords & sector
  const customTokens = norm(`${profile.palabrasClave || ''} ${profile.sector || ''}`)
    .split(/[,;.\s]+/)
    .filter((t) => t.length >= 4 && !['para', 'sobre', 'actividades', 'servicios', 'empresas'].includes(t));
  const uniqueCustom = [...new Set(customTokens)];
  const matchedCustom = uniqueCustom.filter((t) => thematicBlob.includes(t));

  if (matchedThemes.length > 0) {
    score += Math.min(20, 8 + matchedThemes.length * 5);
    positives.push(`alineada con ${matchedThemes.slice(0, 2).join(' y ')}`);
  }
  if (matchedCustom.length > 0) {
    score += Math.min(14, matchedCustom.length * 5);
    positives.push(`coincide con «${matchedCustom[0]}»`);
  }
  if (matchedThemes.length === 0 && matchedCustom.length === 0) {
    score -= 10;
    cautions.push('coincidencia temática indirecta');
  }

  // 3. Geographic / territorial fit (+12 / -18)
  if (grant.source === 'bdns') {
    const ccaa = norm(profile.comunidadAutonoma || '');
    const amb = String(grant.ambito || '').toUpperCase();
    if (amb.includes('ESTATAL')) {
      score += 12;
      positives.push('ámbito estatal aplicable a tu sede');
    } else if (grant.regionMatchesProfile || (ccaa && geoBlob.includes(ccaa.split(' ').pop()))) {
      score += 14;
      positives.push(`ámbito territorial de ${profile.comunidadAutonoma}`);
    } else if (amb.includes('AUTONOMICA') || amb.includes('LOCAL')) {
      score -= 18;
      cautions.push(`ámbito territorial distinto (${grant.organo.split('·').pop()?.trim() || 'otra región'})`);
    }
  } else if (grant.source === 'eu') {
    score += 8;
    positives.push('elegible en toda la Unión Europea');
  } else if (grant.source === 'kfw') {
    score -= 12;
    cautions.push('requiere actividad/filial en Alemania');
  } else if (grant.source === 'grantsgov') {
    score -= 12;
    cautions.push('convocatoria federal EE. UU. (verificar elegibilidad internacional)');
  }

  // 4. Consortium & Co-financing alignment (+6 / -14)
  const consorcioPref = profile.consorcioEuropeo || 'si_socio';
  if (grant.exigeConsorcio) {
    if (consorcioPref === 'no') {
      score -= 14;
      cautions.push('exige consorcio europeo');
    } else {
      score += 5;
      positives.push('compatible con consorcio europeo');
    }
  }

  // 5. Status & deadline viability
  const dLeft = daysUntil(grant.fechaCierre);
  if (grant.estado === 'abierta') {
    score += 5;
    if (dLeft !== null && dLeft >= 0 && dLeft <= 10) {
      cautions.push(`plazo muy ajustado (${dLeft} días)`);
    }
  } else if (grant.estado === 'proxima') {
    score += 4;
    positives.push('próxima apertura (buen margen para preparar)');
  } else if (grant.estado === 'cerrada') {
    score -= 32;
    cautions.push('convocatoria cerrada');
  }

  const bounded = Math.max(8, Math.min(96, Math.round(score)));
  const nivel = bounded >= 66 ? 'alto' : bounded >= 45 ? 'medio' : 'bajo';

  // Single concise Spanish justification sentence (per email instructions)
  let razon = '';
  if (nivel === 'alto') {
    razon = `Encaje alto: ${positives.slice(0, 2).join(' y ') || 'cumple criterios clave de tu perfil'}${
      cautions.length ? `; atención: ${cautions[0]}` : ''
    }.`;
  } else if (nivel === 'medio') {
    const posPart = positives.length ? positives[0] : 'potencial encaje parcial';
    const cautPart = cautions.length ? cautions[0] : 'conviene validar requisitos en las bases';
    razon = `Encaje medio: ${posPart}, aunque ${cautPart}.`;
  } else {
    razon = `Encaje bajo: ${cautions.slice(0, 2).join(' y ') || 'baja coincidencia con tu perfil actual'}.`;
  }

  return {
    ...grant,
    encajeScore: bounded,
    encajeNivel: nivel,
    encajeRazon: razon,
    diasRestantes: dLeft,
    fechaInicioPreparacion: recommendedStartDate(grant),
  };
}

export function pickTopPriorities(scoredGrants = []) {
  return [...scoredGrants]
    .filter((g) => g.estado !== 'cerrada')
    .sort((a, b) => {
      // Prioritize fit first, then soonest viable deadline
      if (b.encajeScore !== a.encajeScore) return b.encajeScore - a.encajeScore;
      const da = a.diasRestantes ?? 9999;
      const db = b.diasRestantes ?? 9999;
      return da - db;
    })
    .slice(0, 3);
}

/**
 * Builds the structured Paso 5 verification checklist from official detail data & org profile.
 */
export function buildRuleBasedChecklist({ grant, detail, profile }) {
  const orgType = (profile?.tipo || 'pyme').replace('_', ' ');
  const ccaa = profile?.comunidadAutonoma || 'tu comunidad';
  const items = [];
  const alerts = [];

  // 1. Requisitos del beneficiario
  const benefText =
    detail?.tiposBeneficiarios?.map((b) => b.descripcion).join('; ') ||
    detail?.applicantTypes?.join('; ') ||
    grant.beneficiarios ||
    'no disponible';

  const benefAlert =
    grant.encajeNivel === 'bajo' ||
    norm(benefText).includes('no desarrollan actividad economica') ||
    (grant.source === 'kfw' && !norm(ccaa).includes('alemania')) ||
    grant.source === 'grantsgov';

  items.push({
    id: 'beneficiario',
    categoria: 'Requisitos del beneficiario',
    titulo: `Verificar elegibilidad como ${orgType} (${ccaa})`,
    detalle: `Beneficiarios oficiales: ${benefText}. Comprueba antigüedad mínima, domicilio fiscal y estar al corriente con Hacienda y Seguridad Social.`,
    estadoPerfil: benefAlert ? 'alerta' : 'confirmar',
  });
  if (benefAlert) {
    alerts.push(
      `Posible restricción de beneficiario o ámbito territorial (${grant.sourceLabel}): revisa explícitamente el apartado de elegibilidad antes de invertir tiempo.`
    );
  }

  // 2. Consorcio / Coordinación (especialmente UE)
  if (grant.exigeConsorcio || detail?.exigeConsorcio) {
    const noConsorcio = profile?.consorcioEuropeo === 'no';
    items.push({
      id: 'consorcio',
      categoria: 'Consorcio y socios',
      titulo: 'Validar composición mínima del consorcio europeo',
      detalle: `Esta acción (${grant.tipoAccion || 'UE'}) suele exigir al menos 3 entidades independientes de 3 países elegibles. ${
        grant.pymeCoordinadora
          ? 'Permite participación activa de pymes (incluso como coordinadora; confirmar en Call conditions).'
          : 'Revisa si una pyme puede actuar como coordinadora.'
      }`,
      estadoPerfil: noConsorcio ? 'incumple' : 'confirmar',
    });
    if (noConsorcio) {
      alerts.push('Tu perfil indica que NO buscas consorcio, pero esta convocatoria europea lo exige. Usa la pestaña «Socios CORDIS» si decides buscar socios.');
    }
  }

  // 3. Gastos subvencionables
  const scopeSnippet =
    detail?.descripcionFinalidad ||
    detail?.descriptionText?.slice(0, 260) ||
    detail?.synopsisDesc?.slice(0, 260) ||
    grant.programa ||
    'no disponible';

  items.push({
    id: 'gastos',
    categoria: 'Gastos subvencionables y alcance',
    titulo: 'Comprobar partidas financiables y periodo de ejecución',
    detalle: `Finalidad / alcance detectado: ${scopeSnippet}. Confirma si cubre personal propio, subcontratación, licencias, equipamiento o costes indirectos.`,
    estadoPerfil: 'confirmar',
  });

  // 4. Porcentaje de ayuda y cofinanciación
  const cofinDetail = `Importe / presupuesto: ${
    grant.importeMaximo
      ? new Intl.NumberFormat('es-ES', { style: 'currency', currency: grant.moneda || 'EUR', maximumFractionDigits: 0 }).format(grant.importeMaximo)
      : 'no disponible'
  } · Porcentaje de ayuda: ${grant.porcentajeAyuda || 'no disponible'} · Tu capacidad declarada: ${
    profile?.capacidadCofinanciacion || 'no especificada'
  }.`;

  items.push({
    id: 'porcentaje',
    categoria: 'Porcentaje de ayuda y cofinanciación',
    titulo: 'Confirmar intensidad de la ayuda y capacidad de cofinanciación',
    detalle: cofinDetail,
    estadoPerfil: grant.exigeCofinanciacion ? 'alerta' : 'confirmar',
  });

  // 5. Compatibilidad con otras ayudas
  const ayudaEstadoInfo = detail?.ayudaEstado
    ? `Régimen ayuda de Estado: ${detail.ayudaEstado}.`
    : 'Comprobar si está sujeta a regla de minimis (máx. 300.000 € en 3 años) o incompatibilidad con otros fondos europeos (PRTR / FEDER).';
  items.push({
    id: 'compatibilidad',
    categoria: 'Compatibilidad con otras ayudas',
    titulo: 'Revisar regla de minimis y concurrencia con otras subvenciones',
    detalle: ayudaEstadoInfo,
    estadoPerfil: 'confirmar',
  });

  // 6. Documentación obligatoria
  const docCount = detail?.documentos?.length || 0;
  items.push({
    id: 'documentacion',
    categoria: 'Documentación obligatoria',
    titulo: 'Reunir memoria técnica, presupuesto y certificados administrativos',
    detalle:
      docCount > 0
        ? `La ficha oficial incluye ${docCount} documento(s) adjunto(s). Descarga las bases reguladoras y verifica anexos obligatorios y firma digital.`
        : 'Descarga las bases oficiales desde el enlace oficial para obtener el listado exacto de anexos, declaraciones responsables y memoria.',
    estadoPerfil: 'confirmar',
  });

  // 7. Forma y plazo de presentación
  const sede =
    detail?.sedeElectronica ||
    grant.urlOficial ||
    'Portal oficial del organismo convocante';
  const plazoText = [
    grant.fechaInicio ? `Inicio: ${grant.fechaInicio}` : grant.textoPlazoInicio ? `Inicio: ${grant.textoPlazoInicio}` : null,
    grant.fechaCierre ? `Cierre: ${grant.fechaCierre}` : grant.textoPlazoFin ? `Cierre: ${grant.textoPlazoFin}` : 'Cierre: no disponible (revisar extracto en BOE/boletín)',
  ]
    .filter(Boolean)
    .join(' · ');

  items.push({
    id: 'plazo',
    categoria: 'Forma y plazo de presentación',
    titulo: 'Confirmar fecha real de cierre, hora límite y sede electrónica',
    detalle: `${plazoText}. Presentación obligatoria por tu organización en: ${sede}. Fecha recomendada para empezar: ${recommendedStartDate(grant)}.`,
    estadoPerfil: grant.diasRestantes !== null && grant.diasRestantes <= 10 ? 'alerta' : 'ok',
  });

  if (grant.diasRestantes !== null && grant.diasRestantes <= 10) {
    alerts.push(`Plazo crítico: quedan ${grant.diasRestantes} día(s) hasta el cierre (${grant.fechaCierre}).`);
  }

  return {
    mode: 'reglas',
    generatedAt: new Date().toISOString(),
    resumenEjecutivo: `Verificación estructurada generada directamente desde los datos oficiales de ${grant.sourceLabel}. Recuerda: ningún conector sustituye la lectura de las bases oficiales ni debe presentar la solicitud por ti.`,
    alertasPerfil: alerts,
    checklist: items,
  };
}
