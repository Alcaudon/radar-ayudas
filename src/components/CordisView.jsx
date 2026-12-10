import React, { useEffect, useState } from 'react';
import { Search, Users, ExternalLink, Bookmark, BookmarkCheck, Globe2 } from 'lucide-react';
import { api, formatMoney } from '../api.js';

const COUNTRIES = [
  { code: '', label: 'Todos los países UE' },
  { code: 'ES', label: 'España (ES)' },
  { code: 'DE', label: 'Alemania (DE)' },
  { code: 'FR', label: 'Francia (FR)' },
  { code: 'IT', label: 'Italia (IT)' },
  { code: 'NL', label: 'Países Bajos (NL)' },
  { code: 'BE', label: 'Bélgica (BE)' },
  { code: 'PT', label: 'Portugal (PT)' },
  { code: 'SE', label: 'Suecia (SE)' },
];

export default function CordisView({ savedPartnerIds, onTogglePartner }) {
  const [query, setQuery] = useState('artificial intelligence');
  const [country, setCountry] = useState('');
  const [subTab, setSubTab] = useState('organizations');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const runSearch = async (q = query, c = country) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.searchCordis(q, c);
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runSearch('artificial intelligence', '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    runSearch(query, country);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Buscador de Socios Europeos (CORDIS)</h1>
          <p className="page-lead">
            Encuentra proyectos ya financiados en Horizonte Europa / H2020 e identifica
            coordinadores y organizaciones activas en tu temática para formar consorcios.
          </p>
        </div>
      </div>

      <form className="surface search-panel" onSubmit={handleSubmit}>
        <div className="search-row" style={{ marginBottom: 0 }}>
          <div className="search-input-wrap">
            <Search size={17} className="search-input-icon" />
            <input
              id="cordis-search-input"
              type="text"
              className="input search-input"
              placeholder="Temática en inglés para mejores resultados (ej. cybersecurity, green energy, smart cities, AI)"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <select
            id="cordis-country-select"
            className="select"
            style={{ width: 200 }}
            value={country}
            onChange={(e) => {
              setCountry(e.target.value);
              runSearch(query, e.target.value);
            }}
          >
            {COUNTRIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </select>
          <button
            id="cordis-search-submit"
            type="submit"
            className="btn btn-primary"
            disabled={loading}
          >
            <Search size={15} />
            {loading ? 'Buscando...' : 'Buscar en CORDIS'}
          </button>
        </div>
      </form>

      {error && (
        <div className="alert-box" style={{ marginBottom: 16 }}>
          {error}
        </div>
      )}

      <div className="section-header" style={{ marginBottom: 14 }}>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className={`btn btn-sm ${subTab === 'organizations' ? 'btn-primary' : ''}`}
            onClick={() => setSubTab('organizations')}
          >
            <Users size={14} />
            Organizaciones candidatas ({data?.organizations?.length || 0})
          </button>
          <button
            type="button"
            className={`btn btn-sm ${subTab === 'projects' ? 'btn-primary' : ''}`}
            onClick={() => setSubTab('projects')}
          >
            <Globe2 size={14} />
            Proyectos financiados ({data?.projects?.length || 0})
          </button>
        </div>
        {data && (
          <span className="section-meta">
            Total en CORDIS para «{data.query}»: {data.totalAvailable?.toLocaleString('es-ES')} proyectos
          </span>
        )}
      </div>

      {loading ? (
        <div className="surface state-box">
          <div className="spinner" />
          <p style={{ margin: 0 }}>Consultando proyectos y consorcios en CORDIS...</p>
        </div>
      ) : subTab === 'organizations' ? (
        <div className="cards-grid">
          {(data?.organizations || []).map((org) => {
            const saved = savedPartnerIds.has(String(org.id));
            return (
              <article key={org.id} className="entity-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 14.5, lineHeight: 1.3 }}>
                      {org.legalName}
                    </div>
                    <div className="cell-muted" style={{ marginTop: 2 }}>
                      {org.city}, {org.country} {org.activityType !== 'no disponible' ? `· ${org.activityType}` : ''}
                    </div>
                  </div>
                  <span className="badge badge-src-eu">{org.country}</span>
                </div>

                <div className="grant-tags">
                  <span className="badge badge-subtle">
                    {org.projectCount} proyecto{org.projectCount !== 1 ? 's' : ''} en esta búsqueda
                  </span>
                  {org.coordinatorCount > 0 && (
                    <span className="badge badge-fit-alto">
                      Coordinador ({org.coordinatorCount}×)
                    </span>
                  )}
                  {org.totalEcContribution > 0 && (
                    <span className="badge-mono">{formatMoney(org.totalEcContribution, 'EUR')}</span>
                  )}
                </div>

                <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                  <strong>Proyectos:</strong>{' '}
                  {org.projects.slice(0, 3).map((p, i) => (
                    <React.Fragment key={p.id}>
                      {i > 0 && ', '}
                      <a href={p.url} target="_blank" rel="noreferrer">
                        {p.acronym}
                      </a>
                    </React.Fragment>
                  ))}
                </div>

                <div style={{ display: 'flex', gap: 8, marginTop: 'auto', paddingTop: 8, borderTop: '1px solid var(--border-hairline)' }}>
                  <button
                    type="button"
                    className={`btn btn-sm ${saved ? '' : 'btn-primary'}`}
                    onClick={() => onTogglePartner(org)}
                  >
                    {saved ? <BookmarkCheck size={13} /> : <Bookmark size={13} />}
                    {saved ? 'Socio guardado' : 'Guardar candidato'}
                  </button>
                  {org.organizationUrl && (
                    <a
                      href={
                        org.organizationUrl.startsWith('http')
                          ? org.organizationUrl
                          : `https://${org.organizationUrl}`
                      }
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-sm"
                    >
                      <ExternalLink size={13} />
                      Web
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="cards-grid">
          {(data?.projects || []).map((proj) => (
            <article key={proj.id} className="entity-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <span className="badge-mono">{proj.acronym}</span>
                <span className="badge badge-subtle">{proj.status}</span>
              </div>
              <div style={{ fontWeight: 600, fontSize: 14.5, lineHeight: 1.35 }}>{proj.title}</div>
              <p className="cell-muted" style={{ margin: 0, lineHeight: 1.45 }}>
                {proj.teaser?.slice(0, 220)}
                {proj.teaser?.length > 220 ? '…' : ''}
              </p>
              <div className="grant-tags">
                <span className="badge-mono">
                  Aporte UE: {formatMoney(proj.ecMaxContribution || proj.totalCost, 'EUR')}
                </span>
                <span className="badge badge-subtle">{proj.participantCount} socios</span>
                {proj.startDate && (
                  <span className="badge badge-subtle">
                    {proj.startDate} → {proj.endDate || '—'}
                  </span>
                )}
              </div>
              <div style={{ marginTop: 'auto', paddingTop: 8, borderTop: '1px solid var(--border-hairline)' }}>
                <a href={proj.url} target="_blank" rel="noreferrer" className="btn btn-sm">
                  <ExternalLink size={13} />
                  Ver ficha en CORDIS
                </a>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
