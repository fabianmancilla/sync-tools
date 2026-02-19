# Fase 2: Copilot & Accessibility

> Copilot mejorado + Navegaci贸n por teclado + Accesibilidad WCAG 2.2 AA
> Requiere: Fase 1 completada (Command Palette para registro de shortcuts).

---

## 2.1 Copilot Mejorado

### 2.1.1 Acciones Inline en Detail Panel
**Objetivo**: Permitir invocar la IA desde el contexto actual sin abrir el chat.

**Tareas**:
- [x] Agregar bot贸n "Generar descripci贸n" en `FeatureDetailPanel` y `NatureLupa` (visible cuando descripci贸n est谩 vac铆a)
- [x] Agregar bot贸n "Sugerir hijos" en nodos estructurales (M贸dulo, Vista, Bloque)
- [x] Al hacer click, enviar prompt pre-armado al copilot y abrir sidebar autom谩ticamente
- [x] Indicador de loading inline mientras la IA procesa
- [x] Resultado se aplica directamente al feature (con confirmaci贸n para ediciones)

**Criterios de aceptaci贸n**:
- Bot贸n visible solo cuando la acci贸n es relevante (no mostrar "Sugerir hijos" en nodos hoja)
- El resultado del copilot se refleja en el detail panel sin refresh manual
- Si el copilot no est谩 configurado, el bot贸n muestra tooltip "Configura IA en Settings"

**Archivos afectados**: `feature-detail-panel.tsx`, `nature-lupa.tsx`, copilot store

---

### 2.1.2 Preview de Plan Multi-Tool
**Objetivo**: Antes de ejecutar operaciones que modifican m煤ltiples features, mostrar resumen.

**Tareas**:
- [x] Detectar cuando el copilot planea ejecutar 2+ tools consecutivas
- [x] Mostrar card de resumen: "Voy a: 1) Crear feature X, 2) Crear feature Y, 3) Mover Z"
- [x] Botones: [Ejecutar todo] [Ejecutar paso a paso] [Cancelar]
- [x] "Paso a paso" ejecuta una tool, muestra resultado, pide confirmaci贸n para la siguiente
- [x] Si una tool falla, detener y mostrar error con opci贸n de continuar con las restantes

**Criterios de aceptaci贸n**:
- Operaciones de lectura (list_features, get_feature) NO muestran preview (se ejecutan directo)
- Solo operaciones de escritura (create, update, delete) generan preview
- El usuario puede cancelar en cualquier punto sin efectos parciales no deseados

**Archivos afectados**: `copilot-tools.ts` (backend), `CopilotConfirmation` (UI)

---

### 2.1.3 Errores Inline en Chat
**Objetivo**: Reemplazar banner de error gen茅rico por mensajes contextuales en la conversaci贸n.

**Tareas**:
- [x] Crear tipo de mensaje `system-error` con icono de advertencia y fondo sutil
- [x] Incluir informaci贸n espec铆fica del error: qu茅 fall贸, por qu茅, qu茅 hacer
- [x] Bot贸n "Reintentar" que reenv铆a el 煤ltimo mensaje del usuario
- [x] Sugerencias accionables como chips clickeables:
  - Error de feature no encontrada 鈫? "Buscar features con nombre similar"
  - Error de conexi贸n IA 鈫? "Verificar configuraci贸n" / "Reintentar"
  - Error de validaci贸n 鈫? "Corregir par谩metros: falta campo X"
- [x] Eliminar banner de error global (reemplazado por errores inline)

**Criterios de aceptaci贸n**:
- Cada tipo de error tiene mensaje y sugerencias espec铆ficas
- "Reintentar" funciona correctamente y no duplica mensajes
- Errores de red ofrecen retry autom谩tico con backoff (3 intentos)

**Archivos afectados**: `CopilotMessage`, `CopilotPanel`, copilot store, `copilot.ipc.ts`

---

### 2.1.4 Streaming Granular
**Objetivo**: Comunicar al usuario qu茅 est谩 haciendo la IA en cada momento.

**Tareas**:
- [x] Definir estados de streaming:
  - `thinking`: "Analizando tu solicitud..."
  - `reading`: "Consultando features del proyecto..."
  - `executing`: "Ejecutando [nombre_tool]... (2/4)"
  - `writing`: "Generando respuesta..."
- [x] Mostrar estado actual debajo del indicador de typing
- [x] Progress bar cuando hay m煤ltiples tools: "Paso 2 de 4"
- [x] Transiciones suaves entre estados (fade)

**Criterios de aceptaci贸n**:
- Usuario siempre sabe en qu茅 fase est谩 la IA
- No hay periodos de "silencio" sin indicador visual

**Archivos afectados**: `CopilotToolIndicator`, `CopilotPanel`, streaming handler

---

### 2.1.5 Empty State del Copilot
**Objetivo**: Cuando no hay conversaci贸n, guiar al usuario con sugerencias.

**Tareas**:
- [x] Dise帽ar empty state con icono/ilustraci贸n y texto: "Preg煤ntame sobre tu proyecto"
- [x] 3-4 chips de sugerencias clickeables (dinámicos seg煤n contexto):
  - Sin features: "Crea la estructura de tu proyecto", "Importa desde CSV"
  - Con features: "Res煤meme el estado del proyecto", "Sugiere mejoras para [m贸dulo seleccionado]"
  - Con feature seleccionada: "Describe [feature]", "Sugiere hijos para [feature]"
- [x] Los chips llenan el input y lo env铆an al hacer click
- [x] Mostrar tambi茅n al iniciar nueva conversaci贸n (no solo la primera vez)

**Criterios de aceptaci贸n**:
- Sugerencias son contextuales (cambian seg煤n estado del proyecto)
- Click en chip env铆a el mensaje inmediatamente
- El empty state desaparece al enviar el primer mensaje

**Archivos afectados**: `CopilotPanel`, copilot store

---

## 2.2 Navegaci贸n por Teclado

### 2.2.1 Atajos Globales
**Objetivo**: Acciones frecuentes accesibles desde teclado.

**Tareas**:
- [x] Crear hook `useGlobalShortcuts` en `Shell.tsx`
- [x] Registrar atajos:
  - `Cmd+K` / `Ctrl+K`: Command Palette (ya de Fase 1)
  - `Cmd+N` / `Ctrl+N`: Crear feature
  - `Cmd+F` / `Ctrl+F`: Buscar en 谩rbol (focus en search input)
  - `Cmd+B` / `Ctrl+B`: Toggle sidebar izquierda
  - `Cmd+Shift+C` / `Ctrl+Shift+C`: Toggle copilot
  - `Cmd+1-5` / `Ctrl+1-5`: Cambiar entre p谩ginas principales
  - `Escape`: Cerrar dialog/panel activo
- [x] Mostrar atajos en tooltips de botones correspondientes
- [x] Registrar atajos en el Command Palette (visibles al buscar)
- [x] Evitar conflictos con atajos nativos del OS y del browser

**Criterios de aceptaci贸n**:
- Todos los atajos funcionan consistentemente en macOS y Windows/Linux
- No hay conflictos con inputs de texto (atajos se ignoran cuando focus est谩 en input/textarea)
- Atajos visibles en tooltips y en Command Palette

**Archivos afectados**: `Shell.tsx`, Command Palette (Fase 1), tooltips de botones

---

### 2.2.2 Navegaci贸n de 脕rbol por Teclado
**Objetivo**: Control completo del 谩rbol jer谩rquico sin mouse.

**Tareas**:
- [x] Implementar handler `onKeyDown` en `FeatureTree`:
  - `鈫? / 鈫?`: Navegar entre items visibles (roving tabindex)
  - `鈫?`: Expandir nodo colapsado / mover a primer hijo si expandido
  - `鈫?`: Colapsar nodo expandido / mover a padre si colapsado
  - `Enter` / `Space`: Seleccionar nodo (abrir en panel derecho)
  - `Home`: Primer nodo del 谩rbol
  - `End`: 脷ltimo nodo visible
  - Type-ahead: escribir letras salta al nodo que coincida
- [x] Distinguir visualmente **focus** (anillo azul) vs **selecci贸n** (fondo highlight)
- [x] `tabindex="0"` en item enfocado, `tabindex="-1"` en los dem谩s

**Criterios de aceptaci贸n**:
- Flujo completo de navegaci贸n posible sin mouse
- Focus visible y distinguible de selecci贸n
- Type-ahead funciona con caracteres especiales (acentos)

**Archivos afectados**: `feature-tree.tsx`, `feature-tree-item.tsx`

---

### 2.2.3 Gesti贸n de Foco en Master-Detail
**Objetivo**: El foco se mueve inteligentemente entre paneles.

**Tareas**:
- [x] Al seleccionar nodo en 谩rbol, mover foco al panel derecho (primer elemento interactivo)
- [x] `Escape` en panel derecho devuelve foco al 谩rbol (al item seleccionado)
- [x] Al abrir dialog (crear, eliminar), trampa de foco dentro del dialog
- [x] Al cerrar dialog, restaurar foco al elemento que lo abri贸
- [x] `Tab` navega dentro del panel activo, no salta entre paneles
- [x] `F6` o `Ctrl+F6` para saltar entre paneles (sidebar 鈫? 谩rbol 鈫? detail 鈫? copilot)

**Criterios de aceptaci贸n**:
- Nunca hay "foco perdido" (focus siempre en un elemento visible)
- Dialogs atrapan foco correctamente
- Cambio entre paneles predecible y consistente

**Archivos afectados**: `features/index.tsx`, `Shell.tsx`, dialog components

---

## 2.3 Accesibilidad WCAG 2.2 AA

### 2.3.1 ARIA Roles y Atributos
**Objetivo**: Hacer el 谩rbol y paneles sem谩nticamente correctos para lectores de pantalla.

**Tareas**:
- [x] `FeatureTree`: `role="tree"`, `aria-label="脕rbol de features del proyecto"`
- [x] `FeatureTreeItem`: `role="treeitem"`, `aria-expanded`, `aria-selected`, `aria-level`
- [x] Grupo de hijos: `role="group"`
- [x] `NatureLupa`: `role="region"`, `aria-label="Detalle de [nombre del nodo]"`
- [x] `CopilotPanel`: messages con `role="log"`, `aria-live="polite"`
- [x] `NatureBadge`: `aria-label="Naturaleza: [tipo]"` (no solo icono visual)
- [x] `StatusPills`: `aria-label="Estado: [estado]"`
- [x] Breadcrumb: `role="navigation"`, `aria-label="Ubicaci贸n jer谩rquica"`

**Criterios de aceptaci贸n**:
- VoiceOver (macOS) puede navegar el 谩rbol completo
- Lectores de pantalla anuncian nivel, estado de expansi贸n y selecci贸n
- Mensajes del copilot se anuncian cuando llegan

**Archivos afectados**: `feature-tree.tsx`, `feature-tree-item.tsx`, `nature-lupa.tsx`, `CopilotPanel`, `nature-badge.tsx`, `status-pills.tsx`, `hierarchy-breadcrumb.tsx`

---

### 2.3.2 Reduced Motion
**Objetivo**: Respetar preferencias del sistema operativo.

**Tareas**:
- [x] Agregar media query global en `globals.css`:
  ```css
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after {
      animation-duration: 0.01ms !important;
      transition-duration: 0.01ms !important;
      animation-iteration-count: 1 !important;
    }
  }
  ```
- [x] Verificar que page transitions (`animate-fade-up`) se desactivan
- [x] Verificar que tree expand/collapse funciona sin animaci贸n
- [x] Verificar que sidebar slide funciona instant谩neamente

**Criterios de aceptaci贸n**:
- Con `prefers-reduced-motion: reduce` activado, no hay animaciones visibles
- Funcionalidad intacta sin animaciones

**Archivos afectados**: `globals.css`

---

### 2.3.3 Contraste y Color
**Objetivo**: Asegurar contraste suficiente en ambos temas.

**Tareas**:
- [x] Auditar semantic tokens con WebAIM Contrast Checker
- [x] Verificar contraste de `--muted-foreground` sobre `--background` (鈮? 4.5:1)
- [x] Verificar contraste de `--border` (鈮? 3:1 para componentes UI)
- [x] Verificar que nature colors tienen contraste suficiente en ambos temas
- [x] Verificar status colors (success/error/warning) en modo oscuro
- [x] No depender 煤nicamente del color para comunicar estado (agregar iconos/patrones)

**Criterios de aceptaci贸n**:
- Todos los textos cumplen 4.5:1 (normal) o 3:1 (grande)
- Todos los componentes UI cumplen 3:1 vs fondo
- Estados distinguibles sin color (por forma/icono)

**Archivos afectados**: `globals.css`, tokens de color

---

### 2.3.4 Labels y Anuncios
**Objetivo**: Todos los elementos interactivos tienen etiqueta accesible.

**Tareas**:
- [x] Auditar botones icon-only y agregar `aria-label`:
  - Toggle sidebar, toggle copilot, botones de acci贸n en tree items
  - Botones de status, nature select, search clear
- [x] Inputs sin `<label>` visible: agregar `aria-label` o `aria-labelledby`
- [x] `CopilotInput`: `aria-label="Escribe tu mensaje al copilot"`
- [x] Search input del 谩rbol: `aria-label="Buscar features"`
- [x] Anuncios para acciones completadas: `aria-live` region para toasts

**Criterios de aceptaci贸n**:
- axe DevTools reporta 0 errores de accesibilidad
- Todos los botones y inputs son anunciados correctamente por VoiceOver

**Archivos afectados**: M煤ltiples componentes (auditor铆a previa necesaria)

---

## Orden de Implementaci贸n Sugerido

```
2.3.2 Reduced Motion           鈹? Quick win (5 min)
2.3.4 Labels y Anuncios        鈹? Quick win (30 min de auditor铆a + fixes)
2.3.1 ARIA Roles               鈹? Fundamento para navegaci贸n por teclado
2.2.2 Navegaci贸n de 脕rbol      鈹? Requiere ARIA roles
2.2.1 Atajos Globales          鈹? Requiere Command Palette de Fase 1
2.2.3 Gesti贸n de Foco          鈹? Requiere navegaci贸n de 谩rbol
2.3.3 Contraste                鈹? Independiente, puede ser paralelo
2.1.5 Empty State Copilot      鈹? Quick win
2.1.3 Errores Inline           鈹? Mejora inmediata de UX
2.1.4 Streaming Granular       鈹? Complementa errores inline
2.1.1 Acciones Inline          鈹? Requiere copilot funcional
2.1.2 Preview Multi-Tool       鈹? M谩s complejo, depende de acciones inline
```
