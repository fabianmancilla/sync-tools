# Fase 3: Onboarding & Import

> Primera experiencia guiada + Divulgaci贸n progresiva + Import robusto
> Puede ejecutarse en paralelo con Fase 2 tras completar Fase 1.

---

## 3.1 Onboarding y Primera Experiencia

### 3.1.1 Proyecto de Ejemplo Pre-cargado
**Objetivo**: Que el usuario entienda la jerarqu铆a y naturalezas viendo un ejemplo real.

**Tareas**:
- [x] Crear template de proyecto "Tutorial: Sistema de Autenticaci贸n" con estructura:
  ```
  M贸dulo: Auth
    鈹溾攢 Vista: Login
    鈹?    鈹溾攢 Pantalla: Formulario de Login
    鈹?    鈹溾攢 Acci贸n: Validar Credenciales
    鈹?    鈹斺攢 Regla: Intentos M谩ximos
    鈹溾攢 Vista: Registro
    鈹?    鈹溾攢 Pantalla: Formulario de Registro
    鈹?    鈹溾攢 Flujo: Verificaci贸n de Email
    鈹?    鈹斺攢 Componente: Selector de Avatar
    鈹斺攢 Vista: Recuperar Contrase帽a
         鈹溾攢 Flujo: Reset por Email
         鈹斺攢 Estado: Estados de Recuperaci贸n
  M贸dulo: Dashboard
    鈹溾攢 Vista: Home
         鈹溾攢 Componente: Widget de Estad铆sticas
         鈹斺攢 Pantalla: Vista Principal
  ```
- [x] Incluir descripciones, keywords y estados variados en las features de ejemplo
- [x] Detectar si es la primera vez que se abre la app (flag en electron-store)
- [x] Ofrecer opci贸n: "Crear proyecto de ejemplo" / "Empezar en blanco" / "Importar CSV"
- [x] El proyecto de ejemplo se marca visualmente como tutorial (badge o icono especial)
- [x] Bot贸n "Eliminar proyecto de ejemplo" visible y f谩cil de encontrar

**Criterios de aceptaci贸n**:
- Al primera apertura, el usuario ve una elecci贸n clara
- El proyecto de ejemplo muestra todos los niveles y naturalezas
- Las features tienen datos realistas (no "Test 1", "Test 2")

**Archivos afectados**: `projects/index.tsx`, nuevo servicio de templates, electron-store

---

### 3.1.2 Tooltips Contextuales de Primera Vez
**Objetivo**: Explicar conceptos clave en el momento en que el usuario los encuentra.

**Tareas**:
- [x] Crear sistema de tooltips de onboarding:
  - Tracking de tooltips ya vistos (electron-store por usuario)
  - Cada tooltip se muestra m谩ximo 1 vez
  - Bot贸n "No mostrar m谩s" en cada tooltip
  - Reset en Settings: "Reiniciar gu铆as interactivas"
- [x] Tooltips prioritarios:
  1. Al abrir 谩rbol por primera vez: "Este es tu mapa jer谩rquico. Los M贸dulos contienen Vistas, que contienen Bloques y Elementos."
  2. Al seleccionar primer nodo con hijos: "La Lupa agrupa los hijos por naturaleza. Haz click en una secci贸n para expandirla."
  3. Al ver primer NatureBadge: "La naturaleza describe QU脡 es este nodo: Pantalla, Componente, Acci贸n, Flujo, Estado o Regla."
  4. Al abrir copilot por primera vez: "El copilot puede crear, buscar y organizar features por ti. Prueba: 'Crea un m贸dulo de Pagos'"
- [x] Posicionamiento inteligente (no cubrir el elemento que explican)
- [x] Flecha apuntando al elemento relevante

**Criterios de aceptaci贸n**:
- Tooltips aparecen en el momento correcto (no todos de golpe)
- Se pueden descartar individualmente o todos a la vez
- No interfieren con la interacci贸n (clic fuera los cierra)

**Archivos afectados**: nuevo componente `OnboardingTooltip`, electron-store, m煤ltiples p谩ginas

---

### 3.1.3 Checklist de Primeros Pasos
**Objetivo**: Dar sensaci贸n de progreso y guiar las primeras acciones.

**Tareas**:
- [ ] Crear componente `OnboardingChecklist` colapsable (fijo en esquina inferior o en sidebar)
- [ ] 5 pasos progresivos:
  1. "Crea tu primer proyecto" (se completa al crear o usar template)
  2. "A帽ade un m贸dulo al mapa" (se completa al crear feature de profundidad 0)
  3. "Explora la lupa de naturalezas" (se completa al hacer click en nodo con hijos)
  4. "Prueba el copilot" (se completa al enviar primer mensaje)
  5. "Importa estructura desde archivo" (se completa al importar CSV/JSON)
- [ ] Barra de progreso visual: "3/5 completados"
- [ ] Al completar los 5: confetti sutil + mensaje de felicitaci贸n + bot贸n "Cerrar gu铆a"
- [ ] Persistir estado en electron-store
- [ ] Bot贸n "Saltar gu铆a" siempre visible

**Criterios de aceptaci贸n**:
- Pasos se completan autom谩ticamente al realizar la acci贸n (no requieren click manual)
- La gu铆a no es invasiva (ocupa poco espacio, es colapsable)
- Se puede saltar en cualquier momento

**Archivos afectados**: nuevo componente, electron-store, hooks de tracking

---

### 3.1.4 Divulgaci贸n Progresiva de Naturalezas
**Objetivo**: No abrumar con 6 tipos de naturaleza desde el inicio.

**Tareas**:
- [x] Definir niveles de descubrimiento:
  - **Nivel 0** (inicio): Solo "Componente" visible como default (sin selecci贸n activa)
  - **Nivel 1** (5+ features): Desbloquear "Pantalla" y "Acci贸n" + tooltip explicativo
  - **Nivel 2** (import o 15+ features): Desbloquear "Flujo", "Estado", "Regla"
  - **Override**: Bot贸n "Mostrar todas las naturalezas" siempre disponible en Settings
- [x] Al desbloquear nuevas naturalezas, mostrar notificaci贸n sutil:
  "Nueva naturaleza disponible: Flujo 鈥? Define secuencias de pasos conectados"
- [x] Persistir nivel de descubrimiento en electron-store por proyecto
- [x] `NatureSelect` solo muestra naturalezas desbloqueadas + "Ver todas..."

**Criterios de aceptaci贸n**:
- Usuarios nuevos no ven 6 opciones que no entienden
- Usuarios avanzados pueden desbloquear todo manualmente
- La transici贸n entre niveles es suave (no reorganiza la UI abruptamente)

**Archivos afectados**: `nature-select.tsx`, Settings, electron-store, nuevo servicio de feature discovery

---

### 3.1.5 Iconos de Ayuda Contextual
**Objetivo**: Explicar conceptos complejos sin salir de la app.

**Tareas**:
- [x] Crear componente `HelpIcon` (icono `?` peque帽o con tooltip rico al hover/click)
- [x] Ubicaciones prioritarias:
  - Junto a "Nivel" en breadcrumb: explica M贸dulo/Vista/Bloque/Elemento
  - Junto a "Naturaleza" en NatureSelect: explica cada tipo
  - Junto a "Mapa del Proyecto" en sidebar: explica el concepto de mapeo jer谩rquico
  - En header de import: explica formatos soportados y estructura esperada
- [x] Tooltip rico: t铆tulo + 1-2 l铆neas de descripci贸n + link opcional a docs
- [x] No mostrar si el usuario ya complet贸 el onboarding checklist

**Criterios de aceptaci贸n**:
- Iconos son sutiles (no distraen) pero descubribles
- Informaci贸n es concisa (m谩ximo 3 l铆neas)
- Desaparecen para usuarios experimentados

**Archivos afectados**: nuevo componente `HelpIcon`, m煤ltiples ubicaciones

---

## 3.2 What's New In-App

### 3.2.1 Sistema de Anuncios
**Objetivo**: Notificar a usuarios existentes sobre nuevas funcionalidades.

**Tareas**:
- [x] Crear componente `WhatsNew` (modal ligero activado manualmente)
- [x] Badge numérico en header: indicador de novedades sin leer
- [x] Cada anuncio tiene: título, descripción corta, botón "Probar"
- [x] Tracking de anuncios leídos (electron-store via lastSeenWhatsNewVersion)
- [x] Máximo 1 modal automático por semana (para features mayores, cooldown 7 días)
- [x] Changelog completo accesible desde Settings > "Novedades"

**Criterios de aceptaci贸n**:
- Anuncios no interrumpen el flujo de trabajo
- "Probar" navega directamente a la funcionalidad nueva
- Usuario puede ignorar anuncios sin penalizaci贸n

**Archivos afectados**: nuevo componente, Settings, sidebar badge

---

## 3.3 Import Mejorado

### 3.3.1 Import con Tolerancia Parcial
**Objetivo**: No descartar todo el import si algunos registros fallan.

**Tareas**:
- [x] Modificar `ImportService` para continuar procesando tras errores individuales
- [x] Categorizar errores: duplicado, campo requerido faltante, valor inv谩lido, padre no encontrado
- [x] Al finalizar, mostrar reporte:
  - "380/450 importados correctamente"
  - "70 errores: 45 duplicados, 20 campos faltantes, 5 valores inv谩lidos"
- [x] Opci贸n "Descargar errores como CSV" con columna explicativa
- [x] Opci贸n "Reintentar solo los fallidos" (tras corregir el archivo)

**Criterios de aceptaci贸n**:
- Un error en fila 50 no detiene el import de las filas 51-450
- El CSV de errores incluye todos los datos originales + columna "Motivo del error"
- "Reintentar" no duplica los registros ya importados

**Archivos afectados**: `import.service.ts`, import dialog UI

---

### 3.3.2 Plantilla CSV Descargable
**Objetivo**: Eliminar fricci贸n de "no s茅 qu茅 formato usar".

**Tareas**:
- [x] Bot贸n "Descargar plantilla" en el primer paso del import dialog
- [x] Generar CSV con:
  - Headers correctos: nombre, descripci贸n, estado, padre, naturaleza, keywords, prioridad
  - 5 filas de ejemplo con datos realistas del dominio
  - Comentario en primera fila (o fila separada) explicando cada columna
- [x] Si el proyecto ya tiene datos, ofrecer "Exportar muestra" (primeros 10 registros como template)
- [x] Indicador visual de columnas requeridas vs opcionales

**Criterios de aceptaci贸n**:
- Plantilla se descarga como archivo `.csv` v谩lido
- Las filas de ejemplo cubren todos los casos (con/sin padre, distintas naturalezas, distintos estados)
- El import reconoce correctamente una plantilla rellenada

**Archivos afectados**: import dialog, nuevo servicio de generaci贸n de plantilla

---

### 3.3.3 Progreso con Cancelaci贸n
**Objetivo**: Transparencia total en imports largos.

**Tareas**:
- [x] Streaming de progreso: "Importando elemento 120 de 450" con barra porcentual
- [x] Fase actual visible: stepper "Estructura → Elementos → Commits"
- [x] Botón "Cancelar" con resultado: mantener o descartar importados (AbortController + IPC)
- [x] Estimación de tiempo restante basada en velocidad actual (ETA local en renderer)
- [x] No se implementan chunks de 50: setImmediate() por item + throttle 50ms es más granular y responsivo

**Criterios de aceptaci贸n**:
- Progress bar avanza en tiempo real (no se congela)
- Cancelar a mitad permite conservar lo procesado
- Import de 1000+ registros no bloquea la UI

**Archivos afectados**: import dialog, `import.service.ts`, IPC streaming

---

### 3.3.4 Modo Sin IA
**Objetivo**: Funcionalidad completa sin dependencia de IA.

**Tareas**:
- [x] Toggle "Usar IA para inferencia" en configuraci贸n de import (default: activado si IA est谩 configurada)
- [x] Si IA no est谩 configurada, desactivar autom谩ticamente sin mostrar error
- [x] Sin IA: mapeo de columnas solo por heur铆sticas locales (patrones de nombre)
- [x] Sin IA: inferencia de naturaleza solo por keywords/verbos (sin batch de IA)
- [x] Mensaje informativo: "La IA puede mejorar la precisi贸n del import. Config煤rala en Settings."

**Criterios de aceptaci贸n**:
- Import funciona 100% sin IA configurada
- No hay errores ni warnings molestos cuando la IA no est谩 disponible
- Resultados de heur铆sticas locales son razonables para el 80% de los casos

**Archivos afectados**: import dialog, `csv-analyzer.service.ts`, `nature-inference.service.ts`

---

## Orden de Implementaci贸n Sugerido

```
3.3.4 Modo Sin IA              鈹? Quick win, mejora robustez
3.3.2 Plantilla CSV             鈹? Quick win, reduce fricci贸n
3.1.5 Iconos de Ayuda           鈹? Quick win, componente reutilizable
3.1.4 Divulgaci贸n Progresiva    鈹? Bajo esfuerzo, alto impacto en UX
3.1.1 Proyecto de Ejemplo       鈹? Fundamento del onboarding
3.1.2 Tooltips Contextuales     鈹? Requiere proyecto de ejemplo para contexto
3.1.3 Checklist                 鈹? Requiere tooltips y proyecto
3.3.1 Import Parcial            鈹? Cambio importante en ImportService
3.3.3 Progreso + Cancelaci贸n    鈹? Complementa import parcial
3.2.1 What's New                鈹? Independiente, para cuando haya features nuevas
```
