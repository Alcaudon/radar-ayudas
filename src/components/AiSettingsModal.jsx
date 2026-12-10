import React, { useState } from 'react';
import { X, Sparkles, Shield } from 'lucide-react';

const PROVIDERS = [
  { id: 'gemini', label: 'Google Gemini', defaultModel: 'gemini-2.5-flash' },
  { id: 'openai', label: 'OpenAI', defaultModel: 'gpt-4o-mini' },
  { id: 'anthropic', label: 'Anthropic Claude', defaultModel: 'claude-3-5-haiku-latest' },
];

export default function AiSettingsModal({ aiConfig, serverAiConfigured, onSave, onClose }) {
  const [provider, setProvider] = useState(aiConfig?.provider || 'gemini');
  const [apiKey, setApiKey] = useState(aiConfig?.apiKey || '');
  const [model, setModel] = useState(aiConfig?.model || 'gemini-2.5-flash');

  const handleProviderChange = (nextProv) => {
    setProvider(nextProv);
    const found = PROVIDERS.find((p) => p.id === nextProv);
    if (found) setModel(found.defaultModel);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave({ provider, apiKey: apiKey.trim(), model: model.trim() });
    onClose();
  };

  const serverHasThis = Boolean(serverAiConfigured?.[provider]);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Configuración de IA opcional"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel">
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={17} color="var(--navy)" />
            <strong style={{ fontSize: 15 }}>IA Opcional para Análisis de Bases (Paso 5)</strong>
          </div>
          <button type="button" className="btn btn-icon btn-ghost" onClick={onClose}>
            <X size={17} />
          </button>
        </div>

        <form className="modal-body" onSubmit={handleSubmit}>
          <p className="cell-muted" style={{ margin: 0, lineHeight: 1.5 }}>
            El buscador, el scoring de encaje y el checklist básico son <strong>100% gratuitos</strong> y
            no necesitan ninguna clave. Opcionalmente, conecta tu clave de API para leer y auditar el
            texto completo de las bases reguladoras contra tu perfil.
          </p>

          <div className="form-field">
            <label className="form-label" htmlFor="ai-provider">
              Proveedor de IA
            </label>
            <select
              id="ai-provider"
              className="select"
              value={provider}
              onChange={(e) => handleProviderChange(e.target.value)}
            >
              {PROVIDERS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label} {serverAiConfigured?.[p.id] ? '(clave en servidor activa)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="ai-model">
              Modelo
            </label>
            <input
              id="ai-model"
              className="input"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="Ej. gemini-2.5-flash, gpt-4o-mini, claude-3-5-haiku-latest"
            />
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="ai-apikey">
              API Key {serverHasThis ? '(opcional: ya configurada en servidor)' : '(solo sesión local)'}
            </label>
            <input
              id="ai-apikey"
              type="password"
              className="input"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="Pega tu clave API (se guarda solo en sessionStorage del navegador)"
              autoComplete="off"
            />
          </div>

          <div className="official-notice" style={{ fontSize: 12 }}>
            <Shield size={16} style={{ flexShrink: 0 }} />
            <span>
              Tu clave nunca se guarda en disco ni en GitHub; solo vive en la sesión actual de tu
              navegador y se envía al backend al pulsar «Auditar bases con IA».
            </span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
            {apiKey && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setApiKey('');
                  onSave({ provider, apiKey: '', model });
                  onClose();
                }}
              >
                Borrar clave
              </button>
            )}
            <button type="submit" className="btn btn-primary btn-sm">
              Guardar configuración
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
