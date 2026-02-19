import { z } from 'zod'

// Feature schemas
export const featureCreateSchema = z.object({
  name: z.string().min(1, 'El nombre es requerido').max(500),
  description: z.string().max(5000).optional(),
  keywords: z.array(z.string()).default([]),
  patterns: z.array(z.string()).optional(),
  nature: z
    .enum(['pantalla', 'componente', 'accion', 'flujo', 'estado', 'regla'])
    .nullable()
    .optional(),
  parentFeatureId: z.string().optional(),
})

export const featureUpdateSchema = z.object({
  name: z.string().min(1, 'El nombre es requerido').max(500).optional(),
  description: z.string().max(5000).optional(),
  keywords: z.array(z.string()).optional(),
  patterns: z.array(z.string()).optional(),
  status: z.enum(['pending', 'active', 'completed', 'paused']).optional(),
  progress: z.number().min(0).max(100).optional(),
  nature: z
    .enum(['pantalla', 'componente', 'accion', 'flujo', 'estado', 'regla'])
    .nullable()
    .optional(),
})

// Project schemas
export const projectCreateSchema = z.object({
  name: z.string().min(1, 'El nombre es requerido').max(200),
  repoPath: z.string().optional(),
})

// Comment schemas
export const commentCreateSchema = z.object({
  featureId: z.string().min(1, 'featureId es requerido'),
  projectId: z.string().min(1, 'projectId es requerido'),
  text: z.string().min(1, 'El texto es requerido').max(10000),
  parentCommentId: z.string().nullable().optional(),
  source: z.enum(['user', 'copilot']).optional(),
})

export const commentUpdateSchema = z.object({
  text: z.string().min(1, 'El texto es requerido').max(10000),
})

// Common ID validation
export const projectIdSchema = z.string().min(1, 'projectId es requerido')
export const featureIdSchema = z.string().min(1, 'featureId es requerido')
