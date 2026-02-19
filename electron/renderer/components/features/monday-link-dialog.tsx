import { useState, useEffect } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '../ui/dialog'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Search, Link2 } from 'lucide-react'
import { IPC_CHANNELS } from '../../../../shared/constants/ipc-channels'

interface MondayItem {
  id: string
  name: string
  group?: { title: string }
}

interface MondayLinkDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  featureName: string
  boardId: string | null
  mondayToken?: string | null
  onLink: (itemId: string, itemName: string) => Promise<void>
  loading?: boolean
}

export function MondayLinkDialog({
  open,
  onOpenChange,
  featureName,
  boardId,
  mondayToken,
  onLink,
  loading,
}: MondayLinkDialogProps) {
  const [items, setItems] = useState<MondayItem[]>([])
  const [filteredItems, setFilteredItems] = useState<MondayItem[]>([])
  const [search, setSearch] = useState('')
  const [loadingItems, setLoadingItems] = useState(false)
  const [selectedItem, setSelectedItem] = useState<MondayItem | null>(null)

  useEffect(() => {
    if (open && boardId) {
      loadItems()
    }
  }, [open, boardId])

  useEffect(() => {
    if (search) {
      const lower = search.toLowerCase()
      setFilteredItems(items.filter((i) => i.name.toLowerCase().includes(lower)))
    } else {
      setFilteredItems(items)
    }
  }, [search, items])

  const loadItems = async () => {
    if (!boardId) return

    setLoadingItems(true)
    try {
      const result = await window.api.invoke<MondayItem[]>(
        IPC_CHANNELS.MONDAY_ITEMS,
        mondayToken || undefined,
        boardId
      )
      setItems(result ?? [])
      setFilteredItems(result ?? [])
    } catch (err) {
      console.error('Error loading Monday items:', err)
      setItems([])
      setFilteredItems([])
    } finally {
      setLoadingItems(false)
    }
  }

  const handleLink = async () => {
    if (!selectedItem) return
    await onLink(selectedItem.id, selectedItem.name)
    setSelectedItem(null)
    setSearch('')
    onOpenChange(false)
  }

  const handleClose = () => {
    setSelectedItem(null)
    setSearch('')
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Vincular a Monday</DialogTitle>
          <DialogDescription>
            Selecciona un item de Monday para vincular con "{featureName}"
          </DialogDescription>
        </DialogHeader>

        {!boardId ? (
          <div className="text-center py-8 text-muted-foreground">
            <p>No hay un board de Monday configurado para este proyecto.</p>
            <p className="text-sm mt-2">Configura el board en la pagina de repositorios.</p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar items..."
                className="pl-9"
              />
            </div>

            <div className="max-h-[300px] overflow-y-auto border rounded-lg">
              {loadingItems ? (
                <div className="p-4 text-center text-muted-foreground">Cargando items...</div>
              ) : filteredItems.length === 0 ? (
                <div className="p-4 text-center text-muted-foreground">No se encontraron items</div>
              ) : (
                <div className="divide-y">
                  {filteredItems.map((item) => (
                    <div
                      key={item.id}
                      className={`p-3 cursor-pointer hover:bg-accent transition-colors ${
                        selectedItem?.id === item.id ? 'bg-primary/10' : ''
                      }`}
                      onClick={() => setSelectedItem(item)}
                    >
                      <div className="font-medium text-sm">{item.name}</div>
                      {item.group && (
                        <div className="text-xs text-muted-foreground">{item.group.title}</div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={handleClose}>
            Cancelar
          </Button>
          <Button onClick={handleLink} disabled={!selectedItem || loading}>
            <Link2 className="h-4 w-4 mr-2" />
            {loading ? 'Vinculando...' : 'Vincular'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
