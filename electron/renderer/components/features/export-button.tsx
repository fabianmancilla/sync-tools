import { useState } from 'react'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { Download, FileSpreadsheet, FileJson2, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '../ui'
import { IPC_CHANNELS } from '../../../../shared/constants/ipc-channels'
import type { ExportFormat, ExportProjectResult } from '../../../../shared/types/export.types'

interface ExportButtonProps {
  projectId: string
  projectName: string
  disabled?: boolean
}

export function ExportButton({ projectId, projectName, disabled }: ExportButtonProps) {
  const [isExporting, setIsExporting] = useState(false)

  const handleExport = async (format: ExportFormat) => {
    if (isExporting) return
    setIsExporting(true)
    try {
      const result: ExportProjectResult = await window.api.invoke(
        IPC_CHANNELS.EXPORT_PROJECT,
        projectId,
        format,
        projectName
      )
      if (result.success) {
        toast.success(`Exportado: ${result.featureCount} elementos`)
      } else if (result.error !== 'cancelled') {
        toast.error(result.error || 'Error al exportar')
      }
    } catch (_err) {
      toast.error('Error inesperado al exportar')
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button variant="outline" size="sm" disabled={disabled || isExporting}>
          {isExporting ? (
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
          ) : (
            <Download className="h-4 w-4 mr-2" />
          )}
          Exportar
        </Button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          className="z-50 min-w-[200px] rounded-lg border border-border bg-popover p-1 shadow-lg animate-scale-in"
          sideOffset={4}
          align="end"
        >
          <DropdownMenu.Item
            className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm cursor-pointer outline-none hover:bg-accent focus:bg-accent transition-colors"
            onSelect={() => handleExport('csv')}
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-500" />
            <div>
              <div className="font-medium">Exportar CSV</div>
              <div className="text-xs text-muted-foreground">Re-importable, formato plano</div>
            </div>
          </DropdownMenu.Item>

          <DropdownMenu.Item
            className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm cursor-pointer outline-none hover:bg-accent focus:bg-accent transition-colors"
            onSelect={() => handleExport('json')}
          >
            <FileJson2 className="h-4 w-4 text-blue-500" />
            <div>
              <div className="font-medium">Exportar JSON</div>
              <div className="text-xs text-muted-foreground">Árbol completo, sin pérdida</div>
            </div>
          </DropdownMenu.Item>

          <DropdownMenu.Arrow className="fill-border" />
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
