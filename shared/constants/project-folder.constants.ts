// Project Folder Constants

export const FOLDER_STRUCTURE = {
  DOCS_DIR: 'docs',
  MOCKUPS_DIR: 'mockups',
  CONFIG_DIR: '.sync-tools',
  MANIFEST_FILE: '.sync-tools/manifest.json',
} as const

export const DOC_TYPES = ['prd', 'tech-spec', 'user-stories', 'api-spec', 'module-brief'] as const
export type DocType = (typeof DOC_TYPES)[number]

export const DOC_TYPE_CONFIG: Record<
  DocType,
  { name: string; filename: string; description: string }
> = {
  prd: {
    name: 'PRD (Product Requirements)',
    filename: 'prd.md',
    description: 'Documento de requerimientos del producto completo',
  },
  'tech-spec': {
    name: 'Especificacion Tecnica',
    filename: 'tech-spec.md',
    description: 'Arquitectura, decisiones tecnicas y patrones del proyecto',
  },
  'user-stories': {
    name: 'Historias de Usuario',
    filename: 'user-stories.md',
    description: 'User stories agrupadas por modulo y naturaleza',
  },
  'api-spec': {
    name: 'Especificacion de API',
    filename: 'api-spec.md',
    description: 'Endpoints y contratos inferidos desde acciones del proyecto',
  },
  'module-brief': {
    name: 'Brief de Modulo',
    filename: 'module-{name}.md',
    description: 'Documentacion detallada de un modulo especifico',
  },
}

export const IMAGE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'])
export const DOC_EXTENSIONS = new Set(['md', 'txt', 'pdf', 'docx'])
