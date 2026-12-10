import React, { useMemo } from 'react';
import {
  Search,
  ExternalLink,
  Bookmark,
  BookmarkCheck,
  ClipboardCheck,
  Download,
  Copy,
  SlidersHorizontal,
  Building2,
  CalendarClock,
  AlertCircle,
} from 'lucide-react';
import {
  formatMoney,
  exportGrantsCSV,
  grantsToMarkdownTable,
  ORG_TYPES,
  PROJECT_TYPES,
  PROFILE_PRESETS,
} from '../api.js';

const SOURCE_OPTIONS = [
  { id: 'bdns', label: 'España · BDNS', badgeClass: 'badge-src-bdns' },
  { id: 'eu', label: 'UE · Funding & Tenders', badgeClass: 'badge-src-eu' },
  { id: 'grantsgov', label: 'EE. UU. · Grants.gov', badgeClass: 'badge-src-grantsgov' },
  { id: 'kfw', label: 'Alemania · KfW', badgeClass: 'badge-src-kfw' },
];

const QUICK_SEARCHES = [
  'digitalización',
  'inteligencia artificial',
  'innovación',
  'energía',
  'contratación',
  'cybersecurity',
  'climate',
  'SME',
];

export default function RadarView({
  profile,
  searchParams,
  setSearchParams,
  searchResult,
  loading,
  error,
  onRunSearch,
  onOpenDetail,
  savedIds,
  onToggleSave,
  onGoProfile,
  onApplyPreset,
  onNotify,
}) {
  const orgTypeLabel =
    ORG_TYPES.find((t) => t.value === profile?.tipo)?.label || profile?.tipo || 'Organización';

  const projectLabels = useMemo(() => {
    return (profile?.proyectos || [])
      .slice(0, 3)
      .map((id) => PROJECT_TYPES.find((p) => p.id === id)?.label || id)
      .join(', ');
  }, [profile]);

  const toggleSource = (srcId) => {
    const current = searchParams.sources || [];
    let next;
    if (current.includes(srcId)) {
      if (current.length === 1) return; // Keep at least 1 source active
      next = current.filter((s) => s !== srcId);
    } else {
      next = [...current, srcId];
    }
    const updated = { ...searchParams, sources: next };
    setSearchParams(updated);
    onRunSearch(updated);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onRunSearch(searchParams);
  };

  const handleQuickQuery = (term) => {
    const updated = { ...searchParams, query: term };
    setSearchParams(updated);
    onRunSearch(updated);
  };

  const handleCopyMarkdown = async () => {
    if (!searchResult?.items?.length) return;
    try {
      await navigator.clipboard.writeText(grantsToMarkdownTable(searchResult.items));
      onNotify('Tabla copiada en formato Markdown');
    } catch {
      onNotify('No se pudo copiar al portapapeles');
    }
  };

  const items = searchResult?.items || [];
  const topPriorities = searchResult?.topPriorities || [];
  const sourceStatus = searchResult?.sourceStatus || {};

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Radar de Ayudas y Subvenciones</h1>
          <p className="page-lead">
            Consulta en tiempo real convocatorias oficiales de España (BDNS), Unión Europea
            (Funding &amp; Tenders), Grants.gov y KfW filtradas automáticamente según tu perfil.
          </p>
        </div>
      </div>

      {/* Compact Active Profile Strip */}
      <div className="profile-strip">
        <div className="profile-strip-info">
          <Building2 size={18} color="var(--navy)" />
          <div>
            <span className="profile-strip-label">Perfil activo · </span>
            <span className="profile-strip-name">{profile?.nombre || 'Mi Organización'}</span>
            <div className="profile-strip-meta">
              {orgTypeLabel} · {profile?.comunidadAutonoma || 'España'}
              {projectLabels ? ` · Interés: ${projectLabels}` : ''}
            </div>
          </div>
        </div>
        <div className="profile-strip-actions">
          <select
            id="preset-profile-select"
            className="select select-compact"
            aria-label="Cambiar perfil de prueba rápido"
            value=""
            onChange={(e) => {
              const preset = PROFILE_PRESETS[Number(e.target.value)];
              if (preset) onApplyPreset(preset.data);
            }}
          >
            <option value="">Probar perfil predefinido...</option>
            {PROFILE_PRESETS.map((p, idx) => (
              <option key={p.label} value={idx}>
                {p.label}
              </option>
            ))}
          </select>
          <button
            id="edit-profile-shortcut"
            type="button"
            className="btn btn-sm"
            onClick={onGoProfile}
          >
            <SlidersHorizontal size={14} />
            Editar perfil
          </button>
        </div>
      </div>

      {/* Unified Search & Filters */}
      <form className="surface search-panel" onSubmit={handleSubmit}>
        <div className="search-row">
          <div className="search-input-wrap">
            <Search size={17} className="search-input-icon" />
            <input
              id="grant-search-input"
              type="text"
              className="input search-input"
              placeholder="Busca por tema, programa o sector (ej. digitalización, AI, energía, contratación, Horizon...)"
              value={searchParams.query}
              onChange={(e) => setSearchParams({ ...searchParams, query: e.target.value })}
            />
          </div>
          <button
            id="grant-search-submit"
            type="submit"
            className="btn btn-primary"
            disabled={loading}
          >
            <Search size={16} />
            {loading ? 'Consultando APIs...' : 'Buscar convocatorias'}
          </button>
        </div>

        <div className="filters-row">
          <div className="source-toggles" role="group" aria-label="Fuentes oficiales">
            {SOURCE_OPTIONS.map((src) => {
              const active = searchParams.sources.includes(src.id);
              const stat = sourceStatus[src.id];
              return (
                <button
                  key={src.id}
                  id={`source-toggle-${src.id}`}
                  type="button"
                  className={`source-toggle ${active ? 'active' : ''}`}
                  onClick={() => toggleSource(src.id)}
                >
                  <span>{src.label}</span>
                  {active && stat && !loading && (
                    <span className="source-toggle-count">({stat.count})</span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="subfilters">
            {searchParams.sources.includes('bdns') && (
              <select
                id="filter-ambito-bdns"
                className="select select-compact"
                value={searchParams.ambito}
                onChange={(e) => {
                  const next = { ...searchParams, ambito: e.target.value };
                  setSearchParams(next);
                  onRunSearch(next);
                }}
                aria-label="Ámbito BDNS España"
              >
                <option value="todos">España: todas las adm.</option>
                <option value="ESTATAL">Solo Estatal</option>
                <option value="AUTONOMICA">Solo Autonómica</option>
                <option value="LOCAL">Solo Local / Municipal</option>
              </select>
            )}

            {searchParams.sources.includes('eu') && (
              <select
                id="filter-eu-programme"
                className="select select-compact"
                value={searchParams.euProgramme}
                onChange={(e) => {
                  const next = { ...searchParams, euProgramme: e.target.value };
                  setSearchParams(next);
                  onRunSearch(next);
                }}
                aria-label="Programa Unión Europea"
              >
                <option value="todos">UE: todos los programas</option>
                <option value="horizon">Horizonte Europa</option>
                <option value="digital">Europa Digital</option>
                <option value="life">LIFE (Clima/Ambiente)</option>
                <option value="erasmus">Erasmus+</option>
                <option value="eu4health">EU4Health</option>
                <option value="cef">CEF</option>
              </select>
            )}

            <select
              id="filter-window-days"
              className="select select-compact"
              value={searchParams.onlyOpen ? String(searchParams.windowDays) : 'all'}
              onChange={(e) => {
                const val = e.target.value;
                const next =
                  val === 'all'
                    ? { ...searchParams, onlyOpen: false }
                    : { ...searchParams, onlyOpen: true, windowDays: Number(val) };
                setSearchParams(next);
                onRunSearch(next);
              }}
              aria-label="Ventana de apertura"
            >
              <option value="30">Abiertas o abren en 30 días</option>
              <option value="60">Abiertas o abren en 60 días</option>
              <option value="90">Abiertas o abren en 90 días</option>
              <option value="all">Incluir cerradas / histórico</option>
            </select>

            <select
              id="filter-sort-by"
              className="select select-compact"
              value={searchParams.sortBy}
              onChange={(e) => {
                const next = { ...searchParams, sortBy: e.target.value };
                setSearchParams(next);
                onRunSearch(next);
              }}
              aria-label="Ordenar por"
            >
              <option value="deadline">Orden: fecha de cierre</option>
              <option value="fit">Orden: mayor encaje</option>
              <option value="amount">Orden: mayor importe</option>
            </select>
          </div>
        </div>

        <div className="quick-queries">
          <span className="quick-queries-label">Búsquedas rápidas:</span>
          {QUICK_SEARCHES.map((term) => (
            <button
              key={term}
              type="button"
              className="chip-btn"
              onClick={() => handleQuickQuery(term)}
            >
              {term}
            </button>
          ))}
        </div>
      </form>

      {/* Connector warnings if any individual API timed out */}
      {Object.entries(sourceStatus).some(([, st]) => st.error) && (
        <div className="alert-box" style={{ marginBottom: 18 }}>
          <strong>Aviso parcial de conectores:</strong>
          <ul>
            {Object.entries(sourceStatus)
              .filter(([, st]) => st.error)
              .map(([src, st]) => (
                <li key={src}>
                  {src.toUpperCase()}: {st.error}
                </li>
              ))}
          </ul>
        </div>
      )}

      {error && (
        <div className="alert-box" style={{ marginBottom: 18 }}>
          <AlertCircle size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          {error}
        </div>
      )}

      {/* Top 3 Priority Calls */}
      {!loading && topPriorities.length > 0 && (
        <section className="priorities-section" aria-label="Top 3 convocatorias prioritarias">
          <div className="section-header">
            <h2 className="section-title">Top 3 convocatorias prioritarias</h2>
            <span className="section-meta">
              Ordenadas por encaje con tu perfil y fecha límite recomendada para iniciar la preparación
            </span>
          </div>
          <div className="priorities-grid">
            {topPriorities.map((g, idx) => (
              <article key={g.uid} className="priority-card">
                <div className="priority-rank-row">
                  <span className="priority-rank">Prioridad #{idx + 1}</span>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <span className={`badge badge-src-${g.source}`}>{g.sourceLabel}</span>
                    <span className={`badge badge-fit-${g.encajeNivel}`}>
                      Encaje {g.encajeNivel} ({g.encajeScore}%)
                    </span>
                  </div>
                </div>
                <div>
                  <span className="badge-mono">{g.officialId}</span>
                </div>
                <h3 className="priority-title">{g.title}</h3>
                <p className="priority-reason">{g.encajeRazon}</p>
                <div className="priority-footer">
                  <span className="prep-deadline">
                    <CalendarClock size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                    Empezar antes de: <strong>{g.fechaInicioPreparacion}</strong>
                  </span>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() => onOpenDetail(g)}
                  >
                    Ver bases
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Main Institutional Results Table */}
      <section className="surface">
        <div className="table-toolbar">
          <div>
            <h2 className="section-title" style={{ fontSize: 17 }}>
              Convocatorias encontradas ({items.length})
            </h2>
            <span className="section-meta">
              Datos en directo desde portales oficiales. Los campos sin publicar se marcan como «no disponible».
            </span>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              id="export-markdown-btn"
              type="button"
              className="btn btn-sm"
              disabled={!items.length}
              onClick={handleCopyMarkdown}
            >
              <Copy size={13} />
              Copiar Markdown
            </button>
            <button
              id="export-csv-btn"
              type="button"
              className="btn btn-sm"
              disabled={!items.length}
              onClick={() => exportGrantsCSV(items)}
            >
              <Download size={13} />
              Exportar CSV
            </button>
          </div>
        </div>

        {loading ? (
          <div className="state-box">
            <div className="spinner" />
            <p style={{ margin: 0, fontWeight: 500 }}>
              Consultando bases de datos oficiales en tiempo real...
            </p>
            <p className="cell-muted" style={{ marginTop: 4 }}>
              Enriqueciendo fechas reales de cierre, importes y beneficiarios desde las APIs públicas.
            </p>
          </div>
        ) : items.length === 0 ? (
          <div className="state-box">
            <p style={{ margin: '0 0 8px', fontWeight: 600 }}>
              No se han encontrado convocatorias abiertas con esos criterios.
            </p>
            <p className="cell-muted" style={{ margin: 0 }}>
              Prueba con un término más amplio (por ejemplo «innovación», «digital», «energía») o amplía la ventana de apertura.
            </p>
          </div>
        ) : (
          <div className="table-scroll">
            <table className="grants-table">
              <thead>
                <tr>
                  <th>Identificador</th>
                  <th>Convocatoria y Órgano / Programa</th>
                  <th>Beneficiarios y Requisitos</th>
                  <th>Importe y % Ayuda</th>
                  <th>Plazo</th>
                  <th>Encaje</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {items.map((g) => {
                  const isSaved = savedIds.has(g.uid);
                  return (
                    <tr key={g.uid}>
                      <td style={{ width: 138 }}>
                        <div style={{ marginBottom: 5 }}>
                          <span className={`badge badge-src-${g.source}`}>{g.sourceLabel}</span>
                        </div>
                        <div
                          className="badge-mono"
                          style={{
                            display: 'inline-block',
                            maxWidth: 132,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                          title={g.officialId}
                        >
                          {g.officialId}
                        </div>
                        {g.estado && (
                          <div style={{ marginTop: 5 }}>
                            <span
                              className={`badge ${
                                g.estado === 'abierta'
                                  ? 'badge-fit-alto'
                                  : g.estado === 'proxima'
                                    ? 'badge-fit-medio'
                                    : 'badge-fit-bajo'
                              }`}
                            >
                              {g.estado === 'abierta'
                                ? 'Abierta'
                                : g.estado === 'proxima'
                                  ? 'Próxima'
                                  : 'Cerrada'}
                            </span>
                          </div>
                        )}
                      </td>

                      <td style={{ minWidth: 220, maxWidth: 310 }}>
                        <button
                          type="button"
                          className="grant-title-btn"
                          onClick={() => onOpenDetail(g)}
                        >
                          {g.title}
                        </button>
                        <div className="grant-organo">{g.organo}</div>
                        <div className="grant-tags">
                          <span className="badge badge-subtle">{g.programa}</span>
                          {g.tipoAccion && g.tipoAccion !== 'no disponible' && (
                            <span className="badge badge-subtle">{g.tipoAccion}</span>
                          )}
                          {g.mrr && <span className="badge badge-subtle">NextGenEU</span>}
                        </div>
                      </td>

                      <td style={{ maxWidth: 200 }}>
                        <div style={{ fontSize: 12, color: 'var(--ink-secondary)', marginBottom: 5, lineHeight: 1.4 }}>
                          {g.beneficiarios || 'no disponible'}
                        </div>
                        <div className="grant-tags">
                          {g.exigeConsorcio && (
                            <span className="badge badge-fit-medio">Consorcio</span>
                          )}
                          {g.pymeCoordinadora && (
                            <span className="badge badge-fit-alto">PYME coord.</span>
                          )}
                          {g.exigeCofinanciacion && (
                            <span className="badge badge-subtle">Cofinanc.</span>
                          )}
                        </div>
                      </td>

                      <td style={{ width: 120 }}>
                        <div className="cell-mono" style={{ fontWeight: 600 }}>
                          {formatMoney(g.importeMaximo || g.presupuestoTotal, g.moneda)}
                        </div>
                        <div className="cell-muted" style={{ marginTop: 3 }}>
                          {g.porcentajeAyuda || 'no disponible'}
                        </div>
                      </td>

                      <td style={{ width: 132 }}>
                        <div className="cell-mono">
                          {g.fechaCierre ? (
                            <strong>{g.fechaCierre}</strong>
                          ) : (
                            <span>{g.textoPlazoFin || 'no disponible'}</span>
                          )}
                        </div>
                        <div className="cell-muted" style={{ marginTop: 3 }}>
                          Inicio: {g.fechaInicio || g.textoPlazoInicio || 'n/d'}
                        </div>
                        {g.diasRestantes !== null && g.diasRestantes >= 0 && (
                          <div style={{ marginTop: 4 }}>
                            <span
                              className={`badge ${
                                g.diasRestantes <= 14 ? 'badge-urgent' : 'badge-subtle'
                              }`}
                            >
                              {g.diasRestantes === 0
                                ? 'Cierra hoy'
                                : `${g.diasRestantes} días`}
                            </span>
                          </div>
                        )}
                      </td>

                      <td style={{ width: 175 }}>
                        <span className={`badge badge-fit-${g.encajeNivel}`}>
                          {g.encajeNivel?.toUpperCase()} · {g.encajeScore}%
                        </span>
                        <div className="fit-reason-text">{g.encajeRazon}</div>
                      </td>

                      <td style={{ width: 132 }}>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="btn btn-sm btn-primary"
                            onClick={() => onOpenDetail(g)}
                          >
                            <ClipboardCheck size={13} />
                            Ver bases
                          </button>
                          <a
                            href={g.urlOficial}
                            target="_blank"
                            rel="noreferrer"
                            className="btn btn-sm"
                          >
                            <ExternalLink size={13} />
                            Portal oficial
                          </a>
                          <button
                            type="button"
                            className="btn btn-sm btn-ghost"
                            onClick={() => onToggleSave(g)}
                          >
                            {isSaved ? <BookmarkCheck size={13} /> : <Bookmark size={13} />}
                            {isSaved ? 'Guardada' : 'Guardar'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
