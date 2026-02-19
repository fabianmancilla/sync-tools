# Prompts de Continuacion — Stack Improvements

> Copiar y pegar el prompt correspondiente al inicio de cada nueva sesion.
> Cada prompt es autosuficiente: incluye contexto, archivos, y criterio de exito.

---

## FASE 1 — Quick Wins de Rendimiento — COMPLETADA

> Selectores granulares Zustand (2 archivos), React.memo x4, 14 dialogos lazy, useCallback en padres.
> Tree traversals evaluados pero no fusionados (mejora marginal).

---

---

## FASE 2 — Optimizacion de Bundle — COMPLETADA

> manualChunks Vite (react 329kB, ui 203kB, dnd 124kB, utils 104kB, charts/mermaid 4794kB).
> Bundle principal 750kB. Mermaid lazy-loaded. Bundle visualizer (`npm run analyze`). Sourcemaps solo dev.

---

---

## FASE 3 — Linting y Calidad de Codigo — COMPLETADA

> ESLint 10 + Prettier 3.8 (flat config `eslint.config.mjs`). 0 errores, 51 warnings.
> 68 unused-vars corregidos, 9 console.log removidos, 2 `any` tipados.
> Scripts: `lint`, `lint:fix`, `format`, `format:check`, `type-check`, `validate`.

---

---

## FASE 4 — IPC Hardening — COMPLETADA

> `safeHandle()` wrapper en `ipc-wrapper.ts` (catch + log + re-throw, no-disruptivo).
> 173 handlers en 31 archivos migrados. Zod en 5 handlers criticos (`ipc-schemas.ts`, 6 schemas).
> Build exitoso, lint 0 errores, tests sin regresiones nuevas.

---

---

## FASE 5 — SQLite Transacciones + Cleanup — COMPLETADA

> Transacciones en FeatureService (create/update/delete/deleteMany) y ProjectService (delete).
> CopilotService cleanup mejorado (historyStore en disco). Timeout 5 min en confirmaciones pendientes.
> OpenAICompatibleProvider: availabilityCache estático + invalidación en setConfig().
> Build exitoso, lint 0 errores, tests 302 pass / 5 fail (pre-existentes).

```
## Contexto
Estoy ejecutando un plan de mejoras del stack documentado en `docs/stack-improvement-plan.md`.
Esta es la FASE 5: Transacciones SQLite y cleanup de recursos.
Fases 1-4 completadas.

## Estado actual
- Fase 1 completada: selectores granulares Zustand, React.memo x4, 14 dialogos lazy
- Fase 2 completada: manualChunks Vite, mermaid lazy, bundle visualizer
- Fase 3 completada: ESLint 10 + Prettier 3.8, 0 errores lint, 51 warnings
- Fase 4 completada: `safeHandle()` wrapper en 173 handlers (31 archivos), Zod en 5 handlers criticos
  - `electron/main/ipc/ipc-wrapper.ts`: catch + log + re-throw (no-disruptivo)
  - `electron/main/ipc/ipc-schemas.ts`: 6 schemas Zod (feature create/update, project create, comment create/update)
- Zod instalado (`zod: ^3.22.4`)
- Build exitoso, lint 0 errores, tests: 302 pass / 5 fail (pre-existentes en import service)

## Tareas de esta sesion

### 5.1 Transacciones en operaciones multi-step
Envolver en transacciones SQLite las operaciones que hacen multiples escrituras:
- `FeatureService.create()` — INSERT + recalculateCommits + ActivityLog
- `FeatureService.update()` — UPDATE + ActivityLog
- `FeatureService.delete()` — DELETE + ActivityLog
- `ProjectService.delete()` — DELETE cascada (proyecto + features + activity + comments)

Verificar primero que `databaseService.transaction()` existe y funciona correctamente.
Leer los archivos antes de modificar para entender el flujo actual.

### 5.2 Cleanup de Maps en CopilotService
Archivo: `electron/main/services/ai/copilot/copilot.service.ts`
Verificar que el metodo `cleanup(projectId)` existe y limpia correctamente:
- `this.histories.delete(projectId)`
- Abortar y eliminar controller activo
- Resolver y eliminar confirmacion pendiente

Verificar que se llama desde `PROJECT_DELETE` en `project.ipc.ts` (ya existe la llamada, verificar).

### 5.3 Timeout en confirmaciones pendientes
En CopilotService, agregar timeout de 5 min para pendingConfirmations.
Si no se responde en 5 min, resolver como `false` (cancelado).

### 5.4 Invalidar cache de availability
En `OpenAICompatibleProvider`: cuando `setConfig()` sea llamado, poner `this.availabilityCache = null`.
Lo mismo para `GeminiProvider` si tiene cache similar.

## Criterio de exito
- Operaciones criticas envueltas en transacciones
- Cleanup automatico al eliminar proyecto
- Confirmaciones con timeout
- Cache invalidado al cambiar config
- Tests existentes siguen pasando
- Build exitoso, lint 0 errores

## Al finalizar
Actualizar `docs/stack-improvement-plan.md` marcando Fase 5 completada.
```

---

## FASE 6 — Testing

```
## Contexto
Estoy ejecutando un plan de mejoras del stack documentado en `docs/stack-improvement-plan.md`.
Esta es la FASE 6: Incrementar cobertura de tests.
Fases 1-5 completadas.

## Estado actual
- Fases 1-4 completadas (rendimiento, bundle, linting, IPC hardening)
- Fase 5 completada: transacciones SQLite, cleanup CopilotService, timeout confirmaciones, cache invalidation
- Vitest configurado en `vitest.config.ts`
- Coverage solo en `electron/main/services/**/*.ts`
- ~22% cobertura actual
- 0 tests de renderer (componentes, hooks, stores)
- Sin umbrales minimos de cobertura
- ESLint 10 + Prettier 3.8 configurados. Scripts: `lint`, `format:check`, `validate`

## Tareas de esta sesion

### 6.1 Agregar umbrales de cobertura
En `vitest.config.ts`, agregar thresholds iniciales realistas:
```typescript
coverage: {
  thresholds: { lines: 40, functions: 40, branches: 30, statements: 40 }
}
```

### 6.2 Tests de servicios criticos sin cobertura
Escribir tests unitarios para (priorizar por importancia):
1. `ActivityService` — log, getByProject, cleanup
2. `CommentService` — create, list, delete, reply
3. `ChangelogService` — generate con presets
4. `GapAnalysisService` — detectores heuristicos
5. `RiskAnalysisService` — calculo de score

### 6.3 Tests de stores Zustand
Configurar tests de stores (no necesitan DOM):
- `useProjectStore` — fetchProjects, createProject, deleteProject
- `useCopilotStore` — sendMessage, toggle, clearHistory

### 6.4 Tests de hooks criticos
Configurar `@testing-library/react-hooks` o `renderHook` de `@testing-library/react`:
- `useMillerNavigation`
- `useDashboardData`
- `useViewMode`

### 6.5 Script CI
Agregar: `"test:ci": "vitest run --coverage --reporter=json"`

## Criterio de exito
- Coverage > 40% en servicios main
- Al menos 3 stores con tests
- Al menos 3 hooks con tests
- `npm run test:ci` pasa con umbrales
- Umbrales configurados para evitar regresiones

## Al finalizar
Actualizar plan marcando Fase 6 completada.
```

---

## FASE 7 — Split de Archivos Monoliticos

```
## Contexto
Estoy ejecutando un plan de mejoras del stack documentado en `docs/stack-improvement-plan.md`.
Esta es la FASE 7: Split de archivos monoliticos.
Fases 1-6 completadas.

## Estado actual
- Fases 1-6 completadas. Stack con linting, IPC hardening, transacciones SQLite, y tests con umbrales
- ESLint 10, Prettier 3.8, Zod validacion en IPC criticos, `safeHandle()` en 173 handlers

## Tareas de esta sesion

### 7.1 Split de FeaturesPage (1560 lineas)
Archivo: `electron/renderer/pages/project-detail/features/index.tsx`
Leer el archivo completo primero para entender la estructura.
Extraer a archivos separados:
- `features-page.tsx` — componente orquestador con estado y coordinacion (~200-300 lineas)
- `features-edit-tab.tsx` — tab de edicion con miller columns, DnD, etc.
- `features-progress-tab.tsx` — tab de progreso
- `features-toolbar.tsx` — barra de busqueda, filtros, view mode, acciones
- `features-dialogs.tsx` — coordinacion de dialogos (estado de apertura, handlers)

Mantener la misma API publica (export FeaturesPage).

### 7.2 Split de CopilotStore (377 lineas)
Archivo: `electron/renderer/store/copilot.store.ts`
Dividir en:
- `copilot-ui.store.ts` — isOpen, toggle, open, close (~50 lineas)
- `copilot-messages.store.ts` — messages, sendMessage, clearHistory (~250 lineas)
- `copilot-models.store.ts` — selectedModel, availableModels (~80 lineas)

Los componentes que consumen el store deben importar del store especifico.

### 7.3 Split de FeatureCard (459 lineas)
Archivo: `electron/renderer/components/features/feature-card.tsx`
Extraer sub-componentes:
- `feature-card-header.tsx` — nombre, badges, naturaleza
- `feature-card-progress.tsx` — barra de progreso, porcentaje
- `feature-card-actions.tsx` — botones de accion, menu contextual

### 7.4 Verificar otros archivos > 500 lineas
Buscar cualquier otro archivo > 500 lineas que se beneficie de split.
NO splitear si el archivo es cohesivo y el split no aporta.

## Criterio de exito
- Ningun archivo de componentes > 500 lineas
- Todos los splits mantienen funcionalidad identica
- Build exitoso, lint pasa, tests pasan
- No regressions visuales

## Al finalizar
Actualizar plan marcando Fase 7 completada.
```

---

## FASE 8 — Actualizaciones Mayores

```
## Contexto
Estoy ejecutando un plan de mejoras del stack documentado en `docs/stack-improvement-plan.md`.
Esta es la FASE 8: Actualizaciones de dependencias mayores.
Fases 1-7 completadas. El stack esta ahora limpio, con linting, tests, y buena arquitectura.

## Estado actual
- Fases 1-7 completadas: rendimiento, bundle, linting, IPC hardening, transacciones, tests, split archivos
- ESLint 10, Prettier 3.8, Zod, `safeHandle()` 173 handlers, umbrales de cobertura

## IMPORTANTE
Esta fase tiene alto riesgo de breaking changes. Ejecutar una actualizacion a la vez.
Despues de cada actualizacion: build + tests + prueba manual rapida.

## Tareas de esta sesion (en orden)

### 8.1 electron-builder 24 → 26.7 (URGENTE - vulnerabilidades)
```bash
npm i -D electron-builder@^26.7.0
```
Ejecutar `npm run electron:build` y verificar que genera artefactos.
Correr `npm audit` para verificar que las vulnerabilidades high se resolvieron.

### 8.2 Dependencias menores (bajo riesgo)
```bash
npm update lucide-react zustand @dnd-kit/core @dnd-kit/sortable fuse.js
```
Verificar que no hay breaking changes en las minors/patches.

### 8.3 Electron 28 → version LTS actual
Investigar cual es la version LTS estable actual de Electron.
Leer los BREAKING CHANGES entre v28 y el target.
Especial atencion a:
- API de BrowserWindow/webPreferences
- IPC changes
- Native module compatibility (better-sqlite3 necesita rebuild)
- Node.js version bundled

Actualizar y testear exhaustivamente.

### 8.4 Vite 5 → version estable actual
Verificar compatibilidad con electron-vite.
Actualizar @vitejs/plugin-react si es necesario.

### 8.5 (Opcional) React 18 → 19
Solo si React 19 es estable y hay beneficios claros.
Verificar React Router compatibility.

### 8.6 (Separar en otra sesion) Tailwind 3 → 4
Migracion completa del engine. Requiere:
- Reescritura de tailwind.config.js
- Verificacion de todas las clases custom
- Posible cambio de imports en CSS

## Criterio de exito
- 0 vulnerabilidades high en `npm audit`
- Electron en version con soporte activo
- Build exitoso en todas las plataformas target
- Tests pasan
- App funciona correctamente (prueba manual)

## Al finalizar
Actualizar plan marcando Fase 8 completada.
Actualizar MEMORY.md con las nuevas versiones.
Celebrar: el stack esta sano!
```

---

## Notas Generales

- Cada sesion debe empezar leyendo `docs/stack-improvement-plan.md` para contexto
- Si una fase deja tareas pendientes, agregar nota en el plan antes de cerrar sesion
- El orden de fases es una recomendacion, se puede ajustar segun prioridades del momento
- Fases 1-5 completadas (2026-02-11). Siguiente: Fase 6
- Fase 8 es la de mayor riesgo, ejecutar con cuidado
- Tests pre-existentes fallando: 5 en import service (no causados por mejoras del stack)
