# Plan de Mejoras del Stack — sync-tools

> Documento maestro generado el 2026-02-11.
> Cada fase se ejecuta en una sesion independiente usando el prompt de continuacion correspondiente.

---

## Indice de Fases

| Fase | Foco | Esfuerzo | Impacto |
|------|------|----------|---------|
| 1 | ~~Quick wins: Selectores Zustand + React.memo + Lazy loading~~ | COMPLETADA | Alto |
| 2 | ~~Build optimization: Chunks, bundle splitting, Vite config~~ | COMPLETADA | Alto |
| 3 | ~~Linting y calidad: ESLint + Prettier + scripts npm~~ | COMPLETADA | Alto (DX) |
| 4 | ~~IPC hardening: Error wrapper + validacion + logging~~ | COMPLETADA | Alto (robustez) |
| 5 | ~~SQLite transacciones + cleanup de servicios~~ | COMPLETADA | Medio |
| 6 | Testing: Coverage renderer + umbrales + CI scripts | 2-3 dias | Medio |
| 7 | Split de archivos monoliticos | 2-3 dias | Medio (DX) |
| 8 | Actualizaciones mayores: Electron, Vite, deps | 3-5 dias | Alto (seguridad) |

---

## FASE 1 — Quick Wins de Rendimiento

### Objetivo
Reducir re-renders innecesarios y mejorar tiempo de carga inicial con cambios quirurgicos de bajo riesgo.

### 1.1 Selectores granulares en Zustand

**Archivos a modificar:**

| Archivo | Linea | Cambio |
|---------|-------|--------|
| `electron/renderer/pages/projects/index.tsx` | 31 | Desestructuracion de 7 props → selectores individuales |
| `electron/renderer/components/whats-new/whats-new-button.tsx` | 7 | Desestructuracion de 3 props → selectores individuales |

**Patron:**
```typescript
// ANTES
const { projects, loading, error, fetchProjects, createProject, deleteProject, toggleProjectStatus } = useProjectStore()

// DESPUES
const projects = useProjectStore(s => s.projects)
const loading = useProjectStore(s => s.loading)
const error = useProjectStore(s => s.error)
const fetchProjects = useProjectStore(s => s.fetchProjects)
const createProject = useProjectStore(s => s.createProject)
const deleteProject = useProjectStore(s => s.deleteProject)
const toggleProjectStatus = useProjectStore(s => s.toggleProjectStatus)
```

**Nota:** Los demas archivos que usan `const { currentProject } = useProjectStore()` ya estan bien (1 sola prop).

### 1.2 React.memo en componentes de lista

**Componentes a envolver:**

| Componente | Archivo | Lineas | Usado en |
|------------|---------|--------|----------|
| `DrillDownItem` | `components/features/drill-down-item.tsx` | 193 | miller-columns.tsx (x3) |
| `KanbanCard` | `components/features/kanban/kanban-card.tsx` | 107 | kanban-column.tsx |
| `KanbanColumn` | `components/features/kanban/kanban-column.tsx` | 91 | kanban-board.tsx |
| `FeatureCard` | `components/features/feature-card.tsx` | 459 | vistas flat/hierarchical |

**Patron:**
```typescript
// ANTES
export function DrillDownItem({ ... }: DrillDownItemProps) { ... }

// DESPUES
export const DrillDownItem = memo(function DrillDownItem({ ... }: DrillDownItemProps) { ... })
```

**Verificar:** Que los callbacks pasados como props sean estables (useCallback en el padre). Si no lo son, React.memo no ayuda.

### 1.3 Lazy loading de dialogos pesados

**Componentes a lazy-loadear (importados condicionalmente, solo se abren con interaccion):**

| Componente | Archivo | Lineas | Importado desde |
|------------|---------|--------|-----------------|
| `ImportFeaturesDialog` | `components/features/import-features-dialog.tsx` | 1289 | FeaturesPage |
| `DecompositionDialog` | `components/features/decomposition-dialog.tsx` | 486 | FeaturesPage |
| `CreateFeatureDialog` | `components/features/create-feature-dialog.tsx` | 433 | FeaturesPage |
| `ConflictResolutionDialog` | `components/sync-hub/conflict-resolution-dialog.tsx` | 426 | HubPage |
| `AIConnectionTestDialog` | `pages/settings/ai-connection-test-dialog.tsx` | 385 | SettingsPage |
| `ChangelogDialog` | `components/activity/changelog-dialog.tsx` | 270 | ActivityFeed |
| `MockupAnalysisDialog` | `components/project-folder/mockup-analysis-dialog.tsx` | 262 | MockupGallery |
| `FeatureBriefDialog` | `components/features/feature-brief-dialog.tsx` | 207 | DetailPanel |
| `ExecutiveSummaryDialog` | `components/executive-summary/executive-summary-dialog.tsx` | 207 | ProjectOverview |
| `DependencyAnalysisDialog` | `components/dependencies/dependency-analysis-dialog.tsx` | 199 | DependencyWidget |
| `GapAnalysisDialog` | `components/gap-analysis/gap-analysis-dialog.tsx` | 185 | GapWidget |
| `RiskAnalysisDialog` | `components/risk-analysis/risk-analysis-dialog.tsx` | 150 | RiskWidget |
| `DocGeneratorDialog` | `components/project-folder/doc-generator-dialog.tsx` | 115 | FolderSection |
| `WelcomeDialog` | `components/welcome-dialog.tsx` | 111 | ProjectsPage |

**Patron:**
```typescript
// ANTES
import { ImportFeaturesDialog } from '@components/features/import-features-dialog'

// DESPUES
const ImportFeaturesDialog = lazy(() => import('@components/features/import-features-dialog').then(m => ({ default: m.ImportFeaturesDialog })))

// En JSX, envolver en Suspense si no hay uno ya arriba
<Suspense fallback={null}>
  {showImportDialog && <ImportFeaturesDialog ... />}
</Suspense>
```

**Nota:** Dialogos que ya estan detras de un condicional (`{showDialog && <Dialog />}`) se benefician mas del lazy loading porque nunca se cargan si el usuario no los abre.

### 1.4 Optimizar tree traversals (bonus)

**Archivo:** `electron/renderer/pages/project-detail/features/index.tsx`
**Lineas:** ~390-424

Actualmente hay 3 traversals separados:
1. `buildFeatureTree(filtered)` — O(n)
2. `buildStructuralTree(featureTree)` — O(n)
3. `computeAggregateProgress(featureTree)` — O(n)

**Mejora:** Combinar `buildStructuralTree` + `computeAggregateProgress` en un solo `useMemo` que depende de `featureTree` (ya comparten la misma dependencia, pero se podrian fusionar en una sola funcion que hace ambas cosas en un pase).

### Criterio de exito Fase 1 — COMPLETADA (2026-02-11)
- [x] 0 desestructuraciones multiples de stores sin selectores (2 archivos corregidos)
- [x] 4 componentes de lista con React.memo (DrillDownItem, KanbanCard, KanbanColumn, FeatureCard)
- [x] 14 dialogos lazy-loaded en 11 archivos
- [x] useCallback en padres de componentes memo'd (features/index.tsx: 7 callbacks, miller-columns.tsx: 4 callbacks, kanban-board+column: refactor onToggleCollapse)
- [x] App funciona igual que antes (no regressions)
- [x] Build exitoso (errores TS solo en mocks pre-existentes)
- [ ] Tree traversals: evaluados, no fusionados (mejora marginal 2n→n, no justifica complejidad)

---

## FASE 2 — Optimizacion de Bundle

### Objetivo
Reducir bundle inicial ~40% con chunk splitting y lazy loading de librerias pesadas.

### 2.1 Configurar manualChunks en Vite

**Archivo:** `electron.vite.config.ts`

**Agregar a renderer.build.rollupOptions:**
```typescript
build: {
  rollupOptions: {
    input: { index: resolve(__dirname, 'electron/renderer/index.html') },
    output: {
      manualChunks: {
        'vendor-react': ['react', 'react-dom', 'react-router-dom'],
        'vendor-ui': [
          '@radix-ui/react-dialog',
          '@radix-ui/react-dropdown-menu',
          '@radix-ui/react-popover',
          '@radix-ui/react-tooltip',
          '@radix-ui/react-tabs',
          '@radix-ui/react-scroll-area',
        ],
        'vendor-dnd': ['@dnd-kit/core', '@dnd-kit/sortable', '@dnd-kit/utilities'],
        'vendor-charts': ['mermaid'],
        'vendor-utils': ['date-fns', 'fuse.js', 'json5', 'zustand'],
      }
    }
  },
  chunkSizeWarningLimit: 600,
}
```

### 2.2 Lazy loading de Mermaid (864 KB)

Mermaid solo se usa en el dashboard/copilot. Deberia cargarse bajo demanda:

```typescript
// ANTES
import mermaid from 'mermaid'

// DESPUES
const loadMermaid = () => import('mermaid').then(m => m.default)
```

### 2.3 Instalar bundle visualizer

```bash
npm i -D rollup-plugin-visualizer
```

Agregar a vite config para analisis:
```typescript
import { visualizer } from 'rollup-plugin-visualizer'
// En plugins del renderer:
visualizer({ open: true, filename: 'bundle-stats.html' })
```

### 2.4 Sourcemaps condicionales

```typescript
build: {
  sourcemap: process.env.NODE_ENV === 'development',
}
```

### Criterio de exito Fase 2 — COMPLETADA (2026-02-11)
- [x] Bundle principal: 750 kB (< 800 kB target)
- [x] Mermaid en chunk separado (vendor-charts: 4,794 kB, lazy-loaded via dynamic import)
- [x] Bundle visualizer configurado (`npm run analyze` genera bundle-report.html)
- [x] Sourcemaps solo en development
- [x] Build exitoso, chunks correctamente separados
- [x] manualChunks: vendor-react (329 kB), vendor-ui (203 kB), vendor-dnd (124 kB), vendor-utils (104 kB)
- [x] KaTeX auto-split por Vite (486 kB chunk separado)
- [x] 14 dialogos lazy-loaded como chunks individuales (4-127 kB)

**Nota:** Mermaid ya estaba lazy-loaded via `import('mermaid')` en `mermaid-block.tsx` antes de esta fase. El `manualChunks` asegura que quede en un chunk nombrado (`vendor-charts`).

---

## FASE 3 — Linting y Calidad de Codigo

### Objetivo
Establecer guardrails automaticos que prevengan regresiones de calidad.

### 3.1 Instalar ESLint + Prettier

```bash
npm i -D eslint @typescript-eslint/parser @typescript-eslint/eslint-plugin
npm i -D eslint-plugin-react eslint-plugin-react-hooks eslint-plugin-jsx-a11y
npm i -D prettier eslint-config-prettier
```

### 3.2 Crear configuracion ESLint

Crear `eslint.config.js` (flat config, formato moderno):
- `@typescript-eslint/no-explicit-any: error`
- `no-console: warn` (para catch de console.log en produccion)
- `react-hooks/rules-of-hooks: error`
- `react-hooks/exhaustive-deps: warn`

### 3.3 Crear .prettierrc

```json
{
  "semi": false,
  "singleQuote": true,
  "trailingComma": "es5",
  "printWidth": 100,
  "tabWidth": 2
}
```

### 3.4 Agregar scripts npm

```json
{
  "lint": "eslint . --ext .ts,.tsx --max-warnings=0",
  "lint:fix": "eslint . --ext .ts,.tsx --fix",
  "format": "prettier --write \"**/*.{ts,tsx,json}\"",
  "format:check": "prettier --check \"**/*.{ts,tsx,json}\"",
  "type-check": "tsc --noEmit",
  "validate": "npm run type-check && npm run lint && npm run test:run"
}
```

### 3.5 Limpiar console.log existentes

Buscar y eliminar ~10 console.log/warn en codigo de produccion (no en servicios de logging).

### 3.6 Fix tipos `any` existentes (~7)

Archivos:
- `electron/main/services/ai/csv-analyzer.service.ts`
- `electron/main/services/ai/copilot/copilot.service.ts`
- `electron/main/services/github-mapping.service.ts`

### Criterio de exito Fase 3 — COMPLETADA (2026-02-11)
- [x] `npm run lint` pasa: 0 errores, 51 warnings (react-hooks v7 nuevas reglas, a11y menores)
- [x] `npm run format:check` pasa (318 archivos formateados)
- [x] 0 console.log en codigo de produccion (7 removidos de csv-analyzer, 1 de homologation, 1 convertido a console.error en window.ts)
- [x] 0 `any` sin justificacion (2 en hitl.service.ts reemplazados con interfaces tipadas, 1 en json-utils.ts documentado con eslint-disable)
- [x] Build exitoso, tests sin regresiones (5 tests fallan pre-existentes, no causados por cambios)
- [x] 68 unused-vars corregidos, 3 rules-of-hooks corregidos (homologation-panel.tsx hooks movidos antes de early return)

**Stack instalado:** ESLint 10.0 + typescript-eslint 8.55 + Prettier 3.8 + react-hooks 7.0 + jsx-a11y 6.10
**Config:** `eslint.config.mjs` (flat config), `.prettierrc`, `.prettierignore`
**Scripts:** `lint`, `lint:fix`, `format`, `format:check`, `type-check`, `validate`

**Reglas deshabilitadas (para fase futura de a11y):**
- jsx-a11y/label-has-associated-control, click-events-have-key-events, no-static-element-interactions, no-autofocus
- react-hooks v7 nuevas reglas experimentales como warn (set-state-in-effect, refs, immutability)

---

## FASE 4 — IPC Hardening

### Objetivo
Hacer que todos los IPC handlers sean robustos con error handling, validacion y logging centralizado.

### 4.1 Crear IPC wrapper utility

**Nuevo archivo:** `electron/main/ipc/ipc-wrapper.ts`

```typescript
export function createIpcHandler<TArgs extends unknown[], TResult>(
  channel: string,
  handler: (...args: TArgs) => Promise<TResult> | TResult
) {
  ipcMain.handle(channel, async (_event, ...args: TArgs) => {
    try {
      const result = await handler(...args)
      return { success: true, result }
    } catch (error) {
      console.error(`[IPC:${channel}]`, error)
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Error desconocido'
      }
    }
  })
}
```

### 4.2 Migrar handlers sin try/catch

**13 archivos, ~68 handlers a migrar:**

| Archivo | Handlers |
|---------|----------|
| `activity.ipc.ts` | 2 |
| `classifier.ipc.ts` | 5 |
| `comment.ipc.ts` | 5 |
| `config.ipc.ts` | 2 |
| `dependency-analysis.ipc.ts` | 1 |
| `feature-notes.ipc.ts` | 4 |
| `gap-analysis.ipc.ts` | 1 |
| `git.ipc.ts` | 5 |
| `github.ipc.ts` | 18+ |
| `monday.ipc.ts` | 5 |
| `repo-sync.ipc.ts` | 10 |
| `risk-analysis.ipc.ts` | 1 |
| `system.ipc.ts` | 4 |

### 4.3 Agregar validacion de entrada con Zod en handlers criticos

Priorizar handlers que reciben input del usuario:
- `feature.ipc.ts` (create, update)
- `project.ipc.ts` (create, update)
- `import.ipc.ts` (importar datos externos)
- `comment.ipc.ts` (texto libre)

### 4.4 Estandarizar formato de respuesta

Asegurar que TODOS los handlers retornen `{ success: boolean; error?: string; result?: T }`.

### Criterio de exito Fase 4 — COMPLETADA (2026-02-11)
- [x] 0 handlers sin proteccion: 173 handlers en 31 archivos migrados a `safeHandle()`
- [x] Wrapper utility `safeHandle()` en `electron/main/ipc/ipc-wrapper.ts` — catch + log + re-throw
- [x] Validacion Zod en handlers criticos: feature (create/update), project (create), comment (create/update)
- [x] Schemas Zod en `electron/main/ipc/ipc-schemas.ts` (6 schemas)
- [x] Logging centralizado: `console.error([IPC:channel] message)` para todos los errores
- [x] Build exitoso, lint 0 errores (51 warnings pre-existentes)
- [x] Tests sin regresiones (5 fallos pre-existentes en import service)

**Enfoque:** `safeHandle` es no-disruptivo — catch + log + re-throw mantiene compatibilidad total con el renderer existente. Los handlers con try/catch propio siguen manejando errores internamente; `safeHandle` atrapa solo errores no capturados.

---

## FASE 5 — SQLite Transacciones + Cleanup

### Objetivo
Garantizar consistencia de datos en operaciones multi-step y limpiar recursos huerfanos.

### 5.1 Envolver operaciones multi-step en transacciones

**Servicios prioritarios:**
- `FeatureService.create()` — INSERT + recalculateCommits + ActivityLog
- `FeatureService.update()` — UPDATE + ActivityLog
- `FeatureService.delete()` — DELETE cascada + ActivityLog
- `ProjectService.delete()` — DELETE proyecto + features + activity + comments

### 5.2 Cleanup de Maps en CopilotService

Agregar metodo `cleanup(projectId)` que limpie:
- `this.histories.delete(projectId)`
- `this.activeControllers.get(projectId)?.abort()`
- `this.pendingConfirmations.delete(projectId)`

Llamarlo desde `PROJECT_DELETE` handler.

### 5.3 Timeout en confirmaciones pendientes del Copilot

```typescript
// Agregar timeout de 5 minutos para confirmaciones
setTimeout(() => {
  if (this.pendingConfirmations.has(historyKey)) {
    this.pendingConfirmations.get(historyKey)?.(false)
    this.pendingConfirmations.delete(historyKey)
  }
}, 5 * 60 * 1000)
```

### 5.4 Invalidar cache de availability al cambiar config

En `OpenAICompatibleProvider.setConfig()`, agregar:
```typescript
this.availabilityCache = null
```

### Criterio de exito Fase 5 — COMPLETADA (2026-02-11)
- [x] Operaciones criticas envueltas en transacciones (`create`, `update`, `delete`, `deleteMany` en FeatureService + `delete` en ProjectService)
- [x] CopilotService limpia estado al eliminar proyecto (in-memory + historyStore en disco)
- [x] Confirmaciones pendientes tienen timeout de 5 min (pendingConfirmations + pendingMultiToolActions)
- [x] Cache de availability se invalida al cambiar config (`OpenAICompatibleProvider.availabilityCache` ahora estático + reset en `setConfig()`)
- [x] Build exitoso, lint 0 errores, tests 302 pass / 5 fail (pre-existentes)

---

## FASE 6 — Testing

### Objetivo
Incrementar cobertura de tests y establecer umbrales minimos.

### 6.1 Agregar umbrales de cobertura

En `vitest.config.ts`:
```typescript
coverage: {
  thresholds: {
    lines: 50,
    functions: 50,
    branches: 40,
    statements: 50
  }
}
```

### 6.2 Tests de servicios criticos sin cobertura

Priorizar:
- `ActivityService`
- `CommentService`
- `GapAnalysisService`
- `RiskAnalysisService`
- `DependencyAnalysisService`
- `ChangelogService`
- `ProjectFolderService`

### 6.3 Tests basicos de renderer

Configurar `@testing-library/react` con happy-dom.
Tests prioritarios:
- Stores Zustand (unit tests puros, sin DOM)
- Hooks criticos: `useMillerNavigation`, `useDashboardData`, `useViewMode`

### 6.4 Agregar script CI

```json
"test:ci": "vitest run --coverage --reporter=json"
```

### Criterio de exito Fase 6
- [ ] Coverage > 50% en servicios main
- [ ] Tests basicos de stores Zustand
- [ ] Tests de hooks criticos
- [ ] `npm run test:ci` pasa con umbrales

---

## FASE 7 — Split de Archivos Monoliticos

### Objetivo
Mejorar mantenibilidad y habilitar code splitting mas granular.

### 7.1 Split de FeaturesPage (1560 lineas)

**Archivo:** `pages/project-detail/features/index.tsx`

Extraer a:
- `features-page.tsx` — orquestador (~200 lineas)
- `features-edit-tab.tsx` — tab de edicion con miller columns
- `features-progress-tab.tsx` — tab de progreso
- `features-toolbar.tsx` — barra de busqueda, filtros, acciones
- `features-dialogs.tsx` — coordinacion de dialogos (o lazy individual)

### 7.2 Split de CopilotStore (377 lineas)

Dividir en:
- `copilot-ui.store.ts` — isOpen, toggle, open, close
- `copilot-messages.store.ts` — messages, sendMessage, clearHistory
- `copilot-models.store.ts` — selectedModel, availableModels, fetchModels

### 7.3 Split de FeatureCard (459 lineas)

Extraer sub-componentes:
- `feature-card-header.tsx`
- `feature-card-progress.tsx`
- `feature-card-badges.tsx`

### Criterio de exito Fase 7
- [ ] Ningun archivo > 500 lineas (excepto archivos generados)
- [ ] Todos los splits mantienen funcionalidad identica
- [ ] Build exitoso, tests pasan

---

## FASE 8 — Actualizaciones Mayores

### Objetivo
Actualizar dependencias criticas para seguridad y performance.

### 8.1 electron-builder 24 → 26.7 (URGENTE - vulnerabilidades)

```bash
npm i -D electron-builder@^26.7.0
```
Verificar que el build genera artefactos correctos.

### 8.2 Electron 28 → 33+ (incremental)

- Leer BREAKING CHANGES de cada version mayor
- Testear: window creation, IPC, preload, native modules (better-sqlite3)
- `better-sqlite3` puede necesitar rebuild con `electron-rebuild`

### 8.3 Vite 5 → 6 (o 7)

- Revisar breaking changes en plugins
- `@vitejs/plugin-react` puede necesitar actualizacion
- `electron-vite` debe ser compatible

### 8.4 Dependencias menores

```bash
npm update lucide-react zustand date-fns @dnd-kit/core @dnd-kit/sortable
```

### 8.5 React 18 → 19 (cuando sea estable)

- Revisar deprecations de React 18
- Testear concurrent features
- React Router 6 → 7 si aplica

### 8.6 Tailwind 3 → 4 (migracion completa)

- Rewrite completo de config (engine Rust)
- Verificar que todas las clases migran correctamente
- Esto es el cambio mas grande, hacerlo al final

### Criterio de exito Fase 8
- [ ] 0 vulnerabilidades high en `npm audit`
- [ ] Electron actualizado a version con soporte activo
- [ ] Build y todas las funcionalidades operativas
- [ ] Tests pasan

---

## Prompts de Continuacion

Ver seccion al final de este documento con los prompts copy-paste para cada fase.
