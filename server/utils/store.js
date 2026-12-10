import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../../data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

export const DEFAULT_PROFILE = {
  nombre: 'Mi Organización',
  tipo: 'pyme',
  comunidadAutonoma: 'Comunidad de Madrid',
  provincia: 'Madrid',
  ambitoInteres: ['estatal', 'autonomica', 'local', 'europea'],
  sector: 'Tecnología y servicios digitales',
  cnae: '6201 - Actividades de programación informática',
  empleados: 18,
  facturacionAnual: '1.200.000 €',
  proyectos: ['digitalizacion', 'id', 'ia_datos', 'contratacion'],
  palabrasClave: 'inteligencia artificial, digitalización, ciberseguridad, innovación',
  capacidadCofinanciacion: '30% (hasta 150.000 €)',
  consorcioEuropeo: 'si_socio',
};

function defaultStore() {
  return {
    profile: { ...DEFAULT_PROFILE },
    savedGrants: [],
    checklists: {},
    savedPartners: [],
  };
}

function ensureStore() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    fs.writeFileSync(STORE_PATH, JSON.stringify(defaultStore(), null, 2), 'utf-8');
  }
}

export function readStore() {
  ensureStore();
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw);
    return {
      ...defaultStore(),
      ...parsed,
      profile: { ...DEFAULT_PROFILE, ...(parsed.profile || {}) },
    };
  } catch {
    return defaultStore();
  }
}

export function writeStore(nextData) {
  ensureStore();
  fs.writeFileSync(STORE_PATH, JSON.stringify(nextData, null, 2), 'utf-8');
  return nextData;
}
