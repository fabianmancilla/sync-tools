# Fase 5: AI Intelligence

> An谩lisis inteligente + Insights autom谩ticos + Documentaci贸n generada
> Requiere: Copilot mejorado (Fase 2) + Activity Feed (Fase 4).

---

## 5.1 Detecci贸n de Gaps

### 5.1.1 An谩lisis de Cobertura Funcional
**Objetivo**: Identificar agujeros en la estructura del proyecto autom谩ticamente.

**Tareas**:
- [ ] Crear `GapAnalysisService` que analice el 谩rbol de features y detecte:
  - **M贸dulos sin vistas**: contenedores vac铆os o con solo 1 hijo
  - **Vistas sin pantallas**: vistas que no tienen ninguna feature de naturaleza "Pantalla"
  - **Acciones hu茅rfanas**: acciones que no est谩n dentro de un flujo o vista
  - **Flujos incompletos**: flujos con menos de 2 pasos definidos
  - **Desequilibrio jer谩rquico**: m贸dulos con 20+ hijos vs m贸dulos con 1-2 (sugiere reorganizaci贸n)
  - **Patrones t铆picos faltantes**: login sin logout, crear sin eliminar, formulario sin validaci贸n
- [ ] Usar LLM para an谩lisis sem谩ntico avanzado (comparar contra patrones comunes de apps)
- [ ] Fallback sin IA: solo heur铆sticas basadas en contadores y estructura
- [ ] Resultado: lista priorizada de sugerencias con raz贸n y acci贸n recomendada

**Criterios de aceptaci贸n**:
- An谩lisis completa en < 5s para proyectos de 500 features
- Sugerencias son accionables (no gen茅ricas como "agrega m谩s features")
- Funciona sin IA (heur铆sticas locales dan resultados 煤tiles)
- No genera falsos positivos molestos (priorizar precisi贸n sobre recall)

**Archivos afectados**: nuevo servicio, IPC handler, copilot tool (nueva)

---

### 5.1.2 UI de Sugerencias de Gaps
**Objetivo**: Presentar los gaps de forma no invasiva y accionable.

**Tareas**:
- [x] Crear componente `GapInsights` (panel o secci贸n colapsable):
  - Cada sugerencia tiene: icono de severidad (info/warning), descripci贸n, acci贸n sugerida
  - Bot贸n "Crear" que abre dialog pre-rellenado con la feature sugerida
  - Bot贸n "Ignorar" que oculta la sugerencia (persistente)
  - Bot贸n "Analizar" para re-ejecutar el an谩lisis manualmente
- [x] Ubicaciones posibles:
  - Widget en Dashboard (top 5 gaps + dialog "Ver todos")
  - Tool del copilot: `analyze_gaps` (ya implementado en 5.1.1)
- [x] Dismissed gaps persistidos en localStorage per-project

**Criterios de aceptaci贸n**:
- Sugerencias ignoradas no reaparecen
- "Crear" pre-rellena nombre, padre y naturaleza correctamente
- An谩lisis se ejecuta en background (no bloquea UI)

**Archivos afectados**: nuevo componente, Dashboard, NatureLupa, copilot tools

---

## 5.2 Score de Riesgo

### 5.2.1 C谩lculo de Risk Score por Feature
**Objetivo**: Priorizar atenci贸n en features de alto riesgo.

**Tareas**:
- [x] Definir f贸rmula de riesgo (3 dimensiones):
  - **Complejidad**: n煤mero de hijos + profundidad + n煤mero de naturalezas distintas en sub谩rbol
  - **Actividad**: frecuencia de cambios recientes (del Activity Feed de Fase 4)
  - **Cobertura**: % de hijos con descripci贸n + % con naturaleza asignada
- [x] F贸rmula: `risk = complexity_score * change_frequency / coverage_score`
  - Normalizar cada dimensi贸n a 0-1 antes de combinar
- [x] Categorizar: Bajo (0-0.3), Medio (0.3-0.6), Alto (0.6-1.0)
- [x] Crear `RiskAnalysisService` que calcule scores para todo el proyecto
- [x] Almacenar en cach茅 (recalcular cada 5 minutos o al cambiar features)

**Criterios de aceptaci贸n**:
- Score es reproducible (mismos datos = mismo score)
- Features completadas tienen risk score m谩s bajo autom谩ticamente
- C谩lculo de todo el proyecto < 1s

**Archivos afectados**: nuevo servicio, tipos compartidos

---

### 5.2.2 Visualizaci贸n de Riesgo
**Objetivo**: Hacer visible d贸nde concentrar esfuerzos.

**Tareas**:
- [x] Indicador sutil de riesgo en tree items:
  - Dot de color (verde/谩mbar/rojo) al lado del nombre
  - Solo visible al hover o como opci贸n configurable
- [x] Widget de riesgo en Dashboard:
  - Top 5 features de mayor riesgo con detalles
  - Distribuci贸n general (pie chart: bajo/medio/alto)
- [x] Tooltip de riesgo al hover: "Riesgo alto: alta complejidad (12 hijos), cambios frecuentes (8 esta semana), baja cobertura (40% sin descripci贸n)"
- [x] Tool del copilot: `get_risk_analysis` que devuelve top features riesgosas

**Criterios de aceptaci贸n**:
- Indicadores no saturan visualmente el 谩rbol
- Tooltip explica POR QU脡 el riesgo es alto (no solo el n煤mero)
- Informaci贸n 煤til para tomar decisiones de priorizaci贸n

**Archivos afectados**: `feature-tree-item.tsx`, Dashboard, copilot tools

---

## 5.3 Dependencias Inferidas

### 5.3.1 An谩lisis de Co-cambio (Git-Based)
**Objetivo**: Detectar features que siempre se modifican juntas.

**Tareas**:
- [ ] Crear `DependencyAnalysisService` que:
  - Analice historial de Activity Feed (qu茅 features se modifican en la misma sesi贸n)
  - Detecte patrones de co-cambio: "Cada vez que se modifica Login, tambi茅n se modifica Registro"
  - Calcule fuerza de relaci贸n: co-cambios / total cambios (0-1)
  - Filtre relaciones d茅biles (< 0.3) para evitar ruido
- [ ] Usar LLM para an谩lisis sem谩ntico complementario:
  - Analizar nombres y descripciones para inferir dependencias l贸gicas
  - "Validar Credenciales" probablemente depende de "Formulario de Login"
- [ ] Resultado: grafo de dependencias (lista de edges con peso)

**Criterios de aceptaci贸n**:
- An谩lisis basado en actividad real (no solo sem谩ntica)
- No genera relaciones espurias entre features no relacionadas
- Funciona sin IA (solo actividad) con resultados razonables

**Archivos afectados**: nuevo servicio, Activity Feed como fuente de datos

---

### 5.3.2 Visualizaci贸n de Dependencias
**Objetivo**: Mostrar relaciones entre features de forma explorable.

**Tareas**:
- [ ] Secci贸n "Relacionados" en FeatureDetailPanel:
  - Lista de features frecuentemente co-modificadas
  - Indicador de fuerza de relaci贸n (fuerte/moderada)
  - Click navega a la feature relacionada
- [ ] Vista de grafo (futura, opcional):
  - Nodos = features, edges = dependencias
  - Tama帽o de nodo = importancia, grosor de edge = fuerza de relaci贸n
  - Librer铆a: `react-force-graph` o `d3-force`
- [ ] Tool del copilot: `get_dependencies` que lista features relacionadas

**Criterios de aceptaci贸n**:
- Secci贸n "Relacionados" no aparece si no hay dependencias detectadas
- Informaci贸n 煤til para entender impacto de cambios
- Vista de grafo es explorable (zoom, pan, click en nodos)

**Archivos afectados**: `feature-detail-panel.tsx`, nuevo componente de grafo, copilot tools

---

## 5.4 Documentaci贸n Auto-generada

### 5.4.1 Feature Brief por M贸dulo
**Objetivo**: Generar documentaci贸n actualizada autom谩ticamente.

**Tareas**:
- [x] Bot贸n "Generar documentaci贸n" en NatureLupa (para nodos con hijos)
- [x] LLM genera "Feature Brief" con:
  - **Prop贸sito**: para qu茅 sirve este m贸dulo/vista (inferido de nombre + descripci贸n + hijos)
  - **Estructura**: 谩rbol resumido de hijos organizados por naturaleza
  - **Pantallas**: listado de pantallas con descripci贸n breve
  - **Flujos principales**: secuencia de acciones/flujos detectados
  - **Estados**: estados relevantes y sus transiciones (si existen)
  - **Dependencias**: features relacionadas (de 5.3) — pendiente hasta 5.3.1
  - **Cobertura**: % con descripci贸n, % con naturaleza, gaps detectados
- [x] Formato Markdown exportable
- [x] Copiar al clipboard o descargar como .md
- [x] Tool del copilot: `generate_docs` para un m贸dulo espec铆fico

**Criterios de aceptaci贸n**:
- Documento es 煤til para onboarding de nuevos miembros del equipo
- Se genera en < 10s para m贸dulos de hasta 50 features
- Funciona sin IA (template est谩tico con datos del 谩rbol, sin an谩lisis sem谩ntico)

**Archivos afectados**: nuevo servicio, NatureLupa, copilot tools

---

### 5.4.2 Resumen Ejecutivo del Proyecto
**Objetivo**: Overview autom谩tico de todo el proyecto.

**Tareas**:
- [ ] Bot贸n "Generar resumen" en Project Overview
- [ ] LLM genera documento con:
  - **Descripci贸n general**: qu茅 hace el proyecto (inferido de m贸dulos + features)
  - **Arquitectura funcional**: m贸dulos principales y su prop贸sito
  - **Estado actual**: distribuci贸n de estados + progreso general
  - **脕reas de riesgo**: top 3 features de mayor riesgo (de 5.2)
  - **Gaps identificados**: top 3 sugerencias (de 5.1)
  - **Actividad reciente**: resumen de cambios 煤ltimos 7 d铆as (de Activity Feed)
- [ ] Exportar como Markdown o PDF
- [ ] Programar generaci贸n autom谩tica semanal (electron-store schedule)

**Criterios de aceptaci贸n**:
- Resumen es 煤til para stakeholders no t茅cnicos
- Se actualiza con cada cambio significativo
- Export PDF mantiene formato legible

**Archivos afectados**: nuevo servicio, Project Overview UI, scheduler

---

## 5.5 Nuevos Copilot Tools

### 5.5.1 Tools de An谩lisis
**Objetivo**: Hacer accesibles los an谩lisis desde el copilot conversacional.

**Tareas**:
- [x] `analyze_gaps`: ejecuta an谩lisis de gaps y devuelve sugerencias
- [x] `get_risk_analysis`: devuelve top N features por riesgo con explicaci贸n
- [ ] `get_dependencies`: lista features relacionadas por co-cambio (requiere 5.3.1)
- [x] `generate_docs`: genera Feature Brief para un m贸dulo (requiere 5.4.1)
- [x] `get_activity_summary`: resumen de actividad por rango de fechas
- [x] Actualizar system prompt del copilot con descripciones de nuevos tools
- [x] Actualizar l铆mite de tools y aliases/fuzzy matching

**Criterios de aceptaci贸n**:
- El usuario puede pedir "analiza mi proyecto" y obtener insights 煤tiles
- Tools de an谩lisis no modifican datos (son read-only, sin confirmaci贸n)
- Resultados formateados para lectura en chat (no JSON crudo)

**Archivos afectados**: `copilot-tools.ts`, system prompt, types

---

## Orden de Implementaci贸n Sugerido

```
5.1.1 An谩lisis de Gaps (backend)       鈹? Fundamento, sin dependencias
5.1.2 UI de Gaps                        鈹? Requiere backend de gaps
5.2.1 Risk Score (backend)              鈹? Requiere Activity Feed (Fase 4)
5.2.2 Visualizaci贸n de Riesgo           鈹? Requiere Risk Score
5.5.1 Copilot Tools de An谩lisis         鈹? Integra gaps + risk en copilot
5.4.1 Feature Brief                     鈹? Requiere gaps + risk como input
5.3.1 Dependencias (backend)            鈹? Requiere Activity Feed con historial
5.3.2 Visualizaci贸n de Dependencias     鈹? Requiere backend de dependencias
5.4.2 Resumen Ejecutivo                 鈹? Requiere todo lo anterior
```

---

## Consideraciones T茅cnicas

### Costos de IA
- An谩lisis de gaps y docs usan LLM 鈫? costo por request
- Implementar cach茅 agresivo: resultados v谩lidos por 1 hora (o hasta cambio de features)
- Modo offline: todas las features tienen fallback sin IA (heur铆sticas, templates est谩ticos)

### Rendimiento
- Risk score se calcula incrementalmente (no recalcular todo el 谩rbol)
- Dependencias se recalculan solo cuando Activity Feed tiene nuevos eventos
- An谩lisis de gaps usa cach茅 invalidado por cambios en features

### Extensibilidad
- Nuevos an谩lisis siguen el mismo patr贸n: Service + UI + Copilot Tool
- Resultados se exponen via IPC para cualquier vista que los necesite
- Formato de output estandarizado para f谩cil integraci贸n en Dashboard
