# Prompt de Inicio — Roadmap de Mejoras sync-tools

> Copiar y pegar en una nueva sesión de Claude Code para iniciar la implementación.

---

```
## Contexto del Proyecto

sync-tools es una app Electron (main process + React renderer) para mapeo jerárquico de proyectos de software. Usa SQLite, electron-store, IPC channels, y tiene un copilot IA con tool calling.

Lee el MEMORY.md del proyecto para recuperar toda la arquitectura, patrones y decisiones previas.

## Roadmap de Mejoras

Existe un roadmap completo en `docs/roadmap.md` con 5 fases, cada una con su documento detallado:

- `docs/fase-1-foundations.md` — Performance + Drag & Drop + Command Palette
- `docs/fase-2-copilot-accessibility.md` — Copilot mejorado + Teclado + Accesibilidad
- `docs/fase-3-onboarding-import.md` — Onboarding + Import mejorado
- `docs/fase-4-views-collaboration.md` — Vistas (Kanban, Dashboard) + Activity Feed + Export
- `docs/fase-5-ai-intelligence.md` — Detección de gaps + Score de riesgo + Dependencias + Docs

Estado detallado en `memory/roadmap-progress.md`.

## Completado

### Quick Wins
- [x] `prefers-reduced-motion` en globals.css
- [x] SQLite PRAGMAs (WAL, synchronous=NORMAL, cache_size) + índices (v15)
- [x] `aria-label` en ~20 botones icon-only
- [x] Plantilla CSV descargable en import dialog

### Fase 1 — Foundations (COMPLETADA)
- [x] 1.1.1 SQLite Optimizations — WAL, PRAGMAs, índices, migración v15
- [x] 1.1.3 Lazy Loading — React.lazy() en 8 rutas
- [x] 1.3.x Command Palette — fuse.js, CommandRegistry, useHotkey, Cmd+K
- [x] 1.1.2 Virtual Scrolling — @tanstack/react-virtual, flattenVisibleTree, roving tabindex
- [x] 1.2.x Drag & Drop — @dnd-kit/core, 3 zonas drop, FeatureService.move(), undo stack, migración v16
- [x] 1.1.4 IPC Batching — createStreamBuffer (50ms), copilot/summary buffer, useDeferredValue en search

### Fase 2 — Copilot & Accessibility (COMPLETADA)
- [x] 2.3.2 Reduced Motion — prefers-reduced-motion en globals.css
- [x] 2.3.4 Labels y Anuncios — aria-label en NatureBadge, StatusPills, aria-pressed
- [x] 2.3.1 ARIA Roles — role="region" en NatureLupa
- [x] 2.2.2 Nav Árbol Teclado — type-ahead search con buffer 500ms
- [x] 2.2.1 Atajos Globales — Cmd+N/F/B, Cmd+Shift+C, tooltips, Command Palette
- [x] 2.2.3 Gestión de Foco — F6 entre paneles, Escape al árbol
- [x] 2.3.3 Contraste y Color — status colors light theme ajustados (≥4.5:1)
- [x] 2.1.5 Empty State Copilot — chips contextuales dinámicos por feature
- [x] 2.1.3 Errores Inline — CopilotErrorMessage con retry y sugerencias
- [x] 2.1.4 Streaming Granular — fases thinking/reading/executing/writing + step counter
- [x] 2.1.1 Acciones Inline — "Generar con IA" y "Sugerir hijos" en panels
- [x] 2.1.2 Preview Multi-Tool — card con [Ejecutar todo] [Paso a paso] [Cancelar]

### Fase 3 — Onboarding & Import (EN PROGRESO)
- [x] 3.3.4 Modo Sin IA — toggle en UnifiedConfigStep, skipAI en backend/IPC, warning filtrado
- [x] 3.3.2 Plantilla CSV — guía con comentarios #, col prioridad, exportar muestra, indicadores requerido/opcional
- [x] 3.1.5 Iconos de Ayuda — componente HelpIcon (Radix Tooltip rico), TooltipProvider global, 4 placements (breadcrumb, naturaleza, sidebar, import)
- [x] 3.1.4 Divulgación Progresiva — 3 niveles (L0→Componente, L1→+Pantalla/Acción, L2→todas), hook useNatureDiscovery, NatureSelect filtrado + "Ver todas", toggle global en Settings
- [x] 3.1.1 Proyecto de Ejemplo — template 16 features, WelcomeDialog, TutorialService, badge Tutorial
- [x] 3.1.2 Tooltips Contextuales — OnboardingTooltip (Radix Popover), OnboardingProvider, 4 tooltips, reset en Settings
- [x] 3.1.3 Checklist Primeros Pasos — OnboardingChecklist widget, useChecklistStore, 5 pasos auto-detectados, confetti CSS
- [x] 3.3.1 Import Parcial — ImportError categorizado, éxito parcial, descarga CSV de errores, reintentar fallidos

## Siguiente

**Fase 3 — Onboarding & Import** (continuar)
Ver `docs/fase-3-onboarding-import.md`

Orden de implementación restante:
1. ~~3.3.4 Modo Sin IA~~ ✅
2. ~~3.3.2 Plantilla CSV~~ ✅
3. ~~3.1.5 Iconos de Ayuda~~ ✅
4. ~~3.1.4 Divulgación Progresiva~~ ✅
5. ~~3.1.1 Proyecto de Ejemplo~~ ✅
6. ~~3.1.2 Tooltips Contextuales~~ ✅
7. ~~3.1.3 Checklist Primeros Pasos~~ ✅
8. ~~3.3.1 Import Parcial~~ ✅
9. 3.3.3 Progreso + Cancelación — streaming de progreso, chunks de 50
10. 3.2.1 What's New — modal de novedades, changelog

## Decisiones tomadas en sesiones anteriores

### 3.3.2 Plantilla CSV
- **Comentarios CSV con `#`**: convención estándar. Las 5 funciones de `csv.parser.ts` filtran `!line.trimStart().startsWith('#')`. Campos entre comillas como `"#tag"` NO se filtran.
- **Exportar muestra**: IPC `FEATURE_EXPORT_SAMPLE` en `feature.ipc.ts`, carga TODOS los features para resolver `parentFeatureId` → nombre, pero solo exporta los primeros 10.
- **Indicadores visuales**: Leyenda `* = requerido` + badges `(opcional)` en labels.

### 3.1.5 Iconos de Ayuda
- **TooltipProvider global**: `delayDuration={300}` en `App.tsx`, compatible con el provider interno de Sidebar (`delayDuration={0}`).
- **HelpIcon**: `components/ui/help-icon.tsx` — HelpCircle icon + Radix Tooltip rico, props `title?`, `description`, `hidden?`, `size: 'sm'|'md'`.
- **Prop `hidden`**: preparada para integración futura con onboarding checklist (3.1.3), no conectada aún.

### 3.1.4 Divulgación Progresiva
- **3 niveles**: L0 (0-4 features: solo Componente), L1 (5+: +Pantalla, Acción), L2 (15+: todas las 6).
- **Constantes**: `NATURE_DISCOVERY_LEVELS`, `computeDiscoveryLevel()`, `getNaturesForLevel()` en `nature.constants.ts`.
- **Hook**: `useNatureDiscovery(projectId, featureCount, unlockAllGlobal)` en `hooks/use-nature-discovery.ts` — localStorage per-project, solo sube nivel, toast sonner al desbloquear.
- **NatureSelect**: props `availableNatures?` y `onUnlockAll?` — filtra opciones, muestra "Ver todas las naturalezas" al fondo.
- **Settings**: `unlockAllNatures` en `AppSettings` + toggle Switch en sección "Mapa del Proyecto".
- **Wiring**: hook en EditTab (features page) → props a NatureLupa, FeatureDetailPanel, CreateFeatureDialog.

### 3.3.1 Import Parcial
- **ImportError type**: `{ rowIndex, featureName, errorType, message, originalData }` — 5 categorías: duplicate, missing_required, invalid_value, parent_not_found, other
- **Éxito parcial**: `success = imported > 0 || replaced > 0` (antes requería errors.length === 0)
- **Validación pre-insert**: nombre vacío → `missing_required`, padre no resolvido → `parent_not_found`; errores DB → categorización por keywords (unique→duplicate, invalid→invalid_value)
- **ResultStep rediseñado**: 3 estados (completada/parcial/error), summary por categoría con conteo, descarga CSV, reintentar fallidos
- **retryFailed()**: extrae `originalData` de cada `ImportError` → reconstruye `parseResult` → vuelve a step preview
- **CSV de errores**: `generateErrorsCsv()` local en dialog — headers: nombre, descripcion, keywords, naturaleza, motivo_error

### 3.1.2 Tooltips Contextuales
- **OnboardingTooltip**: `@radix-ui/react-popover` + controlled `open`, arrow, 4 tooltips con prioridad
- **OnboardingProvider**: cola por prioridad, un solo tooltip activo, `dismissedOnboardingTooltips` en AppSettings
- **Reset**: "Reiniciar guías interactivas" en Settings > Mapa del Proyecto

### 3.1.3 Checklist Primeros Pasos
- **Zustand store** (no extender OnboardingProvider): semántica distinta, acceso sin Provider via `getState()`
- **Posición absolute** dentro de `<main>` en Shell: se auto-ajusta con sidebar
- **Confetti CSS-only**: 12 partículas, keyframe `confetti-fall`, sin dependencia externa
- **completeStep() idempotente**: no-op si ya completado o dismissed

## Archivos clave para tareas restantes
- `electron/main/services/import/import.service.ts` — Servicio de import (3.3.3 progreso + cancelación)
- `electron/renderer/components/features/import-features-dialog.tsx` — Dialog de import (3.3.3 progreso)
- `electron/renderer/hooks/use-import.ts` — Hook de import (3.3.3 cancelación)
- `electron/renderer/components/layout/Shell.tsx` — Layout principal (3.2.1 what's new)
- `electron/renderer/components/layout/Sidebar.tsx` — (3.2.1 badge)

## Contexto relevante acumulado
- `useHotkey` hook en `hooks/use-hotkey.ts` soporta `allowInInputs` option
- Copilot tiene 9 tools optimizadas, streaming con fases, error inline, multi-tool preview
- Tree virtual con type-ahead, roving tabindex, F6 entre paneles
- Nature framework: 6 naturalezas, NatureBadge/NatureSelect, inference en import, divulgación progresiva
- electron-store para persistencia de UI state (sidebar, copilot, settings globales)
- localStorage para preferencias UI simples (sidebar collapsed, nature discovery per-project)
- Radix Tooltip ya activo globalmente — usar `HelpIcon` o `Tooltip`/`TooltipTrigger`/`TooltipContent` directamente
- Pre-existing TS errors en mock files (database.service.mock, feature.service.mock) y code-analysis.service.ts — ignorar
- `ImportResult.errors` es `ImportError[]` (no string[]) desde 3.3.1
- OnboardingProvider (tooltips) y ChecklistStore (checklist) son sistemas paralelos e independientes

## Instrucciones
1. Lee `docs/fase-3-onboarding-import.md` para el detalle completo de cada sub-tarea
2. Antes de implementar, haz EnterPlanMode para confirmar el enfoque
3. Sigue el orden de implementación sugerido (quick wins primero)
4. Al completar cada sub-tarea, marca el checkbox en el .md correspondiente
5. Al completar la fase completa, actualiza este prompt con el nuevo estado
```
