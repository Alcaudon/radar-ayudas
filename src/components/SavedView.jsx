import React from 'react';
import {
  Trash2,
  ExternalLink,
  ClipboardCheck,
  Bookmark,
  Users,
} from 'lucide-react';
import { formatMoney } from '../api.js';

const TRACKING_STATUS = [
  { value: 'en_revision', label: 'En revisión de bases' },
  { value: 'preparando', label: 'Preparando documentación' },
  { value: 'presentada', label: 'Solicitud presentada' },
  { value: 'descartada', label: 'Descartada' },
];

export default function SavedView({
  savedGrants,
  savedPartners,
  checklists,
  onOpenDetail,
  onUpdateGrant,
  onDeleteGrant,
  onDeletePartner,
}) {
  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Convocatorias Guardadas y Seguimiento</h1>
          <p className="page-lead">
            Gestiona tu cartera de ayudas en revisión, controla el progreso del checklist de bases y
            ten a mano tus socios candidatos de CORDIS.
          </p>
        </div>
      </div>

      {/* Saved Grants */}
      <section style={{ marginBottom: 32 }}>
        <div className="section-header">
          <h2 className="section-title">
            <Bookmark size={17} style={{ verticalAlign: 'middle', marginRight: 6 }} />
            Ayudas en seguimiento ({savedGrants.length})
          </h2>
        </div>

        {savedGrants.length === 0 ? (
          <div className="surface state-box">
            <p style={{ margin: '0 0 6px', fontWeight: 600 }}>Aún no has guardado ninguna convocatoria.</p>
            <p className="cell-muted" style={{ margin: 0 }}>
              Pulsa «Guardar» en cualquier resultado del Radar para hacer seguimiento de plazos, notas y checklist.
            </p>
          </div>
        ) : (
          <div className="cards-grid">
            {savedGrants.map((g) => {
              const checkedObj = checklists[g.uid] || {};
              const checkedCount = Object.values(checkedObj).filter(Boolean).length;
              return (
                <article key={g.uid} className="entity-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                    <span className={`badge badge-src-${g.source}`}>{g.sourceLabel}</span>
                    <span className={`badge badge-fit-${g.encajeNivel || 'medio'}`}>
                      Encaje {g.encajeNivel || 'medio'} ({g.encajeScore || '--'}%)
                    </span>
                  </div>

                  <div>
                    <span className="badge-mono">{g.officialId}</span>
                  </div>

                  <div style={{ fontWeight: 600, fontSize: 14.5, lineHeight: 1.35 }}>{g.title}</div>
                  <div className="cell-muted">{g.organo}</div>

                  <div className="grant-tags">
                    <span className="badge-mono">
                      {formatMoney(g.importeMaximo || g.presupuestoTotal, g.moneda)}
                    </span>
                    <span className="badge badge-subtle">
                      Cierre: {g.fechaCierre || g.textoPlazoFin || 'no disponible'}
                    </span>
                    <span className="badge badge-subtle">
                      Checklist: {checkedCount} marcadas
                    </span>
                  </div>

                  <div className="form-field" style={{ marginTop: 4 }}>
                    <label className="form-label" style={{ fontSize: 11.5 }}>
                      Estado de seguimiento
                    </label>
                    <select
                      className="select select-compact"
                      style={{ width: '100%' }}
                      value={g.trackingStatus || 'en_revision'}
                      onChange={(e) => onUpdateGrant(g.uid, { trackingStatus: e.target.value })}
                    >
                      {TRACKING_STATUS.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-field">
                    <label className="form-label" style={{ fontSize: 11.5 }}>
                      Notas internas
                    </label>
                    <textarea
                      className="textarea"
                      rows={2}
                      placeholder="Ej. Pendiente pedir presupuesto de subcontratación o validar CNAE..."
                      defaultValue={g.notes || ''}
                      onBlur={(e) => {
                        if (e.target.value !== (g.notes || '')) {
                          onUpdateGrant(g.uid, { notes: e.target.value });
                        }
                      }}
                    />
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      gap: 6,
                      justifyContent: 'space-between',
                      marginTop: 'auto',
                      paddingTop: 10,
                      borderTop: '1px solid var(--border-hairline)',
                    }}
                  >
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => onOpenDetail(g)}
                      >
                        <ClipboardCheck size={13} />
                        Checklist
                      </button>
                      <a
                        href={g.urlOficial}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-sm"
                      >
                        <ExternalLink size={13} />
                        Oficial
                      </a>
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      onClick={() => onDeleteGrant(g.uid)}
                      aria-label="Eliminar de guardadas"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Saved CORDIS Partners */}
      <section>
        <div className="section-header">
          <h2 className="section-title">
            <Users size={17} style={{ verticalAlign: 'middle', marginRight: 6 }} />
            Socios candidatos CORDIS ({savedPartners.length})
          </h2>
        </div>

        {savedPartners.length === 0 ? (
          <div className="surface state-box">
            <p className="cell-muted" style={{ margin: 0 }}>
              Aún no has guardado organizaciones socias desde la pestaña «Socios CORDIS».
            </p>
          </div>
        ) : (
          <div className="cards-grid">
            {savedPartners.map((p) => (
              <article key={p.id} className="entity-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <div style={{ fontWeight: 600 }}>{p.legalName}</div>
                  <span className="badge badge-src-eu">{p.country}</span>
                </div>
                <div className="cell-muted">
                  {p.city}, {p.country} · {p.projectCount || 1} proyecto(s) CORDIS
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 'auto', paddingTop: 8 }}>
                  {p.organizationUrl ? (
                    <a
                      href={p.organizationUrl.startsWith('http') ? p.organizationUrl : `https://${p.organizationUrl}`}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-sm"
                    >
                      <ExternalLink size={13} />
                      Web organización
                    </a>
                  ) : (
                    <span />
                  )}
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost"
                    onClick={() => onDeletePartner(p.id)}
                  >
                    <Trash2 size={14} />
                    Quitar
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
