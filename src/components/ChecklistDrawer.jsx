import React, { useEffect, useState } from 'react';
import {
  X,
  ExternalLink,
  ShieldCheck,
  Sparkles,
  FileText,
  AlertTriangle,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { api, formatMoney } from '../api.js';

const STATUS_BADGE = {
  ok: { label: 'Cumple / OK', cls: 'badge-fit-alto' },
  confirmar: { label: 'Confirmar en bases', cls: 'badge-fit-medio' },
  alerta: { label: 'Atención / Revisar', cls: 'badge-urgent' },
  incumple: { label: 'Posible incompatibilidad', cls: 'badge-urgent' },
};

export default function ChecklistDrawer({
  grant,
  profile,
  aiConfig,
  serverAiConfigured,
  isSaved,
  onToggleSave,
  onOpenAiSettings,
  onClose,
  onNotify,
}) {
  const [loading, setLoading] = useState(true);
  const [detailData, setDetailData] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [checkedMap, setCheckedMap] = useState({});
  const [aiLoading, setAiLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!grant) return;
    let active = true;
    setLoading(true);
    setError('');
    setAnalysis(null);

    api
      .getGrantDetail(grant, profile)
      .then((res) => {
        if (!active) return;
        setDetailData(res.detail);
        setAnalysis(res.analysis);
        setCheckedMap(res.checkedMap || {});
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [grant, profile]);

  if (!grant) return null;

  const hasAiReady =
    Boolean(aiConfig?.apiKey?.trim()) ||
    Boolean(serverAiConfigured?.[aiConfig?.provider || 'gemini']);

  const toggleCheck = async (itemId) => {
    const next = { ...checkedMap, [itemId]: !checkedMap[itemId] };
    setCheckedMap(next);
    try {
      await api.saveChecklist(grant.uid, next);
    } catch {
      // Keep UI responsive
    }
  };

  const handleRunAi = async () => {
    if (!hasAiReady) {
      onOpenAiSettings();
      return;
    }
    setAiLoading(true);
    setError('');
    try {
      const res = await api.runAiVerify({
        grant,
        detail: detailData,
        provider: aiConfig.provider,
        apiKey: aiConfig.apiKey,
        model: aiConfig.model,
        profileOverride: profile,
      });
      setAnalysis(res.analysis);
      onNotify(`Análisis profundo completado con IA (${aiConfig.provider})`);
    } catch (err) {
      setError(err.message);
    } finally {
      setAiLoading(false);
    }
  };

  const checklist = analysis?.checklist || [];
  const completedCount = checklist.filter((i) => checkedMap[i.id]).length;

  const rawTextSnippet =
    detailData?.descriptionText ||
    detailData?.conditionsText ||
    detailData?.descripcionBasesReguladoras ||
    detailData?.synopsisDesc ||
    '';

  return (
    <div
      className="drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Verificador de bases y checklist"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="drawer-panel">
        <div className="drawer-header">
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <span className={`badge badge-src-${grant.source}`}>{grant.sourceLabel}</span>
              <span className="badge-mono">{grant.officialId}</span>
              <span className={`badge badge-fit-${grant.encajeNivel}`}>
                Encaje {grant.encajeNivel} ({grant.encajeScore}%)
              </span>
            </div>
            <h2 className="drawer-title">{grant.title}</h2>
            <div className="cell-muted">{grant.organo}</div>
          </div>
          <button
            id="close-checklist-drawer"
            type="button"
            className="btn btn-icon"
            onClick={onClose}
            aria-label="Cerrar panel"
          >
            <X size={18} />
          </button>
        </div>

        <div className="drawer-body">
          <div className="official-notice">
            <ShieldCheck size={18} style={{ flexShrink: 0, marginTop: 1 }} />
            <div>
              <strong>Paso 5 — Comprueba y decide:</strong> Esta lista se genera a partir de los
              datos oficiales del conector. Lee siempre las bases completas en el portal oficial antes
              de dedicar horas; <strong>la firma y la presentación son siempre tuyas</strong>.
            </div>
          </div>

          {/* Official Links Bar */}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <a
              href={grant.urlOficial}
              target="_blank"
              rel="noreferrer"
              className="btn btn-primary btn-sm"
            >
              <ExternalLink size={14} />
              Abrir ficha oficial
            </a>
            {(detailData?.urlBasesReguladoras || grant.urlBasesReguladoras) && (
              <a
                href={detailData?.urlBasesReguladoras || grant.urlBasesReguladoras}
                target="_blank"
                rel="noreferrer"
                className="btn btn-sm"
              >
                <FileText size={14} />
                Leer bases reguladoras
              </a>
            )}
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onToggleSave(grant)}
            >
              {isSaved ? <BookmarkCheck size={14} /> : <Bookmark size={14} />}
              {isSaved ? 'En seguimiento' : 'Guardar para seguimiento'}
            </button>
          </div>

          {/* Core Structured Facts */}
          <div className="facts-grid">
            <div className="fact-item">
              <div className="fact-label">Importe / Presupuesto</div>
              <div className="fact-value cell-mono">
                {formatMoney(grant.importeMaximo || grant.presupuestoTotal, grant.moneda)}
              </div>
            </div>
            <div className="fact-item">
              <div className="fact-label">Porcentaje de ayuda</div>
              <div className="fact-value">{grant.porcentajeAyuda || 'no disponible'}</div>
            </div>
            <div className="fact-item">
              <div className="fact-label">Plazo (Inicio → Cierre)</div>
              <div className="fact-value cell-mono">
                {grant.fechaInicio || grant.textoPlazoInicio || 'no disponible'} →{' '}
                {grant.fechaCierre || grant.textoPlazoFin || 'no disponible'}
              </div>
            </div>
            <div className="fact-item">
              <div className="fact-label">Empezar preparación antes de</div>
              <div className="fact-value" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <Clock size={13} color="var(--navy)" />
                <span>{grant.fechaInicioPreparacion}</span>
              </div>
            </div>
          </div>

          {error && (
            <div className="alert-box">
              <strong>Error:</strong> {error}
            </div>
          )}

          {loading ? (
            <div className="state-box">
              <div className="spinner" />
              <p style={{ margin: 0 }}>Descargando ficha detallada oficial...</p>
            </div>
          ) : (
            <>
              {/* Hybrid AI Enhancer Bar */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  padding: '12px 14px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-hairline)',
                  background: 'var(--bg-canvas)',
                  flexWrap: 'wrap',
                }}
              >
                <div>
                  <div style={{ fontWeight: 600, fontSize: 13 }}>
                    {analysis?.mode?.startsWith('ia:')
                      ? `Checklist enriquecido con IA (${analysis.mode.replace('ia:', '').toUpperCase()})`
                      : 'Modo gratuito activo (motor de reglas oficiales)'}
                  </div>
                  <div className="cell-muted">
                    {hasAiReady
                      ? 'Puedes lanzar el análisis profundo de las bases con tu proveedor de IA configurado.'
                      : 'Opcional: conecta tu clave de Gemini, OpenAI o Anthropic para auditar las bases completas.'}
                  </div>
                </div>
                <button
                  id="run-ai-bases-verify"
                  type="button"
                  className="btn btn-sm btn-primary"
                  disabled={aiLoading}
                  onClick={handleRunAi}
                >
                  <Sparkles size={14} />
                  {aiLoading
                    ? 'Analizando bases...'
                    : hasAiReady
                      ? 'Auditar bases con IA'
                      : 'Activar IA opcional'}
                </button>
              </div>

              {/* Profile Mismatch Alerts */}
              {analysis?.alertasPerfil?.length > 0 && (
                <div className="alert-box">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                    <AlertTriangle size={15} />
                    Alertas detectadas respecto a tu perfil ({profile?.nombre})
                  </div>
                  <ul>
                    {analysis.alertasPerfil.map((al, idx) => (
                      <li key={idx}>{al}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Interactive Checklist */}
              <div>
                <div className="section-header" style={{ marginBottom: 10 }}>
                  <h3 className="section-title" style={{ fontSize: 16 }}>
                    Lista de verificación previa ({completedCount}/{checklist.length})
                  </h3>
                  {completedCount === checklist.length && checklist.length > 0 && (
                    <span className="badge badge-fit-alto">
                      <CheckCircle2 size={12} /> Verificación completada
                    </span>
                  )}
                </div>

                {analysis?.resumenEjecutivo && (
                  <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--ink-secondary)' }}>
                    {analysis.resumenEjecutivo}
                  </p>
                )}

                <div className="checklist-list">
                  {checklist.map((item) => {
                    const checked = Boolean(checkedMap[item.id]);
                    const st = STATUS_BADGE[item.estadoPerfil] || STATUS_BADGE.confirmar;
                    return (
                      <label
                        key={item.id}
                        className={`checklist-item ${checked ? 'checked' : ''}`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCheck(item.id)}
                        />
                        <div style={{ flex: 1 }}>
                          <div className="checklist-item-top">
                            <span className="checklist-cat">{item.categoria}</span>
                            <span className={`badge ${st.cls}`}>{st.label}</span>
                          </div>
                          <div className="checklist-title">{item.titulo}</div>
                          <div className="checklist-detail">{item.detalle}</div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Attached Official Documents (BDNS) */}
              {detailData?.documentos?.length > 0 && (
                <div>
                  <h3 className="section-title" style={{ fontSize: 15, marginBottom: 8 }}>
                    Documentos adjuntos en BDNS ({detailData.documentos.length})
                  </h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {detailData.documentos.map((doc, idx) => (
                      <a
                        key={doc.id || idx}
                        href={
                          doc.id
                            ? `https://www.infosubvenciones.es/bdnstrans/api/convocatorias/documentos?idDocumento=${doc.id}&vpd=GE`
                            : grant.urlOficial
                        }
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-sm"
                        style={{ justifyContent: 'flex-start' }}
                      >
                        <FileText size={14} />
                        <span>{doc.nombreFic || doc.descripcion || `Documento ${idx + 1}`}</span>
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* Raw Official Extract */}
              {rawTextSnippet && (
                <details>
                  <summary style={{ cursor: 'pointer', fontWeight: 600, fontSize: 13, color: 'var(--navy)' }}>
                    Ver extracto textual oficial de la convocatoria
                  </summary>
                  <div
                    className="prompt-preview"
                    style={{ marginTop: 10, maxHeight: 280, overflowY: 'auto' }}
                  >
                    {rawTextSnippet}
                  </div>
                </details>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
