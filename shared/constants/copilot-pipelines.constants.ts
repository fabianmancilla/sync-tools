import type { PipelineDef } from '../types/copilot-pipeline.types'

export const PIPELINE_DEFS: PipelineDef[] = [
  {
    id: 'full_analysis',
    name: 'Analisis Completo',
    description:
      'Ejecuta resumen + gaps + riesgo + dependencias + actividad y sintetiza resultados',
    triggerPatterns: [
      /an[aá]lisis completo/i,
      /diagnostico del proyecto/i,
      /c[oó]mo est[aá] el proyecto/i,
      /estado general del proyecto/i,
      /analiza todo el proyecto/i,
      /reporte completo/i,
    ],
    requiresFeatureId: false,
    steps: [
      {
        id: 'summary',
        label: 'Resumen general',
        toolName: 'get_project_summary',
        buildArgs: () => ({}),
      },
      { id: 'gaps', label: 'Analisis de gaps', toolName: 'analyze_gaps', buildArgs: () => ({}) },
      {
        id: 'risks',
        label: 'Analisis de riesgo',
        toolName: 'get_risk_analysis',
        buildArgs: () => ({}),
      },
      { id: 'deps', label: 'Dependencias', toolName: 'get_dependencies', buildArgs: () => ({}) },
      {
        id: 'activity',
        label: 'Actividad reciente',
        toolName: 'get_activity_summary',
        buildArgs: () => ({ days: 14 }),
      },
    ],
    synthesisPrompt:
      'Con los datos recopilados del proyecto, genera un reporte conciso en markdown con: 1) Estado general (progreso, modulos activos), 2) Top 3 riesgos criticos, 3) Gaps estructurales mas importantes, 4) Dependencias clave, 5) Actividad reciente relevante, 6) 3 recomendaciones accionables priorizadas. Se directo y usa datos exactos.',
  },
  {
    id: 'scaffold_module',
    name: 'Scaffold de Modulo',
    description: 'Crea un modulo con vistas y estructura basica',
    triggerPatterns: [
      /scaffold/i,
      /crea(?:r)? (?:la )?estructura (?:de|del|para|inicial)/i,
      /genera(?:r)? (?:el )?esqueleto/i,
      /arma(?:r)? (?:el )?m[oó]dulo/i,
    ],
    requiresFeatureId: false,
    steps: [
      {
        id: 'list',
        label: 'Verificar modulos existentes',
        toolName: 'list_features',
        buildArgs: () => ({}),
      },
    ],
    synthesisPrompt:
      'El usuario quiere crear una estructura nueva (scaffold). Con la lista actual de modulos, genera una respuesta que: 1) Confirme los modulos existentes, 2) Sugiera la estructura a crear basada en el mensaje del usuario, 3) Pregunta si debe proceder. NO crees nada aun — solo proporciona el plan para que el usuario confirme.',
  },
  {
    id: 'documentation',
    name: 'Documentacion de Modulos',
    description: 'Genera documentacion para los modulos del proyecto',
    triggerPatterns: [
      /documenta(?:r)? (?:los |el )?(?:m[oó]dulos?|proyecto)/i,
      /genera(?:r)? documentaci[oó]n/i,
      /genera(?:r)? briefs?/i,
    ],
    requiresFeatureId: false,
    steps: [
      {
        id: 'summary',
        label: 'Resumen del proyecto',
        toolName: 'get_project_summary',
        buildArgs: () => ({}),
      },
      { id: 'list', label: 'Lista de modulos', toolName: 'list_features', buildArgs: () => ({}) },
    ],
    synthesisPrompt:
      'Con la informacion del proyecto y sus modulos, genera un resumen de documentacion que incluya: descripcion de cada modulo, sus vistas principales, y que datos o brief se podria generar para cada uno. Sugiere al usuario cuales modulos necesitan mas documentacion.',
  },
  {
    id: 'enrichment',
    name: 'Enriquecimiento Masivo',
    description: 'Detecta elementos sin keywords o descripcion y sugiere enriquecerlos',
    triggerPatterns: [
      /enrique(?:cer|cimiento)/i,
      /completar? (?:los )?(?:keywords|datos|informaci[oó]n)/i,
      /elementos? (?:sin|incompletos)/i,
      /mejorar? (?:la )?cobertura/i,
    ],
    requiresFeatureId: false,
    steps: [
      {
        id: 'summary',
        label: 'Resumen del proyecto',
        toolName: 'get_project_summary',
        buildArgs: () => ({}),
      },
      {
        id: 'gaps',
        label: 'Detectar gaps de cobertura',
        toolName: 'analyze_gaps',
        buildArgs: () => ({}),
      },
    ],
    synthesisPrompt:
      'Analiza los gaps encontrados para identificar elementos que necesitan enriquecimiento (keywords, descripciones, naturalezas faltantes). Presenta: 1) Cuantos elementos estan incompletos, 2) Los mas criticos, 3) Sugiere usar generate_keywords o update_feature para completarlos. Ofrece ejecutar las acciones.',
  },
  {
    id: 'diagnostic',
    name: 'Diagnostico de Salud',
    description: 'Diagnostico profundo con analisis de gaps, riesgo y recomendaciones IA',
    triggerPatterns: [
      /diagn[oó]stico/i,
      /salud del proyecto/i,
      /(?:health|check).?(?:up|del proyecto)/i,
      /revisi[oó]n (?:profunda|completa|general)/i,
    ],
    requiresFeatureId: false,
    steps: [
      {
        id: 'summary',
        label: 'Resumen general',
        toolName: 'get_project_summary',
        buildArgs: () => ({}),
      },
      { id: 'gaps', label: 'Gaps estructurales', toolName: 'analyze_gaps', buildArgs: () => ({}) },
      { id: 'risks', label: 'Riesgos', toolName: 'get_risk_analysis', buildArgs: () => ({}) },
      {
        id: 'activity',
        label: 'Actividad reciente',
        toolName: 'get_activity_summary',
        buildArgs: () => ({ days: 30 }),
      },
    ],
    synthesisPrompt:
      'Genera un diagnostico de salud del proyecto en formato medico-metaforico: 1) Estado vital (general), 2) Sintomas (gaps y riesgos), 3) Historial reciente (actividad), 4) Prescripcion (3-5 acciones concretas priorizadas). Se creativo con la metafora pero preciso con los datos.',
  },
]

export const PIPELINE_IDS = PIPELINE_DEFS.map((p) => p.id)
