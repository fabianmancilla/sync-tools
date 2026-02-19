# Roadmap de Mejoras — sync-tools

> Planificaci贸n estrat茅gica para optimizar funcionalidad y usabilidad.
> Basado en investigaci贸n de mejores pr谩cticas 2025-2026 (Linear, Notion, Figma, VS Code, Cursor).

---

## Visi贸n General

El roadmap se organiza en **5 fases secuenciales**, cada una construyendo sobre la anterior. Cada fase tiene un documento detallado con tareas at贸micas, criterios de aceptaci贸n y dependencias.

```
Fase 1: Foundations        ────── Performance + Drag & Drop + Command Palette
Fase 2: Interaction        ────── Copilot mejorado + Teclado + Accesibilidad
Fase 3: Onboarding        ────── Primera experiencia + Import mejorado
Fase 4: Views & Collab    ────── Vistas m煤ltiples + Colaboraci贸n b谩sica
Fase 5: AI Intelligence   ────── An谩lisis inteligente + Insights autom谩ticos
```

---

## Resumen por Fase

### [Fase 1: Foundations](./fase-1-foundations.md)
**Objetivo**: Solidificar la base t茅cnica y habilitar las dos interacciones m谩s demandadas.

| Mejora | Impacto | Esfuerzo |
|--------|---------|----------|
| Performance (SQLite WAL, virtual scroll, lazy load) | Medio-Alto | Bajo-Medio |
| Drag & Drop en 谩rbol jer谩rquico | Alto | Medio-Alto |
| Command Palette (Cmd+K) | Alt铆simo | Medio |

**Entregables**: App m谩s r谩pida, 谩rbol reorganizable con drag, navegaci贸n instant谩nea por comando.

---

### [Fase 2: Interaction](./fase-2-copilot-accessibility.md)
**Objetivo**: Elevar la calidad de interacci贸n con el copilot y hacer la app accesible.

| Mejora | Impacto | Esfuerzo |
|--------|---------|----------|
| Copilot: acciones inline, preview de plan, errores mejorados | Alto | Medio |
| Navegaci贸n completa por teclado | Alto | Medio |
| Accesibilidad (ARIA, foco, reduced motion, contraste) | Alto | Medio |

**Entregables**: Copilot con acciones contextuales, app 100% navegable sin mouse, WCAG 2.2 AA.

---

### [Fase 3: Onboarding](./fase-3-onboarding-import.md)
**Objetivo**: Reducir la curva de aprendizaje y pulir el flujo de importaci贸n.

| Mejora | Impacto | Esfuerzo |
|--------|---------|----------|
| Proyecto de ejemplo + tooltips + checklist | Alto | Medio |
| Divulgaci贸n progresiva de naturalezas | Medio-Alto | Bajo |
| Import: tolerancia parcial, plantilla, cancelaci贸n | Medio-Alto | Medio |

**Entregables**: Primera experiencia guiada, naturalezas desbloqueables, import robusto.

---

### [Fase 4: Views & Collaboration](./fase-4-views-collaboration.md)
**Objetivo**: Ofrecer m煤ltiples perspectivas del mismo dato y habilitar trabajo en equipo b谩sico.

| Mejora | Impacto | Esfuerzo |
|--------|---------|----------|
| Vista Kanban (por estado) | Alto | Medio |
| Vista Dashboard (m茅tricas y progreso) | Medio-Alto | Medio |
| Activity Feed + historial de cambios | Medio | Medio |
| Export enriquecido (metadata completa) | Medio | Bajo |
| Sistema de comentarios por feature | Medio | Medio |

**Entregables**: 4+ vistas del proyecto, timeline de actividad, export completo, discusiones por nodo.

---

### [Fase 5: AI Intelligence](./fase-5-ai-intelligence.md)
**Objetivo**: Convertir el mapa de proyecto en una herramienta de an谩lisis predictivo.

| Mejora | Impacto | Esfuerzo |
|--------|---------|----------|
| Detecci贸n de gaps en cobertura funcional | Medio | Medio |
| Score de riesgo por feature | Medio | Medio-Alto |
| Dependencias inferidas (co-cambio en git) | Medio | Alto |
| Documentaci贸n auto-generada por m贸dulo | Medio | Medio |

**Entregables**: Sugerencias proactivas de mejora, an谩lisis de riesgo, docs autom谩ticas.

---

## Quick Wins (Implementables Ya)

Independientes de las fases, se pueden hacer inmediatamente:

| Quick Win | Esfuerzo | Archivo afectado |
|-----------|----------|------------------|
| `prefers-reduced-motion` en CSS | 5 min | `globals.css` |
| `PRAGMA journal_mode=WAL` en SQLite | 10 min | `database.service.ts` |
| ARIA roles b谩sicos en tree view | 1-2 hrs | `feature-tree.tsx`, `feature-tree-item.tsx` |
| Empty state con sugerencias en copilot | 1 hr | `copilot-panel.tsx` |
| Plantilla CSV descargable | 1-2 hrs | `import-dialog.tsx` |
| `aria-label` en botones icon-only | 30 min | Varios componentes |

---

## Dependencias entre Fases

```
Fase 1 (Foundations)
  鉂斤笍 Performance 鈫? requerido por todas las fases (virtual scroll para vistas m煤ltiples)
  鉂斤笍 Command Palette 鈫? Fase 2 lo extiende con shortcuts, Fase 3 lo usa para descubrimiento
  鉂斤笍 Drag & Drop 鈫? Fase 3 lo referencia en onboarding

Fase 2 (Interaction)
  鉂斤笍 Copilot mejorado 鈫? Fase 5 agrega tools de an谩lisis al copilot
  鉂斤笍 Teclado + A11y 鈫? fundamento para todas las fases siguientes

Fase 3 (Onboarding)
  鉁? Independiente (puede empezar en paralelo con Fase 2 tras Fase 1)

Fase 4 (Views & Collab)
  鉂斤笍 Requiere virtual scroll de Fase 1
  鉂斤笍 Activity Feed 鈫? Fase 5 lo enriquece con insights IA

Fase 5 (AI Intelligence)
  鉂斤笍 Requiere copilot mejorado de Fase 2
  鉂斤笍 Requiere activity feed de Fase 4
```

---

## Principios de Implementaci贸n

1. **No sobre-ingenier铆a**: cada mejora resuelve un problema concreto, no hipot茅tico
2. **Patrones existentes primero**: reutilizar IPC, stores, componentes UI ya creados
3. **Iteraci贸n incremental**: cada tarea dentro de una fase es independientemente desplegable
4. **Tests desde el inicio**: cada feature nueva incluye tests unitarios y/o de integraci贸n
5. **Accesibilidad no es opcional**: cada componente nuevo cumple WCAG 2.2 AA desde el d铆a 1
6. **IA como acelerador, no bloqueador**: si la IA falla, degradar gracefully a funcionalidad b谩sica

---

## 脥ndice de Documentos

- [Fase 1: Foundations](./fase-1-foundations.md) — Performance, Drag & Drop, Command Palette
- [Fase 2: Copilot & Accessibility](./fase-2-copilot-accessibility.md) — Copilot mejorado, teclado, ARIA
- [Fase 3: Onboarding & Import](./fase-3-onboarding-import.md) — Primera experiencia, import robusto
- [Fase 4: Views & Collaboration](./fase-4-views-collaboration.md) — Kanban, Dashboard, Activity, Comments
- [Fase 5: AI Intelligence](./fase-5-ai-intelligence.md) — Gaps, riesgo, dependencias, docs autom谩ticas
