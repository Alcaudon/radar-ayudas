import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  Compass,
  Users,
  Building2,
  Bookmark,
  Sparkles,
  Radar,
} from 'lucide-react';
import { api } from './api.js';
import RadarView from './components/RadarView.jsx';
import CordisView from './components/CordisView.jsx';
import ProfileView from './components/ProfileView.jsx';
import SavedView from './components/SavedView.jsx';
import ChecklistDrawer from './components/ChecklistDrawer.jsx';
import AiSettingsModal from './components/AiSettingsModal.jsx';

function loadSessionAi() {
  try {
    const raw = sessionStorage.getItem('radar_ayudas_ai');
    return raw ? JSON.parse(raw) : { provider: 'gemini', apiKey: '', model: 'gemini-2.5-flash' };
  } catch {
    return { provider: 'gemini', apiKey: '', model: 'gemini-2.5-flash' };
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState('radar');
  const [profile, setProfile] = useState(null);
  const [savedGrants, setSavedGrants] = useState([]);
  const [savedPartners, setSavedPartners] = useState([]);
  const [checklists, setChecklists] = useState({});
  const [serverAiConfigured, setServerAiConfigured] = useState({});
  const [aiConfig, setAiConfig] = useState(loadSessionAi);
  const [showAiModal, setShowAiModal] = useState(false);

  const [searchParams, setSearchParams] = useState({
    query: 'digital',
    sources: ['bdns', 'eu'],
    ambito: 'todos',
    euProgramme: 'todos',
    windowDays: 90,
    onlyOpen: true,
    sortBy: 'deadline',
  });
  const [searchResult, setSearchResult] = useState(null);
  const [searching, setSearching] = useState(true);
  const [searchError, setSearchError] = useState('');

  const [selectedGrant, setSelectedGrant] = useState(null);
  const [toast, setToast] = useState('');

  const notify = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? '' : curr)), 3200);
  }, []);

  const runSearch = useCallback(async (paramsOverride, profileOverride = null) => {
    setSearching(true);
    setSearchError('');
    try {
      const payload = {
        ...(paramsOverride || searchParams),
        ...(profileOverride ? { profileOverride } : {}),
      };
      const res = await api.searchGrants(payload);
      setSearchResult(res);
    } catch (err) {
      setSearchError(err.message);
    } finally {
      setSearching(false);
    }
  }, [searchParams]);

  // Initial load: health, profile, saved items, and live initial search
  useEffect(() => {
    let mounted = true;
    Promise.all([api.health(), api.getProfile(), api.getSaved()])
      .then(([healthRes, profRes, savedRes]) => {
        if (!mounted) return;
        setServerAiConfigured(healthRes.serverAiConfigured || {});
        setProfile(profRes.profile);
        setSavedGrants(savedRes.savedGrants || []);
        setSavedPartners(savedRes.savedPartners || []);
        setChecklists(savedRes.checklists || {});
        runSearch(
          {
            query: 'digital',
            sources: ['bdns', 'eu'],
            ambito: 'todos',
            euProgramme: 'todos',
            windowDays: 90,
            onlyOpen: true,
            sortBy: 'deadline',
          },
          profRes.profile
        );
      })
      .catch((err) => {
        if (mounted) setSearchError(err.message);
      });
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const savedGrantIds = useMemo(() => new Set(savedGrants.map((g) => g.uid)), [savedGrants]);
  const savedPartnerIds = useMemo(
    () => new Set(savedPartners.map((p) => String(p.id))),
    [savedPartners]
  );

  const handleSaveProfile = async (nextProfile) => {
    const res = await api.saveProfile(nextProfile);
    setProfile(res.profile);
    notify('Perfil guardado. Recalculando encaje en tus convocatorias...');
    await runSearch(searchParams, res.profile);
  };

  const handleApplyPreset = async (presetData) => {
    const merged = { ...(profile || {}), ...presetData };
    await handleSaveProfile(merged);
  };

  const handleToggleSaveGrant = async (grant) => {
    if (savedGrantIds.has(grant.uid)) {
      const res = await api.deleteSavedGrant(grant.uid);
      setSavedGrants(res.savedGrants || []);
      notify('Convocatoria retirada de seguimiento');
    } else {
      const res = await api.saveGrant(grant);
      setSavedGrants(res.savedGrants || []);
      notify('Convocatoria guardada en seguimiento');
    }
  };

  const handleUpdateSavedGrant = async (uid, patch) => {
    const res = await api.updateSavedGrant(uid, patch);
    setSavedGrants(res.savedGrants || []);
    notify('Seguimiento actualizado');
  };

  const handleDeleteSavedGrant = async (uid) => {
    const res = await api.deleteSavedGrant(uid);
    setSavedGrants(res.savedGrants || []);
    notify('Convocatoria eliminada');
  };

  const handleTogglePartner = async (org) => {
    if (savedPartnerIds.has(String(org.id))) {
      const res = await api.deletePartner(org.id);
      setSavedPartners(res.savedPartners || []);
      notify('Socio eliminado de tu lista');
    } else {
      const res = await api.savePartner(org);
      setSavedPartners(res.savedPartners || []);
      notify('Socio guardado para posibles consorcios');
    }
  };

  const handleSaveAiConfig = (next) => {
    setAiConfig(next);
    try {
      sessionStorage.setItem('radar_ayudas_ai', JSON.stringify(next));
    } catch {}
    notify(next.apiKey ? `IA opcional activada (${next.provider})` : 'Configuración de IA actualizada');
  };

  const hasAiActive =
    Boolean(aiConfig?.apiKey) ||
    Boolean(serverAiConfigured?.[aiConfig?.provider || 'gemini']);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <button
            type="button"
            className="brand"
            onClick={() => setActiveTab('radar')}
          >
            <span className="brand-mark">
              <Radar size={18} />
            </span>
            <span>
              <span className="brand-title">RadarAyudas</span>
              <span className="brand-sub">BDNS · UE Funding &amp; Tenders · CORDIS · Grants.gov · KfW</span>
            </span>
          </button>

          <nav className="nav-tabs" aria-label="Navegación principal">
            <button
              id="nav-radar"
              type="button"
              className={`nav-tab ${activeTab === 'radar' ? 'active' : ''}`}
              onClick={() => setActiveTab('radar')}
            >
              <Compass size={15} />
              Radar de Ayudas
            </button>
            <button
              id="nav-cordis"
              type="button"
              className={`nav-tab ${activeTab === 'cordis' ? 'active' : ''}`}
              onClick={() => setActiveTab('cordis')}
            >
              <Users size={15} />
              Socios CORDIS
            </button>
            <button
              id="nav-profile"
              type="button"
              className={`nav-tab ${activeTab === 'profile' ? 'active' : ''}`}
              onClick={() => setActiveTab('profile')}
            >
              <Building2 size={15} />
              Mi Perfil
            </button>
            <button
              id="nav-saved"
              type="button"
              className={`nav-tab ${activeTab === 'saved' ? 'active' : ''}`}
              onClick={() => setActiveTab('saved')}
            >
              <Bookmark size={15} />
              Guardadas
              {savedGrants.length > 0 && <span className="nav-count">{savedGrants.length}</span>}
            </button>
          </nav>

          <div className="topbar-actions">
            <button
              id="open-ai-settings-btn"
              type="button"
              className="btn btn-sm"
              onClick={() => setShowAiModal(true)}
            >
              <Sparkles size={14} color={hasAiActive ? 'var(--fit-high-ink)' : 'var(--navy)'} />
              {hasAiActive ? `IA: ${aiConfig.provider}` : 'IA opcional'}
            </button>
          </div>
        </div>
      </header>

      <main className="main-container">
        {activeTab === 'radar' && (
          <RadarView
            profile={profile}
            searchParams={searchParams}
            setSearchParams={setSearchParams}
            searchResult={searchResult}
            loading={searching}
            error={searchError}
            onRunSearch={(params) => runSearch(params, profile)}
            onOpenDetail={(grant) => setSelectedGrant(grant)}
            savedIds={savedGrantIds}
            onToggleSave={handleToggleSaveGrant}
            onGoProfile={() => setActiveTab('profile')}
            onApplyPreset={handleApplyPreset}
            onNotify={notify}
          />
        )}

        {activeTab === 'cordis' && (
          <CordisView
            savedPartnerIds={savedPartnerIds}
            onTogglePartner={handleTogglePartner}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileView
            profile={profile}
            onSaveProfile={handleSaveProfile}
            onNotify={notify}
          />
        )}

        {activeTab === 'saved' && (
          <SavedView
            savedGrants={savedGrants}
            savedPartners={savedPartners}
            checklists={checklists}
            onOpenDetail={(grant) => setSelectedGrant(grant)}
            onUpdateGrant={handleUpdateSavedGrant}
            onDeleteGrant={handleDeleteSavedGrant}
            onDeletePartner={async (id) => {
              const res = await api.deletePartner(id);
              setSavedPartners(res.savedPartners || []);
              notify('Socio eliminado');
            }}
          />
        )}
      </main>

      <footer className="footer">
        <div className="footer-inner">
          <span>
            RadarAyudas consulta APIs públicas oficiales en tiempo real (infosubvenciones.es, EC
            Funding &amp; Tenders, CORDIS, Grants.gov y KfW).
          </span>
          <span>
            La referencia vinculante es siempre la sede electrónica o portal oficial de cada convocatoria.
          </span>
        </div>
      </footer>

      {selectedGrant && (
        <ChecklistDrawer
          grant={selectedGrant}
          profile={profile}
          aiConfig={aiConfig}
          serverAiConfigured={serverAiConfigured}
          isSaved={savedGrantIds.has(selectedGrant.uid)}
          onToggleSave={handleToggleSaveGrant}
          onOpenAiSettings={() => setShowAiModal(true)}
          onClose={() => {
            setSelectedGrant(null);
            // Refresh checklists count after drawer interaction
            api.getSaved().then((s) => setChecklists(s.checklists || {})).catch(() => {});
          }}
          onNotify={notify}
        />
      )}

      {showAiModal && (
        <AiSettingsModal
          aiConfig={aiConfig}
          serverAiConfigured={serverAiConfigured}
          onSave={handleSaveAiConfig}
          onClose={() => setShowAiModal(false)}
        />
      )}

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
