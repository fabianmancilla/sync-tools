# Framework de Referencia Jerárquica — 4 Niveles

## Propósito

Estandarizar la forma en que se referencian las partes de un proyecto de software, permitiendo que personas técnicas y no técnicas compartan un vocabulario común sin ambigüedad.

## Niveles

| Nivel | Nombre       | Descripción                                      |
|-------|-------------|--------------------------------------------------|
| 1     | **Proyecto** | Producto o sistema completo                      |
| 2     | **Módulo**   | Área funcional del proyecto                      |
| 3     | **Vista**    | Pantalla o contexto visual de interacción        |
| 4     | **Bloque**   | Unidad funcional dentro de una vista             |

### Notación

```
[Proyecto] > [Módulo] > [Vista] > [Bloque]
```

### Ejemplos

```
[SaaS] > [Facturación] > [Historial] > [Tabla de Descargas PDF]
[E-commerce] > [Catálogo] > [Detalle de Producto] > [Galería de Imágenes]
[Banking App] > [Transferencias] > [Confirmación] > [Resumen de Operación]
```

## Palabras reservadas

Las siguientes palabras tienen un **nivel fijo** en la jerarquía. No pueden usarse en otro nivel.

| Palabra      | Nivel fijo       | Significado                                              |
|-------------|-----------------|----------------------------------------------------------|
| **Global**  | 2 (Módulo)      | Elementos transversales a todos los módulos del proyecto |
| **Shared**  | 3 (Vista)       | Elementos transversales a todas las vistas de un módulo  |

### Ejemplos con palabras reservadas

```
[SaaS] > [Global] > [Layout] > [Sidebar de Navegación]
           ↑ nivel 2             ↑ nivel 3
           cruza módulos          agrupa bloques de layout

[SaaS] > [Global] > [Feedback] > [Toast de Notificaciones]
           ↑ nivel 2              ↑ nivel 3
           cruza módulos           agrupa toasts, alerts, loaders

[SaaS] > [Features] > [Shared] > [Barra de Búsqueda]
           ↑ nivel 2               ↑ nivel 3
           módulo normal            cruza vistas del módulo
```

## Reglas

### Regla de Modales

- **Modal no-bloqueante** (sidepanel, drawer, card flotante): es un **Bloque** dentro de la Vista que lo invoca.
- **Modal bloqueante** (overlay completo, requiere acción para continuar): es una **Vista** en sí misma.

### Convención de nombres para Bloques

Patrón: `[TipoComponente] + de + [Contexto]`

Ejemplos:
- Tabla de Historial
- Formulario de Pago
- Card de Cuenta
- Selector de Proveedor
- Lista de Transacciones
- Gráfico de Tendencias

### Debajo del Bloque

Los Bloques pueden contener componentes, elementos y otras piezas de implementación, pero estos ya no forman parte del sistema de referencia jerárquica. El Bloque es la unidad mínima de referencia en este framework.
