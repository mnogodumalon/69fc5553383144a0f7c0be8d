import type { Verbindungen, Geraete, Netzwerke } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  Dialog, DialogContent, DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { IconPencil } from '@tabler/icons-react';

interface VerbindungenViewDialogProps {
  open: boolean;
  onClose: () => void;
  record: Verbindungen | null;
  onEdit: (record: Verbindungen) => void;
  geraeteList: Geraete[];
  netzwerkeList: Netzwerke[];
}

export function VerbindungenViewDialog({ open, onClose, record, onEdit, geraeteList, netzwerkeList }: VerbindungenViewDialogProps) {
  function getGeraeteDisplayName(url?: unknown) {
    if (!url) return '—';
    const id = extractRecordId(url);
    return geraeteList.find(r => r.record_id === id)?.fields.geraet_name ?? '—';
  }

  function getNetzwerkeDisplayName(url?: unknown) {
    if (!url) return '—';
    const id = extractRecordId(url);
    return netzwerkeList.find(r => r.record_id === id)?.fields.netzwerk_name ?? '—';
  }

  if (!record) return null;

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Verbindungen anzeigen</DialogTitle>
        </DialogHeader>
        <div className="flex justify-end">
          <Button size="sm" onClick={() => { onClose(); onEdit(record); }}>
            <IconPencil className="h-3.5 w-3.5 mr-1.5" />
            Bearbeiten
          </Button>
        </div>

        <div className="space-y-4">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Verbindungsname</Label>
            <p className="text-sm">{record.fields.verbindung_name ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Verbindungstyp</Label>
            <Badge variant="secondary">{record.fields.verbindung_typ?.label ?? '—'}</Badge>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Bandbreite</Label>
            <p className="text-sm">{record.fields.bandbreite ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Protokoll</Label>
            <p className="text-sm">{record.fields.protokoll ?? '—'}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Status</Label>
            <Badge variant="secondary">{record.fields.verbindung_status?.label ?? '—'}</Badge>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Quellgerät</Label>
            <p className="text-sm">{getGeraeteDisplayName(record.fields.quellgeraet)}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Zielgerät</Label>
            <p className="text-sm">{getGeraeteDisplayName(record.fields.zielgeraet)}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Netzwerk</Label>
            <p className="text-sm">{getNetzwerkeDisplayName(record.fields.netzwerk_verbindung_ref)}</p>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Beschreibung</Label>
            <p className="text-sm whitespace-pre-wrap">{record.fields.verbindung_beschreibung ?? '—'}</p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}