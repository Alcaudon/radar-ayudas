# RadarAyudas

Aplicación web full-stack para descubrir, filtrar, evaluar y verificar **ayudas y subvenciones públicas** en tiempo real desde bases de datos oficiales, adaptada al perfil de tu organización.

## Fuentes oficiales integradas (sin claves de pago)

- **España — BDNS (`infosubvenciones.es`)**: Convocatorias estatales, autonómicas y locales con enriquecimiento en directo de estado real (`abierto`), fechas de inicio/cierre, presupuesto total, beneficiarios, enlaces a bases reguladoras y documentos adjuntos.
- **Unión Europea — Funding & Tenders Portal**: Convocatorias y topics abiertos o próximos de Horizonte Europa, Europa Digital, LIFE, Erasmus+, EU4Health y CEF, con detección de consorcio, presupuesto por proyecto y elegibilidad de PYME coordinadora.
- **UE — CORDIS**: Buscador en directo de proyectos europeos ya financiados y organizaciones participantes para localizar socios y coordinadores de consorcio.
- **EE. UU. — Grants.gov**: Convocatorias federales abiertas y previstas (`search2` + `fetchOpportunity`).
- **Alemania — KfW**: Programas de financiación y préstamos bonificados desde el catálogo oficial de `kfw.de`.

## Funcionalidades principales

1. **Perfil de organización**: Guarda tipo de entidad, Comunidad Autónoma, CNAE/sector, tamaño, proyectos a financiar, capacidad de cofinanciación y disponibilidad para consorcios (incluye plantillas rápidas y exportación como prompt).
2. **Buscador unificado y Top 3 prioritarias**: Filtra por ventana temporal (30/60/90 días), ámbito administrativo o programa UE, ordena por fecha de cierre y calcula automáticamente el **encaje (Alto / Medio / Bajo)** con justificación en una frase y fecha límite recomendada para iniciar la preparación.
3. **Paso 5 — Verificador de bases y checklist**: Panel interactivo con los datos oficiales de cada convocatoria, alertas de incompatibilidad con tu perfil, enlaces a las bases oficiales y un **modo híbrido** que funciona gratis por reglas y permite conectar opcionalmente **Gemini, OpenAI o Anthropic** para auditar el texto completo de las bases.
4. **Exportación y seguimiento**: Exporta resultados en **CSV** o **Markdown**, guarda convocatorias con estado y notas internas, y gestiona tus socios candidatos de CORDIS.

## Instalación y uso local

```bash
npm install
npm run build
npm start
```

Abre `http://localhost:3001` en tu navegador (o ejecuta `npm run dev` para modo desarrollo con Vite en el puerto `5173` y API Express en el `3001`).

### Variables de entorno opcionales

- `PORT` (por defecto `3001`)
- `GEMINI_API_KEY`, `OPENAI_API_KEY` o `ANTHROPIC_API_KEY` (opcionales; también puedes introducir tu clave solo para la sesión actual desde el botón **IA opcional** en la interfaz).

> **Aviso importante**: La referencia vinculante es siempre el portal oficial o la sede electrónica del organismo convocante. Ningún conector sustituye la lectura de las bases oficiales ni presenta solicitudes en tu nombre.
