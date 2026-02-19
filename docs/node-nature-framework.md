# Framework de Naturalezas de Nodo — Mapa del Proyecto

## Propósito

Complementar el [Framework de Jerarquía](./project-hierarchy-framework.md) con una segunda dimensión de clasificación: la **naturaleza** de cada nodo. Mientras la jerarquía define _dónde_ está un nodo (profundidad), la naturaleza define _qué es_ (su rol semántico).

El objetivo es que un LLM integrado al proceso de creación y edición de mapas pueda operar con un vocabulario preciso, sin ambigüedad, y pueda asistir de forma inteligente según el tipo de contenido que el usuario está modelando.

## Contexto: Dos dimensiones ortogonales

```
                    JERARQUÍA (dónde está)
                    Módulo → Vista → Bloque → Elemento

NATURALEZA        ┌──────────────────────────────────────┐
(qué es)          │  Pantalla    Componente    Acción     │
                  │  Flujo       Estado        Regla      │
                  └──────────────────────────────────────┘
```

Cada nodo del mapa tiene **dos clasificaciones simultáneas**:

- **Nivel jerárquico**: derivado de su profundidad en el árbol (Módulo, Vista, Bloque, Elemento).
- **Naturaleza**: declarada explícitamente al crear o clasificar el nodo.

La jerarquía es **posicional** (se calcula automáticamente). La naturaleza es **semántica** (la define el usuario o el LLM).

---

## Las 6 naturalezas

### 1. Pantalla

Interfaz visual que el usuario ve e interactúa directamente. Representa un contexto completo de interacción.

| Propiedad | Detalle |
|-----------|---------|
| Icono sugerido | `Monitor` / `Smartphone` |
| Qué modela | Páginas, vistas, modales bloqueantes, tabs principales |
| Puede contener | Componentes, Acciones, Estados |
| Propiedades únicas | Mockup/wireframe (futuro), ruta/URL, tipo (página, modal, drawer) |

**Ejemplos:**

```
[Admin] > [Pantalla: Dashboard]
[Auth] > [Pantalla: Login]
[Facturación] > [Pantalla: Historial de Pagos]
[Checkout] > [Pantalla: Confirmación de Orden]
```

**Convención de nombre:** Sustantivo descriptivo de lo que el usuario ve.
`Dashboard`, `Login`, `Detalle de Producto`, `Historial de Pagos`

---

### 2. Componente

Elemento visual reutilizable dentro de una pantalla. Representa una unidad de UI con responsabilidad específica.

| Propiedad | Detalle |
|-----------|---------|
| Icono sugerido | `Box` / `LayoutGrid` |
| Qué modela | Formularios, tablas, cards, listas, gráficos, barras de búsqueda |
| Puede contener | Otros Componentes (composición), Acciones |
| Propiedades únicas | Variantes, props, si es reutilizable entre pantallas |

**Ejemplos:**

```
[Dashboard] > [Componente: Tabla de Usuarios]
[Dashboard] > [Componente: Gráfico de Tendencias]
[Login] > [Componente: Formulario de Credenciales]
[Detalle de Producto] > [Componente: Galería de Imágenes]
```

**Convención de nombre:** `[TipoComponente] + de + [Contexto]`
`Tabla de Usuarios`, `Formulario de Pago`, `Card de Producto`

> Nota: Esta convención es la misma que el Framework de Jerarquía define para Bloques, ya que muchos Bloques son por naturaleza Componentes.

---

### 3. Acción

Operación que un usuario puede ejecutar. Representa un verbo — algo que _se hace_.

| Propiedad | Detalle |
|-----------|---------|
| Icono sugerido | `Zap` / `Play` |
| Qué modela | Operaciones CRUD, procesos disparados por el usuario, acciones de negocio |
| Puede contener | Sub-acciones (ej: "Cancelar plan" contiene "Confirmar cancelación" + "Procesar reembolso") |
| Propiedades únicas | Trigger (qué la dispara), resultado esperado, permisos requeridos, confirmación necesaria |

**Ejemplos:**

```
[Admin] > [Acción: Cancelar plan]
[Admin] > [Acción: Emitir reembolso]
[Admin] > [Acción: Impersonar usuario]
[Checkout] > [Acción: Aplicar cupón]
[Perfil] > [Acción: Cambiar contraseña]
```

**Convención de nombre:** Verbo infinitivo + contexto.
`Cancelar plan`, `Emitir reembolso`, `Aplicar descuento`, `Eliminar producto`

---

### 4. Flujo

Secuencia de pasos para lograr un objetivo. Representa un camino que el usuario o el sistema recorre. Es abstracto — no siempre corresponde a un elemento visual directo, pero se visualiza como diagrama.

| Propiedad | Detalle |
|-----------|---------|
| Icono sugerido | `GitBranch` / `Route` |
| Qué modela | User journeys, procesos de negocio, wizards, secuencias multi-paso |
| Puede contener | Pasos (que referencian Pantallas, Acciones u otros Flujos), condiciones, bifurcaciones |
| Propiedades únicas | Pasos ordenados, condiciones de bifurcación, punto de entrada, puntos de salida (éxito/error) |

**Ejemplos:**

```
[Auth] > [Flujo: Onboarding]
[Checkout] > [Flujo: Proceso de Compra]
[Auth] > [Flujo: Recuperar Contraseña]
[Admin] > [Flujo: Cancelación por Impago]
```

**Convención de nombre:** Sustantivo de proceso.
`Onboarding`, `Proceso de Compra`, `Recuperar Contraseña`, `Cancelación por Impago`

**Visualización especial:** Los Flujos se renderizan como **diagramas de nodos conectados** (similar a n8n) en el panel de lupa, no como listas. Cada paso del flujo puede referenciar nodos existentes del mapa (Pantallas, Acciones) o definir pasos abstractos.

```
  ┌─────────┐     ┌───────────┐     ┌─────────────┐
  │ Ingresa │────▸│ Valida    │────▸│ Redirige a  │
  │ Email   │     │ Existencia│     │ Reset Form  │
  └─────────┘     └───────────┘     └─────────────┘
                        │
                        ▾ (no existe)
                  ┌───────────┐
                  │ Muestra   │
                  │ Error     │
                  └───────────┘
```

---

### 5. Estado

Condición en la que una entidad, pantalla o proceso puede encontrarse. Representa un sustantivo estático — algo que _es_ en un momento dado.

| Propiedad | Detalle |
|-----------|---------|
| Icono sugerido | `Circle` / `ToggleLeft` |
| Qué modela | Estados de entidad (activo/inactivo), estados de UI (loading/error/empty), estados de proceso (pendiente/aprobado) |
| Puede contener | No contiene hijos (es un nodo hoja) |
| Propiedades únicas | Transiciones válidas (de → a), quién/qué dispara la transición |

**Ejemplos:**

```
[Usuario] > [Estado: Activo]
[Usuario] > [Estado: Suspendido]
[Suscripción] > [Estado: Trial]
[Suscripción] > [Estado: Cancelada por Impago]
[Pedido] > [Estado: En Preparación]
```

**Convención de nombre:** Adjetivo o participio descriptivo.
`Activo`, `Suspendido`, `En Revisión`, `Cancelado por Impago`

**Visualización especial:** Cuando se selecciona un grupo de Estados del mismo contexto, la lupa puede mostrar un **diagrama de transiciones** (máquina de estados):

```
  ┌────────┐    paga    ┌────────┐
  │ Trial  │───────────▸│ Activo │
  └────────┘            └────────┘
                            │
                      no paga │
                            ▾
                        ┌──────────┐   paga   ┌────────┐
                        │Suspendido│─────────▸│ Activo │
                        └──────────┘          └────────┘
                            │
                       30 días │
                            ▾
                        ┌──────────┐
                        │Cancelado │
                        └──────────┘
```

---

### 6. Regla

Lógica de negocio, restricción o política que gobierna el comportamiento del sistema. Representa un condicional — algo que _debe cumplirse_.

| Propiedad | Detalle |
|-----------|---------|
| Icono sugerido | `ShieldCheck` / `Scale` |
| Qué modela | Validaciones, políticas de acceso, restricciones de negocio, invariantes |
| Puede contener | No contiene hijos (es un nodo hoja) |
| Propiedades únicas | Condición (cuándo aplica), consecuencia (qué pasa si se cumple/no), alcance (a qué elementos aplica) |

**Ejemplos:**

```
[Auth] > [Regla: Máximo 3 intentos de login]
[Admin] > [Regla: Solo admin puede eliminar usuarios]
[Checkout] > [Regla: Monto mínimo para envío gratis]
[Suscripción] > [Regla: No downgrade con factura pendiente]
```

**Convención de nombre:** Frase declarativa de la restricción.
`Máximo 3 intentos de login`, `Solo admin puede eliminar`, `Monto mínimo $50 para envío gratis`

---

## Interacción naturaleza + jerarquía

### Afinidades sugeridas (no restricciones)

El sistema **sugiere** pero no obliga. Estas son las combinaciones más comunes:

| Nivel jerárquico | Naturalezas típicas | Notas |
|-----------------|--------------------|----|
| **Módulo** | — | El Módulo es un contenedor organizacional. No tiene naturaleza propia; agrupa todo lo de un área funcional. |
| **Vista** | Pantalla, Flujo | Una Vista suele SER una Pantalla o un Flujo. |
| **Bloque** | Componente, Acción, Estado, Regla | Un Bloque suele representar una pieza funcional concreta. |
| **Elemento** | Componente, Acción, Estado, Regla | Un Elemento es la unidad mínima, puede ser cualquier naturaleza. |

### Regla del Módulo

Un Módulo **no tiene naturaleza** — es siempre un contenedor organizacional. Esto es consistente con el framework de jerarquía donde el Módulo representa un área funcional completa.

### Naturaleza por defecto

Si un nodo no tiene naturaleza asignada, se trata como **Componente** (comportamiento actual implícito). Esto permite migración gradual de mapas existentes.

---

## Modelo de paneles

### Panel 1: Árbol de estructura (izquierda)

Muestra la **jerarquía organizacional** de forma limpia. No despliega todos los nodos hoja — el árbol se detiene en el nivel donde la lupa toma el control.

**Reglas del árbol:**

- Muestra siempre: Módulos y Vistas.
- Muestra Bloques solo si contienen hijos (son sub-contenedores).
- **No** muestra Elementos sueltos (Acciones, Componentes, Estados, Reglas a nivel hoja) — esos se ven en la lupa.
- Cada nodo muestra un **resumen cuantitativo** por naturaleza: `Admin → 15 pantallas · 40 acciones · 5 flujos`.
- Indicador de naturaleza: icono pequeño junto al nombre del nodo (solo para Vistas y Bloques que tengan naturaleza asignada).

**Comportamiento:**

```
▸ Auth                          2 pantallas · 1 flujo
▾ Admin Plataforma              2 vistas
    ▾ Admin                     15 pantallas · 40 acciones · 5 flujos
        ▸ Dashboard
        ▸ Usuarios
        ▸ Planes
    ▸ Reportes                  3 pantallas
▸ Checkout                      4 pantallas · 2 flujos
```

Esto resuelve el problema de los **270 bloques** desplegados — ahora el árbol muestra la estructura limpia y los conteos dan contexto sin saturar.

### Panel 2: Lupa de contenido (derecha)

Muestra el **contenido expandido** del nodo seleccionado en el árbol. Su presentación cambia según la naturaleza.

| Selección | La lupa muestra |
|-----------|----------------|
| **Módulo** | Descripción, Vistas/Pantallas contenidas (como cards), Flujos principales, Reglas globales, resumen de estados |
| **Vista sin naturaleza** | Lista de hijos agrupados por naturaleza (Componentes, Acciones, Estados, Reglas) |
| **Pantalla** | Mockup/wireframe (si existe), Componentes que contiene, Acciones disponibles, Estados relevantes |
| **Componente** | Descripción, variantes, en qué pantallas se usa, acciones que expone |
| **Acción** | Trigger, resultado esperado, permisos, confirmación, elementos relacionados |
| **Flujo** | **Diagrama visual de nodos conectados** (estilo n8n) con pasos, condiciones, bifurcaciones |
| **Estado** | Descripción, transiciones válidas (de/a), diagrama de máquina de estados si hay grupo |
| **Regla** | Condición, consecuencia, a qué elementos aplica, excepciones |

### Panel 3: Detalle profundo (condicional)

Aparece **solo cuando la naturaleza lo justifica**, como un panel adicional que no reemplaza la lupa sino que la complementa:

| Contexto | Panel 3 muestra |
|----------|-----------------|
| **Flujo seleccionado + paso del flujo** | Detalle del paso: qué pantalla/acción referencia, condiciones de entrada/salida |
| **Pantalla con mockup + componente seleccionado** | Propiedades del componente dentro del contexto de esa pantalla |
| **Grupo de estados** | Diagrama de transiciones completo mientras se edita un estado individual |

El tercer panel es una **evolución**, no un requisito inicial. El sistema funciona bien con 2 paneles; el tercero se activa cuando la complejidad del contenido lo necesita.

---

## Vocabulario para el LLM

### Ontología

El LLM debe entender el mapa del proyecto como:

```
Proyecto
  └─ Módulo (contenedor organizacional, sin naturaleza)
       └─ Nodo (tiene nivel jerárquico + naturaleza)
            ├─ Pantalla — "lo que el usuario ve"
            ├─ Componente — "una pieza visual con función específica"
            ├─ Acción — "lo que el usuario puede hacer"
            ├─ Flujo — "el camino que se recorre para lograr algo"
            ├─ Estado — "la condición en que algo se encuentra"
            └─ Regla — "lo que debe cumplirse"
```

### Frases de referencia para el LLM

Cuando el LLM genera o describe contenido del mapa, debe usar estas construcciones:

| Naturaleza | Frase del LLM | Ejemplo |
|-----------|---------------|---------|
| Pantalla | "La pantalla [X] muestra..." | "La pantalla Dashboard muestra un resumen de métricas" |
| Componente | "El componente [X] permite..." | "El componente Tabla de Usuarios permite filtrar y ordenar" |
| Acción | "La acción [X] se dispara cuando... y produce..." | "La acción Cancelar Plan se dispara desde el admin y desactiva la suscripción" |
| Flujo | "El flujo [X] comienza con... y termina en..." | "El flujo de Onboarding comienza con registro y termina en el dashboard" |
| Estado | "[Entidad] está en estado [X] cuando..." | "El usuario está en estado Suspendido cuando tiene 30 días de impago" |
| Regla | "Se aplica la regla [X]: si [condición], entonces [consecuencia]" | "Se aplica la regla: si intentos > 3, entonces bloquear cuenta 15 min" |

### Capacidades del LLM con este vocabulario

Con la clasificación por naturaleza, el LLM puede:

1. **Detectar huecos**: "El módulo Checkout tiene 12 acciones pero ningún flujo. ¿Quieres que organice esas acciones en un flujo de compra?"

2. **Sugerir naturalezas**: Al crear un nodo llamado "Cancelar suscripción", el LLM puede inferir que es una **Acción** (verbo infinitivo + contexto).

3. **Validar consistencia**: "La pantalla Login tiene una acción 'Registrarse' que probablemente debería ser un enlace al flujo de Registro, no una acción dentro de Login."

4. **Generar estructura**: "Para un módulo de E-commerce, típicamente necesitas: Pantallas (Catálogo, Detalle, Carrito, Checkout), Flujos (Compra, Devolución), Acciones (Agregar al carrito, Aplicar cupón), Estados (Pedido: Pendiente, Pagado, Enviado, Entregado), Reglas (Monto mínimo, Stock disponible)."

5. **Clasificar masivamente**: Dado un listado plano de 270 "bloques", el LLM puede proponer la naturaleza de cada uno basándose en el nombre y el contexto.

---

## Extensibilidad

El sistema de naturalezas está diseñado para ser **ampliable**. Si en el futuro se necesitan nuevas naturalezas (ej: `Evento`, `Integración`, `Dato/Entidad`), se pueden agregar siguiendo el mismo patrón:

1. Definir: icono, qué modela, qué puede contener, propiedades únicas.
2. Establecer: convención de nombre, ejemplos.
3. Definir: cómo se visualiza en la lupa.
4. Agregar: frases de referencia para el LLM.

Las naturalezas actuales (Pantalla, Componente, Acción, Flujo, Estado, Regla) cubren el **modelado conceptual de soluciones de software** de forma amplia sin ser excesivamente granular.

---

## Migración de mapas existentes

Los mapas existentes no tienen naturaleza asignada. La estrategia de migración:

1. **Naturaleza por defecto**: Nodos sin naturaleza se tratan como `Componente` (comportamiento actual implícito).
2. **Inferencia por nombre**: El LLM puede proponer naturalezas basándose en patrones de nombre:
   - Empieza con "Accion" → **Acción**
   - Empieza con "Flujo" / "Proceso" → **Flujo**
   - Empieza con "Estado" / es un adjetivo → **Estado**
   - Patrón `[Tipo] de [Contexto]` → **Componente**
   - Contiene "debe", "máximo", "solo", "si...entonces" → **Regla**
3. **Clasificación asistida**: El LLM puede procesar lotes de nodos y proponer naturalezas para aprobación del usuario.
4. **Gradual**: No es necesario clasificar todo de golpe. El sistema funciona con nodos sin naturaleza.

---

## Resumen

| Dimensión | Qué define | Cómo se asigna | Dónde se ve |
|-----------|-----------|----------------|-------------|
| **Jerarquía** | Dónde está el nodo (profundidad) | Automático (por posición en el árbol) | Árbol izquierdo, breadcrumbs, badge de nivel |
| **Naturaleza** | Qué es el nodo (rol semántico) | Explícito (usuario o LLM) | Icono en árbol, agrupación en lupa, comportamiento del panel |

Juntas, estas dos dimensiones dan al LLM un vocabulario completo para:
- **Entender** la estructura de cualquier proyecto.
- **Crear** nodos con el tipo correcto desde el inicio.
- **Editar** con contexto (sabe qué propiedades son relevantes para cada naturaleza).
- **Sugerir** mejoras estructurales basadas en patrones de la industria.
