# Fase 1: Foundations

> Performance + Drag & Drop + Command Palette
> Pre-requisito para todas las fases siguientes.

---

## 1.1 Performance

### 1.1.1 SQLite Optimizations
**Objetivo**: Eliminar bloqueos de lectura/escritura y acelerar queries frecuentes.

**Tareas**:
- [x] Activar WAL mode: `PRAGMA journal_mode=WAL`
- [x] Configurar `PRAGMA synchronous=NORMAL` (balance seguridad/velocidad)
- [x] Aumentar cache: `PRAGMA cache_size=10000`
- [x] Revisar índices en tabla `features` (columnas: `project_id`, `parent_id`, `status`, `nature`)
- [x] Revisar índices en tabla `feature_notes` y `copilot_memory`
- [x] Agregar prepared statements para queries repetidas (listado de features, b煤squeda por parent)

**Criterios de aceptaci贸n**:
- Lecturas concurrentes no bloquean escrituras
- Query de 谩rbol completo (500+ features) < 50ms
- No regresi贸n en tests existentes de database.service

**Archivos afectados**: `electron/main/services/database.service.ts`

---

### 1.1.2 Virtual Scrolling
**Objetivo**: Renderizar solo los elementos visibles en listas largas.

**Tareas**:
- [x] Instalar `@tanstack/react-virtual`
- [x] Implementar virtual scrolling en `FeatureTree` para proyectos con 50+ nodos estructurales
- [x] Implementar virtual scrolling en preview de import (tabla con 100+ filas)
- [x] Mantener funcionalidad de expand/collapse con virtualizaci贸n
- [ ] Testear con dataset de 500+ features

**Criterios de aceptaci贸n**:
- 谩rbol con 500 nodos renderiza en < 100ms
- Scroll fluido a 60fps
- Expand/collapse funciona correctamente con items virtualizados
- B煤squeda con auto-expansi贸n sigue funcionando

**Archivos afectados**: `feature-tree.tsx`, `feature-tree-item.tsx`, import preview

---

### 1.1.3 Lazy Loading de Rutas
**Objetivo**: Reducir tiempo de startup cargando solo la ruta activa.

**Tareas**:
- [x] Envolver rutas secundarias con `React.lazy()` + `Suspense`:
  - Settings
  - History
  - Import dialogs
  - AI connection test dialog
- [x] Agregar fallback con `LoadingSpinner` durante carga
- [ ] Dynamic import de AI providers (`gemini.provider.ts`, `openai-compatible.provider.ts`)
- [ ] Medir tiempo de startup antes/despu茅s con `performance.mark()`

**Criterios de aceptaci贸n**:
- Startup < 2s hasta first meaningful paint
- Navegaci贸n a rutas lazy < 500ms de carga
- No flash of content en transiciones

**Archivos afectados**: Router principal, `Shell.tsx`

---

### 1.1.4 IPC Batching
**Objetivo**: Reducir overhead de comunicaci贸n main鈫揜enderer.

**Tareas**:
- [x] Agrupar updates del copilot streaming (buffer 50ms antes de enviar)
- [x] Batch de feature updates cuando se modifiquen m煤ltiples features (drag & drop, bulk ops) — N/A: no hay UI de bulk ops; se implementar谩 cuando exista
- [x] Revisar que no existan `sendSync()` en el c贸digo (reemplazar por `invoke`) — Verificado: no existe sendSync
- [x] Implementar debounce en eventos de alta frecuencia (resize, search input)

**Criterios de aceptaci贸n**:
- Streaming del copilot no env铆a m谩s de 20 mensajes IPC/segundo
- Operaciones batch (mover 5 features) generan 1 roundtrip IPC, no 5

**Archivos afectados**: `copilot.ipc.ts`, `features.ipc.ts`, preload

---

## 1.2 Drag & Drop en 脕rbol Jer谩rquico

### 1.2.1 Setup de Biblioteca
**Objetivo**: Integrar sistema de drag & drop optimizado para trees.

**Tareas**:
- [x] ~~Instalar @atlaskit/pragmatic-drag-and-drop~~ Reutilizado @dnd-kit/core (ya instalado)
- [x] Crear hook `useTreeDragDrop` que encapsule la l贸gica
- [x] Definir tipos: `DragSource` (feature id, depth, parent_id) y `DropTarget` (position: before/after/inside)

**Archivos afectados**: nuevo hook en `electron/renderer/hooks/`, `package.json`

---

### 1.2.2 Drag Visual
**Objetivo**: Feedback visual claro durante el arrastre.

**Tareas**:
- [x] Ghost element personalizado: nombre del nodo + badge de nivel (M/V/B/E) + count de hijos
- [x] Opacidad 0.6 en ghost, 0.4 en item original durante drag
- [x] L铆nea horizontal azul para "insertar como hermano" (before/after)
- [x] Borde/highlight para "insertar como hijo" (inside)
- [x] Icono de restricci贸n para drops no v谩lidos (ej: mover M贸dulo dentro de Elemento)
- [x] Auto-scroll cuando cursor est谩 a <40px del borde superior/inferior del contenedor

**Criterios de aceptaci贸n**:
- Usuario distingue claramente las 3 operaciones (before, after, inside)
- No se puede crear jerarqu铆a inv谩lida (ej: M贸dulo como hijo de Elemento)
- Auto-scroll funciona en 谩rboles largos

**Archivos afectados**: `feature-tree-item.tsx`, `feature-tree.tsx`, nuevos estilos CSS

---

### 1.2.3 Drop Logic + Backend
**Objetivo**: Persistir cambios de posici贸n en base de datos.

**Tareas**:
- [x] Crear IPC handler `FEATURE_MOVE` que reciba `{ featureId, newParentId, newPosition }`
- [x] Implementar l贸gica de reordenamiento en `FeatureService` (actualizar `parent_id` + `sort_order`)
- [x] Validar reglas de negocio:
  - No mover nodo dentro de s铆 mismo o sus descendientes
  - Respetar profundidad m谩xima (depth 3+ = Elemento)
  - Nodos reservados (Global, Shared) no se mueven
- [x] Actualizar 谩rbol en renderer tras drop exitoso
- [ ] Emitir evento para Activity Feed (futuro)

**Criterios de aceptaci贸n**:
- Mover feature entre hermanos actualiza orden correctamente
- Mover feature a nuevo padre actualiza `parent_id` y recalcula depth/level
- Operaciones inv谩lidas se rechazan con feedback visual

**Archivos afectados**: nuevo handler IPC, `feature.service.ts`, `ipc-channels.ts`

---

### 1.2.4 Undo y Accesibilidad DnD
**Objetivo**: Permitir deshacer y ofrecer alternativa sin mouse.

**Tareas**:
- [x] Toast "Nodo movido" con bot贸n "Deshacer" (visible 8 segundos)
- [x] Guardar estado anterior (parent_id, position) para undo
- [x] `Ctrl+Z` deshace 煤ltimo movimiento
- [ ] Alternativa por teclado: `Enter` inicia modo drag, `Tab` navega targets, `Enter` suelta, `Escape` cancela
- [x] Auto-colapsar nodo al iniciar drag si tiene hijos expandidos
- [x] Auto-expandir nodo colapsado al mantener hover 500ms durante drag

**Criterios de aceptaci贸n**:
- Undo restaura posici贸n original correctamente
- Flujo completo de drag & drop posible sin mouse
- Anuncio de screen reader: "Nodo X movido a Y"

**Archivos afectados**: `feature-tree-item.tsx`, toast system, undo stack

---

## 1.3 Command Palette (Cmd+K)

### 1.3.1 Infraestructura del Palette
**Objetivo**: Crear componente base con b煤squeda fuzzy.

**Tareas**:
- [x] Crear componente `CommandPalette` (dialog modal con input de b煤squeda)
- [x] Implementar fuzzy search (librer铆a `fuse.js` o similar)
- [x] Registrar shortcut global `Cmd+K` / `Ctrl+K`
- [x] Categor铆as de comandos: Navegaci贸n, Acciones, Features, Settings
- [x] Mostrar shortcut de teclado al lado de cada comando (si existe)
- [x] Historial de comandos recientes (top 5)

**Criterios de aceptaci贸n**:
- Se abre con Cmd+K desde cualquier p谩gina
- B煤squeda fuzzy encuentra "crt feat" para "Crear feature"
- Escape cierra el palette
- Enter ejecuta el comando seleccionado

**Archivos afectados**: nuevo componente en `components/`, `Shell.tsx`

---

### 1.3.2 Comandos de Navegaci贸n
**Objetivo**: Navegar a cualquier parte de la app instant谩neamente.

**Tareas**:
- [x] "Ir a Proyecto X" 鈫? navega a la p谩gina del proyecto
- [ ] "Ir a Feature X" 鈫? selecciona feature en 谩rbol y abre lupa/detail
- [x] "Ir a Settings" / "Ir a History" / "Ir a Import"
- [x] "Abrir Copilot" / "Cerrar Copilot"
- [ ] B煤squeda de features por nombre dentro del palette (inline, sin cambiar de p谩gina)

**Criterios de aceptaci贸n**:
- Buscar "Login" muestra todas las features con "Login" en el nombre
- Seleccionar un resultado navega y selecciona la feature en el 谩rbol

**Archivos afectados**: `CommandPalette`, router, feature store

---

### 1.3.3 Comandos de Acci贸n
**Objetivo**: Ejecutar acciones frecuentes sin navegar men煤s.

**Tareas**:
- [x] "Crear feature" (abre dialog de creaci贸n)
- [x] "Crear feature hijo de [seleccionado]"
- [x] "Importar CSV"
- [x] "Cambiar vista: Jer谩rquica / Plana"
- [x] "Cambiar tema: Claro / Oscuro"
- [ ] "Test de conexi贸n IA"
- [ ] Comandos contextuales: si hay feature seleccionada, mostrar "Editar [nombre]", "Eliminar [nombre]", "Cambiar estado"

**Criterios de aceptaci贸n**:
- Comandos contextuales solo aparecen cuando aplican
- Acciones destructivas ("Eliminar") piden confirmaci贸n

**Archivos afectados**: `CommandPalette`, registros de comandos

---

### 1.3.4 Extensibilidad
**Objetivo**: Permitir que futuras fases registren nuevos comandos f谩cilmente.

**Tareas**:
- [x] Crear `CommandRegistry` (singleton o context) con API: `register(command)`, `unregister(id)`, `search(query)`
- [x] Tipo `Command`: `{ id, label, category, shortcut?, icon?, action, isAvailable? }`
- [x] Cada p谩gina/componente puede registrar sus propios comandos al montarse
- [ ] Documentar patr贸n de registro para futuras fases

**Criterios de aceptaci贸n**:
- Fase 2 puede agregar comandos del copilot sin tocar CommandPalette
- Fase 4 puede agregar "Cambiar a vista Kanban" sin modificar c贸digo base

**Archivos afectados**: nuevo servicio `command-registry.ts`

---

## Orden de Implementaci贸n Sugerido

```
1.1.1 SQLite WAL          鈹? Quick win, sin dependencias
1.1.3 Lazy Loading         鈹? Quick win, mejora startup
1.3.1 Command Palette base 鈹? Fundamento para todo lo dem谩s
1.3.2 Navegaci贸n           鈹? Usable inmediatamente
1.3.3 Acciones             鈹? Extiende el palette
1.3.4 Extensibilidad       鈹? Permite futuras fases
1.1.2 Virtual Scrolling    鈹? Necesario antes de DnD con muchos nodos
1.2.1 DnD Setup            鈹? Inicia drag & drop
1.2.2 DnD Visual           鈹? Feedback visual
1.2.3 DnD Backend          鈹? Persistencia
1.2.4 DnD Undo + A11y      鈹? Pulido final
1.1.4 IPC Batching         鈹? Optimizaci贸n fina, puede hacerse en paralelo
```
