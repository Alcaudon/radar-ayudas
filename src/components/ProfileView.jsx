import React, { useState, useEffect } from 'react';
import { Save, Copy, Sparkles, Check } from 'lucide-react';
import {
  CCAA_LIST,
  ORG_TYPES,
  PROJECT_TYPES,
  PROFILE_PRESETS,
  formatProfileAsPrompt,
} from '../api.js';

export default function ProfileView({ profile, onSaveProfile, onNotify }) {
  const [form, setForm] = useState(profile || {});
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (profile) setForm(profile);
  }, [profile]);

  const toggleProject = (projId) => {
    const current = Array.isArray(form.proyectos) ? form.proyectos : [];
    const next = current.includes(projId)
      ? current.filter((p) => p !== projId)
      : [...current, projId];
    setForm({ ...form, proyectos: next });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveProfile(form);
    } finally {
      setSaving(false);
    }
  };

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(formatProfileAsPrompt(form));
      setCopied(true);
      onNotify('Perfil copiado como plantilla de prompt');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify('No se pudo copiar al portapapeles');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Perfil de tu Organización</h1>
          <p className="page-lead">
            Paso 2 del flujo: define quién eres una sola vez. RadarAyudas usa estos datos para
            calcular el encaje (Alto / Medio / Bajo), detectar incompatibilidades y priorizar tus
            convocatorias.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {PROFILE_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              className="btn btn-sm"
              onClick={() => setForm({ ...form, ...preset.data })}
            >
              <Sparkles size={13} />
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <div className="two-col-layout">
        <form className="surface form-card" onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="form-field full">
              <label className="form-label" htmlFor="org-nombre">
                Nombre de la organización
              </label>
              <input
                id="org-nombre"
                className="input"
                value={form.nombre || ''}
                onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                placeholder="Ej. Mi Empresa S.L., Grupo de Investigación..."
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="org-tipo">
                Tipo de entidad
              </label>
              <select
                id="org-tipo"
                className="select"
                value={form.tipo || 'pyme'}
                onChange={(e) => setForm({ ...form, tipo: e.target.value })}
              >
                {ORG_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="org-ccaa">
                Comunidad Autónoma (sede fiscal)
              </label>
              <select
                id="org-ccaa"
                className="select"
                value={form.comunidadAutonoma || 'Comunidad de Madrid'}
                onChange={(e) => setForm({ ...form, comunidadAutonoma: e.target.value })}
              >
                {CCAA_LIST.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="org-provincia">
                Provincia / Municipio
              </label>
              <input
                id="org-provincia"
                className="input"
                value={form.provincia || ''}
                onChange={(e) => setForm({ ...form, provincia: e.target.value })}
                placeholder="Ej. Madrid, Barcelona, Sevilla..."
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="org-cnae">
                CNAE / Código de actividad
              </label>
              <input
                id="org-cnae"
                className="input"
                value={form.cnae || ''}
                onChange={(e) => setForm({ ...form, cnae: e.target.value })}
                placeholder="Ej. 6201 - Programación informática"
              />
            </div>

            <div className="form-field full">
              <label className="form-label" htmlFor="org-sector">
                Sector y actividad principal
              </label>
              <input
                id="org-sector"
                className="input"
                value={form.sector || ''}
                onChange={(e) => setForm({ ...form, sector: e.target.value })}
                placeholder="Ej. Desarrollo de software, industria agroalimentaria, energías renovables..."
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="org-empleados">
                Número de empleados
              </label>
              <input
                id="org-empleados"
                type="number"
                min="0"
                className="input"
                value={form.empleados ?? ''}
                onChange={(e) => setForm({ ...form, empleados: Number(e.target.value) })}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="org-facturacion">
                Facturación anual aproximada
              </label>
              <input
                id="org-facturacion"
                className="input"
                value={form.facturacionAnual || ''}
                onChange={(e) => setForm({ ...form, facturacionAnual: e.target.value })}
                placeholder="Ej. 1.200.000 €"
              />
            </div>

            <div className="form-field full">
              <span className="form-label">Proyectos que queremos financiar</span>
              <div className="pill-select-grid">
                {PROJECT_TYPES.map((proj) => {
                  const selected = (form.proyectos || []).includes(proj.id);
                  return (
                    <button
                      key={proj.id}
                      type="button"
                      className={`pill-option ${selected ? 'selected' : ''}`}
                      onClick={() => toggleProject(proj.id)}
                    >
                      {proj.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="form-field full">
              <label className="form-label" htmlFor="org-keywords">
                Palabras clave específicas de tus proyectos
              </label>
              <input
                id="org-keywords"
                className="input"
                value={form.palabrasClave || ''}
                onChange={(e) => setForm({ ...form, palabrasClave: e.target.value })}
                placeholder="Ej. inteligencia artificial, ciberseguridad, gemelo digital, eficiencia energética"
              />
              <span className="form-help">
                Separadas por comas. Se usan para mejorar la puntuación de encaje automáticamente.
              </span>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="org-cofinanciacion">
                Capacidad de cofinanciación
              </label>
              <input
                id="org-cofinanciacion"
                className="input"
                value={form.capacidadCofinanciacion || ''}
                onChange={(e) => setForm({ ...form, capacidadCofinanciacion: e.target.value })}
                placeholder="Ej. 30% (hasta 150.000 €)"
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="org-consorcio">
                Socios posibles (consorcios UE)
              </label>
              <select
                id="org-consorcio"
                className="select"
                value={form.consorcioEuropeo || 'si_socio'}
                onChange={(e) => setForm({ ...form, consorcioEuropeo: e.target.value })}
              >
                <option value="si_socio">Sí — podemos participar como socios</option>
                <option value="si_coordinador">Sí — podemos coordinar o ser socios</option>
                <option value="no">No — solo solicitudes individuales</option>
              </select>
            </div>
          </div>

          <div style={{ marginTop: 22, display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button id="save-profile-btn" type="submit" className="btn btn-primary" disabled={saving}>
              <Save size={15} />
              {saving ? 'Guardando...' : 'Guardar perfil y recalcular encaje'}
            </button>
          </div>
        </form>

        {/* Prompt Template Preview */}
        <aside className="surface form-card">
          <div className="section-header" style={{ marginBottom: 10 }}>
            <h2 className="section-title" style={{ fontSize: 17 }}>
              Ficha lista para copiar en tu IA
            </h2>
          </div>
          <p className="cell-muted" style={{ marginTop: 0, marginBottom: 12 }}>
            Formato exacto recomendado para guardar en un proyecto de Claude o ChatGPT si también
            usas conectores externos.
          </p>
          <div className="prompt-preview">{formatProfileAsPrompt(form)}</div>
          <button
            id="copy-profile-prompt-btn"
            type="button"
            className="btn"
            style={{ width: '100%', marginTop: 12 }}
            onClick={handleCopyPrompt}
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {copied ? 'Copiado al portapapeles' : 'Copiar perfil como prompt'}
          </button>
        </aside>
      </div>
    </div>
  );
}
