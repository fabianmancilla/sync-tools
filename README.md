# Sync Tools

Sistema modular de sincronización multi-fuente para mantener alineados repositorios de código con tableros de Monday.com.

## 🎯 Objetivo

Sincronizar automáticamente el avance técnico de repositorios con tableros de gestión en Monday, sin perder contexto y de forma incremental.

## 🏗️ Arquitectura

El sistema funciona como un **pipeline de 3 fases**:

```
┌─────────────────┐
│ 1. DETECTOR     │ → ¿Hay cambios significativos?
│                 │   Output: changeset.json
└────────┬────────┘
         ↓
┌─────────────────┐
│ 2. INTÉRPRETE   │ → Cambios → Features → Tareas
│                 │   Output: analysis.json
└────────┬────────┘
         ↓
┌─────────────────┐
│ 3. DECISOR      │ → ¿Vale la pena sincronizar?
│                 │   Output: sync-plan.json
└────────┬────────┘
         ↓
┌─────────────────┐
│ 4. SINCRONIZADOR│ → Aplica cambios a Monday
└─────────────────┘
```

## 📁 Estructura

```
sync-tools/
├── config/                    # Configuraciones editables
│   ├── repos.json            # Configuración de repositorios
│   ├── detector-config.json  # Reglas de detección
│   ├── sync-rules.json       # Reglas de decisión
│   └── feature-maps/         # Mapeo features por repo
│       ├── kartera-sistema.json
│       └── kartera-scraping.json
├── scripts/                   # Pipeline scripts
│   ├── 1-detector.ts         # ✅ Implementado
│   ├── 2-interpreter.ts      # 🚧 Por implementar
│   ├── 3-decider.ts          # 🚧 Por implementar
│   ├── 4-synchronizer.ts     # 🚧 Por implementar
│   └── pipeline.ts           # 🚧 Orquestador principal
├── schemas/                   # Validación de datos
│   ├── changeset.schema.json
│   ├── analysis.schema.json
│   └── sync-plan.schema.json
└── .sync-state/              # Estado y checkpoints
    └── <repo-name>/
        ├── checkpoint.json
        ├── changeset.json
        ├── analysis.json
        └── sync-plan.json
```

## 🚀 Instalación

```bash
cd /Users/fabian/Dev/sync-tools
npm install
```

## ⚙️ Configuración

### 1. Variables de entorno

```bash
cp .env.example .env
# Editar .env con tu Monday API token
```

### 2. Configurar repositorios

Editar `config/repos.json`:

```json
{
  "repos": {
    "kartera-sistema": {
      "path": "/Users/fabian/Dev/kartera-sistema",
      "monday_board_id": "TU_BOARD_ID",
      "feature_map": "config/feature-maps/kartera-sistema.json",
      "branches": ["main", "develop"],
      "enabled": true
    }
  }
}
```

### 3. Mapear features

Editar `config/feature-maps/<repo-name>.json`:

```json
{
  "features": {
    "auth": {
      "name": "Autenticación de Usuarios",
      "keywords": ["auth", "login", "session"],
      "paths": ["src/auth/", "api/auth/"],
      "tasks": ["T-101", "T-102"],
      "monday_item_id": null
    }
  }
}
```

## 📖 Uso

### Detector (Fase 1) - ✅ Disponible

Detectar cambios en un repositorio:

```bash
npm run detector -- /path/to/repo .sync-state/repo-name/checkpoint.json
```

Ejemplo:

```bash
npm run detector -- /Users/fabian/Dev/kartera-sistema .sync-state/kartera-sistema/checkpoint.json
```

**Output**: `.sync-state/kartera-sistema/changeset.json`

### Pipeline completo (Próximamente)

```bash
# Revisar cambios sin aplicar
npm run sync-check -- --repo=kartera-sistema

# Aplicar sincronización (dry-run)
npm run sync-apply -- --repo=kartera-sistema --dry-run

# Aplicar sincronización real
npm run sync-apply -- --repo=kartera-sistema
```

## 🔧 Configuración Avanzada

### Detector

**`config/detector-config.json`**

- `filters.include_paths`: Rutas a incluir en análisis
- `filters.exclude_patterns`: Patrones a ignorar
- `filters.min_impact_threshold`: Score mínimo para considerar cambio significativo
- `impact_scoring.critical_paths`: Rutas críticas con peso mayor

### Decisor

**`config/sync-rules.json`**

- `rules.min_impact_score`: Score mínimo para sincronizar
- `rules.min_features_affected`: Features mínimos afectados
- `rules.min_progress_delta`: Progreso mínimo (0-1)
- `auto_apply.enabled`: Aplicar cambios automáticamente

## 📊 Formato de Datos

### Changeset (Detector → Intérprete)

```json
{
  "repo_path": "/path/to/repo",
  "has_changes": true,
  "summary": {
    "commits_count": 15,
    "files_changed": 23,
    "additions": 500,
    "deletions": 120
  },
  "changesets": [
    {
      "commit": "abc123",
      "date": "2024-01-20T10:00:00Z",
      "message": "feat: add user authentication",
      "author": "Dev Name",
      "files": ["src/auth/login.ts"],
      "impact_score": 8
    }
  ]
}
```

### Analysis (Intérprete → Decisor)

```json
{
  "repo": "kartera-sistema",
  "features_affected": [
    {
      "feature_id": "auth",
      "feature_name": "Autenticación",
      "status": "in_progress",
      "progress_delta": 0.25,
      "evidence": {
        "commits": 5,
        "files_changed": 8,
        "key_commits": ["abc123"]
      },
      "tasks": [
        {
          "task_id": "T-101",
          "estimated_completion": 0.75
        }
      ]
    }
  ]
}
```

### Sync Plan (Decisor → Sincronizador)

```json
{
  "should_sync": true,
  "reason": "2 features con progreso >10%",
  "actions": [
    {
      "type": "update_task",
      "target": "monday:T-101",
      "field": "status",
      "value": "In Progress",
      "confidence": 0.85
    }
  ]
}
```

## 🎯 Roadmap

- [x] **Fase 1**: Detector MVP
- [ ] **Fase 2**: Intérprete (mapeo manual)
- [ ] **Fase 3**: Decisor (reglas simples)
- [ ] **Fase 4**: Sincronizador Monday
- [ ] **Fase 5**: Pipeline orquestador
- [ ] **Fase 6**: Hooks y automatización
- [ ] **Fase 7**: ML para matching mejorado

## 🔍 Testing

```bash
# Probar detector con un repo
npm run detector -- /path/to/repo .sync-state/test/checkpoint.json

# Ver output generado
cat .sync-state/test/changeset.json | jq .
```

## 📝 Notas

- Los archivos en `.sync-state/` son generados automáticamente
- Los `feature-maps` son la única configuración que requiere edición manual
- El sistema es **incremental**: solo procesa cambios desde último checkpoint
- Todos los outputs son JSON válidos para facilitar debugging

## 🆘 Troubleshooting

**Error: "not a git repository"**
- Verificar que el path en `config/repos.json` sea correcto
- Asegurar que el directorio sea un repositorio git válido

**No detecta cambios**
- Revisar `filters` en `detector-config.json`
- Verificar que los archivos modificados no estén en `exclude_patterns`
- Bajar `min_impact_threshold` temporalmente para testing

**Impact score siempre bajo**
- Ajustar `impact_scoring.critical_paths` según tu estructura
- Revisar `weights` en configuración

## 📄 Licencia

ISC
