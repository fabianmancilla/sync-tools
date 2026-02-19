/**
 * Plantilla CSV descargable para importación de features.
 * Las columnas coinciden con los patrones reconocidos en import-patterns.ts.
 */

export const CSV_TEMPLATE_CONTENT = `# GUÍA DE IMPORTACIÓN — Sync Tools
# Las líneas que empiezan con # son comentarios y se ignoran al importar.
#
# COLUMNAS:
#   nombre      (REQUERIDO) Nombre del elemento. Sin módulo se crea como módulo raíz.
#   descripcion (opcional)  Descripción breve del elemento.
#   modulo      (opcional)  Nombre del módulo padre. Crea jerarquía automáticamente.
#   naturaleza  (opcional)  Tipo: pantalla, componente, accion, flujo, estado, regla.
#   estado      (opcional)  Estado: active, completed, paused. Default: active.
#   prioridad   (opcional)  Prioridad: alta, media, baja (se guarda en metadata).
#   keywords    (opcional)  Palabras clave separadas por coma.
#
nombre,descripcion,modulo,naturaleza,estado,prioridad,keywords
"Autenticación","Módulo de autenticación y autorización","","","active","alta",""
"Login","Pantalla de inicio de sesión con email y contraseña","Autenticación","pantalla","active","alta","login,auth,sesion"
"Registro","Flujo de registro de nuevos usuarios con verificación","Autenticación","flujo","active","alta","registro,signup,onboarding"
"Validar credenciales","Verifica email y contraseña contra la base de datos","Login","accion","active","media","validacion,credenciales"
"Recuperar contraseña","Flujo para restablecer contraseña vía email","Autenticación","flujo","paused","baja","password,reset,recuperacion"
"Dashboard","Módulo del panel principal con métricas","","","active","alta",""
"Resumen del proyecto","Vista general con métricas de progreso y actividad","Dashboard","pantalla","active","media","resumen,metricas,kpi"
"Filtrar por estado","Permite filtrar elementos según su estado actual","Resumen del proyecto","accion","active","baja","filtro,estado,busqueda"
`

export const CSV_TEMPLATE_FILENAME = 'plantilla-sync-tools.csv'
