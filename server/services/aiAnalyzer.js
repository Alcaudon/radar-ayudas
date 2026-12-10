import { fetchWithTimeout, stripHtml } from '../utils/cache.js';

/**
 * Optional hybrid AI analyzer for Paso 5 (deep bases verification).
 * Supports Google Gemini, OpenAI, and Anthropic via native fetch (zero extra SDKs).
 * API keys are NEVER logged or persisted to disk.
 */

function buildVerificationPrompt({ grant, detailText, profile }) {
  return `Actúa como técnico especialista en ayudas y subvenciones públicas de España y la UE.
Esta es la convocatoria ${grant.officialId} (${grant.title}), publicada por ${grant.organo} (${grant.sourceLabel}).
Enlace oficial: ${grant.urlOficial}

PERFIL DE MI ORGANIZACIÓN:
- Nombre: ${profile.nombre || 'Mi Organización'}
- Tipo: ${profile.tipo}
- Sede y ámbito: ${profile.comunidadAutonoma} (${profile.provincia || 'no especificado'})
- Sector y CNAE: ${profile.sector} / ${profile.cnae || 'no especificado'}
- Tamaño: ${profile.empleados || 'no especificado'} empleados, facturación ${profile.facturacionAnual || 'no especificada'}
- Proyectos a financiar: ${(profile.proyectos || []).join(', ')} (${profile.palabrasClave || ''})
- Capacidad de cofinanciación: ${profile.capacidadCofinanciacion || 'no especificada'}
- Socios posibles (consorcio UE): ${profile.consorcioEuropeo || 'no especificado'}

DATOS Y TEXTO EXTRAÍDO DE LA FICHA / BASES OFICIALES:
${detailText.slice(0, 12000)}

TAREA (Paso 5 — Verificación rigurosa):
Usa SOLO los datos proporcionados arriba; si un dato falta, escribe "no disponible".
Responde EXCLUSIVAMENTE con un objeto JSON válido (sin bloques markdown ni texto extra) con esta estructura exacta:
{
  "resumenEjecutivo": "Resumen de 2-3 frases en español evaluando viabilidad real para este perfil",
  "veredicto": "solicitar" | "revisar_con_cautela" | "descartar",
  "alertasPerfil": ["Lista de requisitos que el perfil NO cumple o NO se pueden confirmar"],
  "checklist": [
    {
      "id": "beneficiario",
      "categoria": "Requisitos del beneficiario",
      "titulo": "...",
      "detalle": "...",
      "estadoPerfil": "ok" | "confirmar" | "alerta" | "incumple"
    },
    {
      "id": "gastos",
      "categoria": "Gastos subvencionables",
      "titulo": "...",
      "detalle": "...",
      "estadoPerfil": "ok" | "confirmar" | "alerta" | "incumple"
    },
    {
      "id": "porcentaje",
      "categoria": "Porcentaje de ayuda y cofinanciación",
      "titulo": "...",
      "detalle": "...",
      "estadoPerfil": "ok" | "confirmar" | "alerta" | "incumple"
    },
    {
      "id": "compatibilidad",
      "categoria": "Compatibilidad con otras ayudas",
      "titulo": "...",
      "detalle": "...",
      "estadoPerfil": "ok" | "confirmar" | "alerta" | "incumple"
    },
    {
      "id": "documentacion",
      "categoria": "Documentación obligatoria",
      "titulo": "...",
      "detalle": "...",
      "estadoPerfil": "ok" | "confirmar" | "alerta" | "incumple"
    },
    {
      "id": "plazo",
      "categoria": "Forma y plazo de presentación",
      "titulo": "...",
      "detalle": "...",
      "estadoPerfil": "ok" | "confirmar" | "alerta" | "incumple"
    }
  ]
}`;
}

function extractJsonObject(rawText) {
  const cleaned = String(rawText || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1) {
    throw new Error('La respuesta del modelo no devolvió JSON estructurado.');
  }
  return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
}

async function fetchExternalBasesText(url) {
  if (!url || !/^https?:\/\//i.test(url)) return '';
  try {
    const res = await fetchWithTimeout(url, {}, 7000);
    if (!res.ok) return '';
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('text') && !ct.includes('html') && !ct.includes('xml')) {
      return `[Bases disponibles en formato binario/PDF en: ${url}]`;
    }
    const html = await res.text();
    return stripHtml(html).slice(0, 6000);
  } catch {
    return '';
  }
}

export async function runAiBasesAnalysis({ provider, apiKey, model, grant, detail, profile }) {
  const resolvedProvider = (provider || 'gemini').toLowerCase();
  const key =
    apiKey?.trim() ||
    (resolvedProvider === 'gemini'
      ? process.env.GEMINI_API_KEY
      : resolvedProvider === 'openai'
        ? process.env.OPENAI_API_KEY
        : process.env.ANTHROPIC_API_KEY);

  if (!key) {
    throw new Error(
      `No hay clave API configurada para ${resolvedProvider}. Añádela en «Configurar IA opcional» o usa el verificador gratuito por reglas.`
    );
  }

  // Assemble official text (including fetching HTML bases reguladoras if available)
  let basesExtra = '';
  if (grant.urlBasesReguladoras) {
    basesExtra = await fetchExternalBasesText(grant.urlBasesReguladoras);
  }

  const detailText = [
    `Título: ${grant.title}`,
    `Órgano / Programa: ${grant.organo} / ${grant.programa}`,
    `Estado: ${grant.estado} | Inicio: ${grant.fechaInicio || grant.textoPlazoInicio || 'no disponible'} | Cierre: ${grant.fechaCierre || grant.textoPlazoFin || 'no disponible'}`,
    `Importe máximo / Presupuesto: ${grant.importeMaximo || grant.presupuestoTotal || 'no disponible'} ${grant.moneda || 'EUR'}`,
    `Porcentaje de ayuda: ${grant.porcentajeAyuda || 'no disponible'}`,
    `Beneficiarios: ${grant.beneficiarios || 'no disponible'}`,
    `Regiones: ${(grant.regiones || []).join(', ') || 'no disponible'}`,
    `Instrumentos: ${(grant.instrumentos || []).join(', ') || 'no disponible'}`,
    `Exige consorcio: ${grant.exigeConsorcio ? 'Sí' : 'No / no especificado'}`,
    detail?.descripcionBasesReguladoras ? `Bases reguladoras: ${detail.descripcionBasesReguladoras}` : '',
    detail?.descriptionText ? `Descripción oficial:\n${detail.descriptionText}` : '',
    detail?.conditionsText ? `Condiciones oficiales:\n${detail.conditionsText}` : '',
    detail?.synopsisDesc ? `Sinopsis oficial:\n${detail.synopsisDesc}` : '',
    detail?.applicantEligibilityDesc ? `Elegibilidad oficial:\n${detail.applicantEligibilityDesc}` : '',
    basesExtra ? `Extracto de bases oficiales (${grant.urlBasesReguladoras}):\n${basesExtra}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  const prompt = buildVerificationPrompt({ grant, detailText, profile });
  let rawModelText = '';

  if (resolvedProvider === 'gemini') {
    const modelName = model || 'gemini-2.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent?key=${encodeURIComponent(key)}`;
    const res = await fetchWithTimeout(
      url,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.2, responseMimeType: 'application/json' },
        }),
      },
      25000
    );
    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`Gemini API HTTP ${res.status}: ${errBody.slice(0, 200)}`);
    }
    const json = await res.json();
    rawModelText = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  } else if (resolvedProvider === 'openai') {
    const modelName = model || 'gpt-4o-mini';
    const res = await fetchWithTimeout(
      'https://api.openai.com/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify({
          model: modelName,
          temperature: 0.2,
          response_format: { type: 'json_object' },
          messages: [{ role: 'user', content: prompt }],
        }),
      },
      25000
    );
    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`OpenAI API HTTP ${res.status}: ${errBody.slice(0, 200)}`);
    }
    const json = await res.json();
    rawModelText = json?.choices?.[0]?.message?.content || '';
  } else if (resolvedProvider === 'anthropic') {
    const modelName = model || 'claude-3-5-haiku-latest';
    const res = await fetchWithTimeout(
      'https://api.anthropic.com/v1/messages',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': key,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: modelName,
          max_tokens: 1800,
          temperature: 0.2,
          messages: [{ role: 'user', content: prompt }],
        }),
      },
      25000
    );
    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`Anthropic API HTTP ${res.status}: ${errBody.slice(0, 200)}`);
    }
    const json = await res.json();
    rawModelText = json?.content?.[0]?.text || '';
  } else {
    throw new Error(`Proveedor de IA no soportado: ${resolvedProvider}`);
  }

  const parsed = extractJsonObject(rawModelText);
  return {
    mode: `ia:${resolvedProvider}`,
    generatedAt: new Date().toISOString(),
    resumenEjecutivo: parsed.resumenEjecutivo || 'Análisis completado.',
    veredicto: parsed.veredicto || 'revisar_con_cautela',
    alertasPerfil: Array.isArray(parsed.alertasPerfil) ? parsed.alertasPerfil : [],
    checklist: Array.isArray(parsed.checklist) ? parsed.checklist : [],
    basesAnalizadas: Boolean(basesExtra),
  };
}
