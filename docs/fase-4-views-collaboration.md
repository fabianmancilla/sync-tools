# Fase 4: Views & Collaboration

> Vistas m煤ltiples + Activity Feed + Export enriquecido + Comentarios
> Requiere: Virtual scrolling de Fase 1.

---

## 4.1 Vistas M煤ltiples

### 4.1.1 Vista Kanban (por Estado)
**Objetivo**: Visualizar features agrupadas por estado en columnas arrastrables.

**Tareas**:
- [x] Crear componente `KanbanBoard` con columnas por estado: Pending, Active, Completed, Paused
- [x] Cada columna muestra cards con: nombre, naturaleza badge, m贸dulo padre
- [x] Drag & drop entre columnas para cambiar estado (reutilizar @dnd-kit de Fase 1)
- [ ] Drag & drop dentro de columna para reordenar
- [ ] Filtros persistentes aplicados tambi茅n en Kanban:
  - Por naturaleza (solo Pantallas, solo Acciones, etc.)
  - Por m贸dulo/vista padre
  - Por keywords
- [x] Contador de items por columna en header
- [x] Columnas colapsables (para ocultar "Completed" por ejemplo)

**Criterios de aceptaci贸n**:
- Mover card entre columnas actualiza estado en DB instant谩neamente
- Filtros aplicados en vista jer谩rquica se mantienen al cambiar a Kanban
- Virtual scroll dentro de columnas con muchos items (30+)
- Cambio de vista instant谩neo (no recarga datos)

**Archivos afectados**: nuevo componente `kanban-board.tsx`, `features/index.tsx`, view toggle

---

### 4.1.2 Vista Dashboard (M茅tricas)
**Objetivo**: Resumen visual del estado del proyecto en un golpe de vista.

**Tareas**:
- [x] Crear componente `ProjectDashboard` con grid de widgets:
  - **Distribuci贸n por estado**: Pie/donut chart (Pending/Active/Completed/Paused)
  - **Distribuci贸n por naturaleza**: Bar chart horizontal (cu谩ntas Pantallas, Acciones, etc.)
  - **Progreso por m贸dulo**: Progress bars apiladas (% completado por m贸dulo)
  - **Resumen num茅rico**: Total features, completados, pendientes, profundidad m谩xima
  - **Actividad reciente**: 煤ltimos 10 cambios (preview del Activity Feed)
- [x] Permitir colapsar/expandir widgets individuales
- [x] Responsive: reflow autom谩tico en pantallas estrechas
- [x] Datos calculados en real-time desde features existentes (sin tabla separada)

**Criterios de aceptaci贸n**:
- Dashboard se actualiza autom谩ticamente cuando cambian features
- Charts son legibles en modo claro y oscuro
- Carga en < 200ms para proyectos de 500 features

**Archivos afectados**: nuevo componente `project-dashboard.tsx`, posible librer铆a de charts (recharts o similar)

---

### 4.1.3 Infraestructura de Vistas
**Objetivo**: Arquitectura extensible para agregar nuevas vistas f谩cilmente.

**Tareas**:
- [x] Refactorizar `SegmentedControl` de vista para soportar N opciones:
  - Jer谩rquica (actual)
  - Plana (actual)
  - Kanban (nueva)
  - Dashboard (nueva)
- [x] Crear type `ViewMode = 'hierarchical' | 'flat' | 'kanban' | 'dashboard'`
- [x] Persistir 煤ltima vista seleccionada por proyecto (localStorage)
- [x] Filtros compartidos entre vistas (mismo estado de filtros sin importar la vista)
- [x] Registrar vistas en Command Palette: "Cambiar a vista Kanban"
- [x] Atajos de teclado: `Cmd/Ctrl+1/2/3/4` para cambiar vista

**Criterios de aceptaci贸n**:
- Agregar una nueva vista requiere solo crear el componente y registrarlo
- Cambio de vista es instant谩neo (no recarga de datos)
- Filtros persisten entre cambios de vista

**Archivos afectados**: `features/index.tsx`, SegmentedControl, electron-store, Command Palette

---

### 4.1.4 Vista Timeline (Futuro)
**Objetivo**: Visualizaci贸n temporal cuando se agreguen fechas a features.

> **Nota**: Esta vista queda dise帽ada pero no se implementa hasta que el modelo de datos
> incluya `start_date` y `due_date` en features. Documentar para futura referencia.

**Pre-requisitos**:
- [ ] Agregar campos `start_date` y `due_date` a tabla features (migraci贸n de schema)
- [ ] UI de selecci贸n de fechas en detail panel
- [ ] Componente Gantt/Timeline basado en `react-gantt-timeline` o similar

---

## 4.2 Activity Feed

### 4.2.1 Sistema de Eventos
**Objetivo**: Registrar todas las acciones sobre features para historial.

**Tareas**:
- [x] Crear tabla `project_activity`:
  ```sql
  id INTEGER PRIMARY KEY,
  project_id TEXT NOT NULL,
  action_type TEXT NOT NULL,  -- feature_created, feature_updated, feature_deleted,
                              -- status_changed, feature_moved, nature_changed,
                              -- import_completed, bulk_update
  feature_id TEXT,            -- NULL para acciones de proyecto
  feature_name TEXT,          -- Snapshot del nombre (para referencia si se elimina)
  changes_json TEXT,          -- { field: "status", old: "active", new: "completed" }
  created_at TEXT NOT NULL
  ```
- [x] Migraci贸n de schema (incrementar SCHEMA_VERSION)
- [x] Crear `ActivityService` con m茅todos: `log(event)`, `getByProject(projectId, limit, offset)`, `getByFeature(featureId)`
- [x] Integrar logging en `FeatureService`: cada create/update/delete registra evento
- [x] Integrar en `ImportService`: registrar resumen del import

**Criterios de aceptaci贸n**:
- Cada acci贸n sobre features genera un registro de actividad
- `changes_json` captura valores antes/despu茅s para cambios de estado
- Queries de actividad son eficientes (铆ndice en `project_id` + `created_at`)

**Archivos afectados**: nuevo servicio, migraci贸n DB, `feature.service.ts`, `import.service.ts`

---

### 4.2.2 UI de Activity Feed
**Objetivo**: Timeline visual de actividad en Project Overview.

**Tareas**:
- [x] Crear componente `ActivityFeed` con timeline vertical:
  - Dot de color por tipo de acci贸n (verde=crear, azul=actualizar, rojo=eliminar, 谩mbar=mover)
  - Texto descriptivo: "Se cre贸 Vista Login en M贸dulo Auth"
  - Timestamp relativo: "hace 5 minutos", "ayer", "12 feb"
  - L铆nea conectora entre eventos
- [x] Paginaci贸n: cargar 20 eventos, bot贸n "Cargar m谩s"
- [ ] Filtros opcionales: por tipo de acci贸n, por feature
- [x] Click en evento navega a la feature afectada (si existe)
- [x] Integrar en Project Overview (reemplazar/complementar activity placeholder)
- [ ] Integrar en Dashboard (widget de actividad reciente)

**Criterios de aceptaci贸n**:
- Feed muestra eventos en orden cronol贸gico inverso
- Click en feature navega correctamente (incluso si fue movida)
- Carga incremental sin bloquear la UI

**Archivos afectados**: nuevo componente, `project-detail/index.tsx`, IPC handler

---

## 4.3 Export Enriquecido

### 4.3.1 Export CSV Completo
**Objetivo**: Exportar toda la metadata del proyecto, no solo nombres.

**Tareas**:
- [x] Agregar bot贸n "Exportar proyecto" en Project Overview y en features page
- [x] CSV incluye columnas: nombre, descripci贸n, estado, padre (path completo), naturaleza, keywords, prioridad, metadata
- [x] Respetar jerarqu铆a: ordenar por profundidad (padres antes que hijos)
- [x] Incluir path jer谩rquico completo: "Auth > Login > Formulario de Login"
- [x] Opci贸n de formato: CSV, JSON estructurado
- [x] JSON incluye 谩rbol anidado (no plano) para preservar jerarqu铆a nativa

**Criterios de aceptaci贸n**:
- CSV exportado se puede re-importar en sync-tools sin p茅rdida de datos
- JSON preserva estructura jer谩rquica completa
- Export de 500+ features < 2 segundos

**Archivos afectados**: nuevo servicio de export, IPC handler, UI de export

---

### 4.3.2 Export de Changelog
**Objetivo**: Generar resumen de cambios para comunicar progreso.

**Tareas**:
- [x] Bot贸n "Generar changelog" en Activity Feed
- [x] Filtrar por rango de fechas (鈥渟emana pasada鈥?, 鈥渦ltimo mes鈥?, 鈥減ersonalizado鈥?)
- [x] Formato Markdown con secciones:
  - Nuevas features (created)
  - Features completadas (status鈫揷ompleted)
  - Features modificadas (updated)
  - Features eliminadas (deleted)
  - Features reorganizadas (moved)
- [x] Copiar al clipboard o descargar como .md

**Criterios de aceptaci贸n**:
- Changelog es legible sin contexto adicional
- Incluye contadores: "12 nuevas, 8 completadas, 3 eliminadas"
- Soporta copy-paste a Slack/email

**Archivos afectados**: Activity Feed UI, ActivityService, nuevo formateador de changelog

---

## 4.4 Sistema de Comentarios

### 4.4.1 Comentarios por Feature
**Objetivo**: Discusiones contextuales vinculadas a nodos del 谩rbol.

**Tareas**:
- [x] Crear tabla `feature_comments`:
  ```sql
  id INTEGER PRIMARY KEY,
  feature_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  parent_comment_id INTEGER,  -- NULL para comentarios ra铆z (threads)
  text TEXT NOT NULL,
  source TEXT DEFAULT 'user',  -- 'user' | 'copilot'
  created_at TEXT NOT NULL,
  updated_at TEXT
  ```
- [ ] Migraci贸n de schema
- [ ] Crear `CommentService`: create, list (por feature), update, delete
- [ ] IPC handlers para CRUD de comentarios
- [ ] Diferenciar de `feature_notes` existente:
  - Notes = notas breves del copilot o usuario (metadata)
  - Comments = discusiones y decisiones (comunicaci贸n)

**Criterios de aceptaci贸n**:
- Soporte de threads (respuestas a comentarios)
- Comentarios persisten entre sesiones
- Ordenados cronol贸gicamente

**Archivos afectados**: nuevo servicio, migraci贸n DB, IPC handlers

---

### 4.4.2 UI de Comentarios
**Objetivo**: Interfaz de discusi贸n integrada en el panel de detalle.

**Tareas**:
- [x] Crear componente `CommentThread` con:
  - Lista de comentarios con timestamp y source badge (usuario/copilot)
  - Input de nuevo comentario (textarea con Cmd+Enter para enviar)
  - Responder a un comentario espec铆fico (thread anidado 1 nivel)
  - Editar/eliminar comentarios propios
- [ ] Integrar como tab o secci贸n en `FeatureDetailPanel`:
  - Tab "Info" (actual) | Tab "Comentarios" (nuevo) | Tab "Notas" (mover notas aqu铆)
- [x] Badge con contador de comentarios en tree items (sutil, solo si hay comentarios)
- [ ] Copilot puede agregar comentarios autom谩ticamente (source: 'copilot')

**Criterios de aceptaci贸n**:
- Markdown b谩sico en comentarios (negrita, c贸digo inline, listas)
- Badge en tree muestra n煤mero de comentarios sin resolver
- Responsive en panel derecho estrecho

**Archivos afectados**: `feature-detail-panel.tsx`, `feature-tree-item.tsx`, nuevo componente

---

## Orden de Implementaci贸n Sugerido

```
4.1.3 Infraestructura de Vistas  鈹? Fundamento para nuevas vistas
4.1.1 Vista Kanban               鈹? Alta demanda, reutiliza DnD
4.2.1 Sistema de Eventos         鈹? Backend para Activity Feed
4.2.2 UI Activity Feed           鈹? Requiere sistema de eventos
4.3.1 Export CSV Completo        鈹? Independiente, alto valor
4.1.2 Vista Dashboard            鈹? Requiere datos de actividad (opcional)
4.3.2 Export Changelog           鈹? Requiere Activity Feed
4.4.1 Comentarios Backend       鈹? Independiente del resto
4.4.2 Comentarios UI            鈹? Requiere backend de comentarios
4.1.4 Vista Timeline            鈹? Futuro, requiere modelo de fechas
```
