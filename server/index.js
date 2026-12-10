import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { searchBdns, getBdnsDetail } from './connectors/bdns.js';
import { searchEuFunding, getEuTopicDetail, EU_PROGRAMMES } from './connectors/euFunding.js';
import { searchCordisPartners } from './connectors/cordis.js';
import { searchGrantsGov, getGrantsGovDetail } from './connectors/grantsGov.js';
import { searchKfw, getKfwDetail } from './connectors/kfw.js';
import { scoreGrant, pickTopPriorities, buildRuleBasedChecklist } from './services/scorer.js';
import { runAiBasesAnalysis } from './services/aiAnalyzer.js';
import { readStore, writeStore, DEFAULT_PROFILE } from './utils/store.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '../dist');
const PORT = Number(process.env.PORT || 3001);

const app = express();
app.use(express.json({ limit: '1mb' }));

// Health & server AI capabilities (never exposes secrets)
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    timestamp: new Date().toISOString(),
    serverAiConfigured: {
      gemini: Boolean(process.env.GEMINI_API_KEY),
      openai: Boolean(process.env.OPENAI_API_KEY),
      anthropic: Boolean(process.env.ANTHROPIC_API_KEY),
    },
    euProgrammes: Object.values(EU_PROGRAMMES),
  });
});

// Organization Profile endpoints
app.get('/api/profile', (_req, res) => {
  const store = readStore();
  res.json({ profile: store.profile, defaultProfile: DEFAULT_PROFILE });
});

app.put('/api/profile', (req, res) => {
  const store = readStore();
  store.profile = { ...store.profile, ...(req.body || {}) };
  writeStore(store);
  res.json({ profile: store.profile });
});

// Unified real-time grants search across BDNS, EU Funding & Tenders, Grants.gov, KfW
app.post('/api/search', async (req, res) => {
  try {
    const store = readStore();
    const {
      query = '',
      sources = ['bdns', 'eu'],
      ambito = 'todos',
      euProgramme = 'todos',
      windowDays = 90,
      onlyOpen = true,
      sortBy = 'deadline',
      profileOverride = null,
    } = req.body || {};

    const activeProfile = profileOverride ? { ...store.profile, ...profileOverride } : store.profile;
    const selectedSources = Array.isArray(sources) && sources.length > 0 ? sources : ['bdns', 'eu'];

    const tasks = [];
    if (selectedSources.includes('bdns')) {
      tasks.push(
        searchBdns({
          query,
          ambito,
          windowDays,
          onlyOpen,
          limit: 16,
          comunidadAutonoma: activeProfile.comunidadAutonoma,
        }).catch((err) => ({ source: 'bdns', items: [], error: err.message }))
      );
    }
    if (selectedSources.includes('eu')) {
      tasks.push(
        searchEuFunding({
          query,
          programme: euProgramme,
          windowDays,
          onlyOpen,
          limit: 16,
        }).catch((err) => ({ source: 'eu', items: [], error: err.message }))
      );
    }
    if (selectedSources.includes('grantsgov')) {
      tasks.push(
        searchGrantsGov({
          query,
          onlyOpen,
          limit: 10,
        }).catch((err) => ({ source: 'grantsgov', items: [], error: err.message }))
      );
    }
    if (selectedSources.includes('kfw')) {
      tasks.push(
        searchKfw({
          query,
          limit: 8,
        }).catch((err) => ({ source: 'kfw', items: [], error: err.message }))
      );
    }

    const results = await Promise.all(tasks);
    const sourceStatus = {};
    let combined = [];

    for (const r of results) {
      sourceStatus[r.source] = {
        count: r.items?.length || 0,
        totalAvailable: r.totalAvailable || 0,
        error: r.error || null,
      };
      if (Array.isArray(r.items)) {
        combined.push(...r.items);
      }
    }

    // Score every grant against the organization profile
    const scored = combined.map((g) => scoreGrant(g, activeProfile));

    // Sort according to user selection (default: deadline ascending, per article!)
    scored.sort((a, b) => {
      if (sortBy === 'fit') {
        if (b.encajeScore !== a.encajeScore) return b.encajeScore - a.encajeScore;
      } else if (sortBy === 'amount') {
        const va = a.importeMaximo || a.presupuestoTotal || 0;
        const vb = b.importeMaximo || b.presupuestoTotal || 0;
        if (vb !== va) return vb - va;
      }
      // Default: soonest deadline first (items without numeric deadline go after dated items)
      const da = a.fechaCierre ? new Date(a.fechaCierre).getTime() : Number.MAX_SAFE_INTEGER;
      const db = b.fechaCierre ? new Date(b.fechaCierre).getTime() : Number.MAX_SAFE_INTEGER;
      if (da !== db) return da - db;
      return b.encajeScore - a.encajeScore;
    });

    const topPriorities = pickTopPriorities(scored);

    res.json({
      query,
      totalReturned: scored.length,
      sourceStatus,
      topPriorities,
      items: scored,
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Error en búsqueda unificada' });
  }
});

// Live detail + Paso 5 verification checklist for a specific grant
app.post('/api/grant/detail', async (req, res) => {
  try {
    const store = readStore();
    const { grant, profileOverride } = req.body || {};
    if (!grant || !grant.source || !grant.rawId) {
      return res.status(400).json({ error: 'Se requiere grant con source y rawId' });
    }
    const activeProfile = profileOverride ? { ...store.profile, ...profileOverride } : store.profile;

    let detail = null;
    let detailError = null;
    try {
      if (grant.source === 'bdns') detail = await getBdnsDetail(grant.rawId);
      else if (grant.source === 'eu') detail = await getEuTopicDetail(grant.rawId);
      else if (grant.source === 'grantsgov') detail = await getGrantsGovDetail(grant.rawId);
      else if (grant.source === 'kfw') detail = await getKfwDetail(grant.rawId);
    } catch (e) {
      detailError = e.message;
    }

    const analysis = buildRuleBasedChecklist({ grant, detail, profile: activeProfile });
    const savedState = store.checklists[grant.uid] || {};

    res.json({
      grant,
      detail,
      detailError,
      analysis,
      checkedMap: savedState,
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Error cargando detalle oficial' });
  }
});

// Optional Hybrid AI deep bases analysis (Paso 5)
app.post('/api/grant/ai-verify', async (req, res) => {
  try {
    const store = readStore();
    const { grant, detail, provider, apiKey, model, profileOverride } = req.body || {};
    if (!grant) return res.status(400).json({ error: 'Falta la convocatoria a analizar' });
    const activeProfile = profileOverride ? { ...store.profile, ...profileOverride } : store.profile;

    const analysis = await runAiBasesAnalysis({
      provider,
      apiKey,
      model,
      grant,
      detail,
      profile: activeProfile,
    });

    res.json({ analysis });
  } catch (err) {
    res.status(400).json({ error: err.message || 'No se pudo completar el análisis con IA' });
  }
});

// Checklist checkbox persistence
app.put('/api/checklists/:uid', (req, res) => {
  const uid = decodeURIComponent(req.params.uid);
  const store = readStore();
  store.checklists[uid] = req.body?.checkedMap || {};
  writeStore(store);
  res.json({ uid, checkedMap: store.checklists[uid] });
});

// Saved / bookmarked grants & tracking
app.get('/api/saved', (_req, res) => {
  const store = readStore();
  res.json({
    savedGrants: store.savedGrants,
    savedPartners: store.savedPartners,
    checklists: store.checklists,
  });
});

app.post('/api/saved/grants', (req, res) => {
  const grant = req.body?.grant;
  if (!grant?.uid) return res.status(400).json({ error: 'Convocatoria inválida' });
  const store = readStore();
  const existsIdx = store.savedGrants.findIndex((g) => g.uid === grant.uid);
  if (existsIdx >= 0) {
    store.savedGrants[existsIdx] = {
      ...store.savedGrants[existsIdx],
      ...grant,
      updatedAt: new Date().toISOString(),
    };
  } else {
    store.savedGrants.unshift({
      ...grant,
      trackingStatus: grant.trackingStatus || 'en_revision',
      notes: grant.notes || '',
      savedAt: new Date().toISOString(),
    });
  }
  writeStore(store);
  res.json({ savedGrants: store.savedGrants });
});

app.patch('/api/saved/grants/:uid', (req, res) => {
  const uid = decodeURIComponent(req.params.uid);
  const store = readStore();
  const idx = store.savedGrants.findIndex((g) => g.uid === uid);
  if (idx < 0) return res.status(404).json({ error: 'No encontrada' });
  store.savedGrants[idx] = {
    ...store.savedGrants[idx],
    ...(req.body?.trackingStatus !== undefined ? { trackingStatus: req.body.trackingStatus } : {}),
    ...(req.body?.notes !== undefined ? { notes: req.body.notes } : {}),
    updatedAt: new Date().toISOString(),
  };
  writeStore(store);
  res.json({ savedGrants: store.savedGrants });
});

app.delete('/api/saved/grants/:uid', (req, res) => {
  const uid = decodeURIComponent(req.params.uid);
  const store = readStore();
  store.savedGrants = store.savedGrants.filter((g) => g.uid !== uid);
  writeStore(store);
  res.json({ savedGrants: store.savedGrants });
});

// CORDIS partner discovery (UE funded projects & organizations)
app.get('/api/cordis', async (req, res) => {
  try {
    const query = String(req.query.q || 'artificial intelligence');
    const country = String(req.query.country || '');
    const limit = Number(req.query.limit || 12);
    const data = await searchCordisPartners({ query, country, limit });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message || 'Error consultando CORDIS' });
  }
});

app.post('/api/saved/partners', (req, res) => {
  const partner = req.body?.partner;
  if (!partner?.id) return res.status(400).json({ error: 'Socio inválido' });
  const store = readStore();
  if (!store.savedPartners.some((p) => p.id === partner.id)) {
    store.savedPartners.unshift({ ...partner, savedAt: new Date().toISOString() });
    writeStore(store);
  }
  res.json({ savedPartners: store.savedPartners });
});

app.delete('/api/saved/partners/:id', (req, res) => {
  const id = decodeURIComponent(req.params.id);
  const store = readStore();
  store.savedPartners = store.savedPartners.filter((p) => String(p.id) !== id);
  writeStore(store);
  res.json({ savedPartners: store.savedPartners });
});

// Serve built frontend in production
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`RadarAyudas API listening on http://localhost:${PORT}`);
});
