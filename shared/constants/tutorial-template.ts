import type { NodeNature } from './nature.constants'
import type { FeatureStatus } from '../types/feature.types'

export const TUTORIAL_PROJECT_NAME = 'Tutorial: Sistema de Autenticación'
export const TUTORIAL_PROJECT_DESCRIPTION =
  'Proyecto de ejemplo que muestra la jerarquía y naturalezas de sync-tools. Puedes eliminarlo cuando quieras.'

export interface TutorialFeatureTemplate {
  name: string
  description: string
  keywords: string[]
  status: FeatureStatus
  nature?: NodeNature
  children?: TutorialFeatureTemplate[]
}

export const TUTORIAL_FEATURES: TutorialFeatureTemplate[] = [
  {
    name: 'Auth',
    description: 'Módulo de autenticación y autorización de usuarios',
    keywords: ['auth', 'autenticación', 'login', 'seguridad'],
    status: 'active',
    children: [
      {
        name: 'Login',
        description: 'Vista de inicio de sesión con email y contraseña',
        keywords: ['login', 'sesión', 'acceso'],
        status: 'active',
        children: [
          {
            name: 'Formulario de Login',
            description: 'Pantalla principal con campos de email, contraseña y botón de acceso',
            keywords: ['formulario', 'email', 'password', 'campos'],
            status: 'active',
            nature: 'pantalla',
          },
          {
            name: 'Validar Credenciales',
            description: 'Verifica email y contraseña contra la base de datos con hash bcrypt',
            keywords: ['validación', 'credenciales', 'bcrypt', 'verificar'],
            status: 'active',
            nature: 'accion',
          },
          {
            name: 'Intentos Máximos',
            description: 'Limita a 5 intentos fallidos antes de bloquear la cuenta 30 minutos',
            keywords: ['intentos', 'bloqueo', 'límite', 'seguridad'],
            status: 'completed',
            nature: 'regla',
          },
        ],
      },
      {
        name: 'Registro',
        description: 'Vista de registro de nuevos usuarios con verificación de email',
        keywords: ['registro', 'signup', 'nuevo usuario'],
        status: 'active',
        children: [
          {
            name: 'Formulario de Registro',
            description: 'Pantalla con campos de nombre, email, contraseña y confirmación',
            keywords: ['formulario', 'registro', 'campos', 'signup'],
            status: 'active',
            nature: 'pantalla',
          },
          {
            name: 'Verificación de Email',
            description: 'Flujo de envío de email de verificación y confirmación con token único',
            keywords: ['verificación', 'email', 'token', 'confirmar'],
            status: 'pending',
            nature: 'flujo',
          },
          {
            name: 'Selector de Avatar',
            description: 'Componente para elegir o subir imagen de perfil con recorte',
            keywords: ['avatar', 'imagen', 'perfil', 'upload'],
            status: 'pending',
            nature: 'componente',
          },
        ],
      },
      {
        name: 'Recuperar Contraseña',
        description: 'Vista para restablecer contraseña olvidada vía email',
        keywords: ['recuperar', 'contraseña', 'reset', 'password'],
        status: 'active',
        children: [
          {
            name: 'Reset por Email',
            description: 'Flujo de envío de enlace de reseteo y formulario de nueva contraseña',
            keywords: ['reset', 'email', 'enlace', 'restablecer'],
            status: 'active',
            nature: 'flujo',
          },
          {
            name: 'Estados de Recuperación',
            description:
              'Máquina de estados: pendiente, enlace enviado, enlace expirado, completado',
            keywords: ['estados', 'pendiente', 'expirado', 'completado'],
            status: 'pending',
            nature: 'estado',
          },
        ],
      },
    ],
  },
  {
    name: 'Dashboard',
    description: 'Módulo del panel principal con métricas y resumen del proyecto',
    keywords: ['dashboard', 'panel', 'métricas', 'resumen'],
    status: 'active',
    children: [
      {
        name: 'Home',
        description: 'Vista principal del dashboard con widgets de estadísticas',
        keywords: ['home', 'inicio', 'principal'],
        status: 'active',
        children: [
          {
            name: 'Widget de Estadísticas',
            description: 'Componente reutilizable que muestra KPIs con gráficos sparkline',
            keywords: ['widget', 'estadísticas', 'kpi', 'gráfico'],
            status: 'active',
            nature: 'componente',
          },
          {
            name: 'Vista Principal',
            description: 'Pantalla de aterrizaje con resumen de actividad y accesos directos',
            keywords: ['vista', 'principal', 'landing', 'resumen'],
            status: 'active',
            nature: 'pantalla',
          },
        ],
      },
    ],
  },
]
