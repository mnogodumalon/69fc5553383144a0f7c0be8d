import { useDashboardData } from '@/hooks/useDashboardData';
import { enrichGeraete, enrichVerbindungen } from '@/lib/enrich';
import type { EnrichedGeraete, EnrichedVerbindungen } from '@/types/enriched';
import type { Netzwerke, Geraete } from '@/types/app';
import { APP_IDS, LOOKUP_OPTIONS } from '@/types/app';
import { LivingAppsService, extractRecordId, createRecordUrl } from '@/services/livingAppsService';
import { AI_PHOTO_SCAN } from '@/config/ai-features';
import { useState, useMemo, useCallback } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { StatCard } from '@/components/StatCard';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { GeraeteDialog } from '@/components/dialogs/GeraeteDialog';
import { NetzwerkeDialog } from '@/components/dialogs/NetzwerkeDialog';
import { VerbindungenDialog } from '@/components/dialogs/VerbindungenDialog';
import {
  IconAlertCircle, IconTool, IconRefresh, IconCheck,
  IconPlus, IconPencil, IconTrash, IconSearch,
  IconNetwork, IconDeviceDesktop, IconPlugConnected,
  IconMapPin, IconChevronDown, IconChevronRight,
  IconServer, IconRouter, IconShield, IconWifi,
  IconPrinter, IconBuildingBroadcastTower,
} from '@tabler/icons-react';

const APPGROUP_ID = '69fc5553383144a0f7c0be8d';
const REPAIR_ENDPOINT = '/claude/build/repair';

// ─── Status badge helpers ────────────────────────────────────────────────────

function statusColor(key: string | undefined) {
  if (key === 'aktiv') return 'bg-green-100 text-green-700 border-green-200';
  if (key === 'inaktiv') return 'bg-gray-100 text-gray-500 border-gray-200';
  if (key === 'wartung' || key === 'geplant') return 'bg-amber-100 text-amber-700 border-amber-200';
  if (key === 'gestoert') return 'bg-red-100 text-red-700 border-red-200';
  return 'bg-gray-100 text-gray-500 border-gray-200';
}

function DeviceIcon({ typ }: { typ: string | undefined }) {
  const cls = 'shrink-0';
  switch (typ) {
    case 'router': return <IconRouter size={16} className={cls} />;
    case 'switch': return <IconNetwork size={16} className={cls} />;
    case 'server': return <IconServer size={16} className={cls} />;
    case 'firewall': return <IconShield size={16} className={cls} />;
    case 'access_point': return <IconWifi size={16} className={cls} />;
    case 'load_balancer': return <IconBuildingBroadcastTower size={16} className={cls} />;
    case 'drucker': return <IconPrinter size={16} className={cls} />;
    default: return <IconDeviceDesktop size={16} className={cls} />;
  }
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function DashboardOverview() {
  const {
    standorte, netzwerke, geraete, verbindungen,
    standorteMap, netzwerkeMap, geraeteMap,
    loading, error, fetchAll,
  } = useDashboardData();

  const enrichedGeraete = enrichGeraete(geraete, { netzwerkeMap, standorteMap });
  const enrichedVerbindungen = enrichVerbindungen(verbindungen, { geraeteMap, netzwerkeMap });

  // ── State (all hooks BEFORE any early returns) ──
  const [search, setSearch] = useState('');
  const [expandedNetz, setExpandedNetz] = useState<Set<string>>(new Set());
  const [selectedNetzId, setSelectedNetzId] = useState<string | null>(null);

  // Geräte dialog
  const [geraetDialog, setGeraetDialog] = useState(false);
  const [editGeraet, setEditGeraet] = useState<EnrichedGeraete | null>(null);
  const [deleteGeraet, setDeleteGeraet] = useState<EnrichedGeraete | null>(null);

  // Netzwerk dialog
  const [netzDialog, setNetzDialog] = useState(false);
  const [editNetz, setEditNetz] = useState<Netzwerke | null>(null);
  const [deleteNetz, setDeleteNetz] = useState<Netzwerke | null>(null);

  // Verbindungen dialog
  const [verbDialog, setVerbDialog] = useState(false);
  const [editVerb, setEditVerb] = useState<EnrichedVerbindungen | null>(null);
  const [deleteVerb, setDeleteVerb] = useState<EnrichedVerbindungen | null>(null);

  // Selected detail
  const [selectedGeraetId, setSelectedGeraetId] = useState<string | null>(null);

  const toggleNetz = useCallback((id: string) => {
    setExpandedNetz(prev => {
      const next = new Set(prev);
      if (next.has(id)) { next.delete(id); } else { next.add(id); }
      return next;
    });
  }, []);

  // ── Computed ──
  const q = search.toLowerCase();

  const filteredGeraete = useMemo(() =>
    enrichedGeraete.filter(g =>
      !q ||
      (g.fields.geraet_name ?? '').toLowerCase().includes(q) ||
      (g.fields.ip_adresse ?? '').toLowerCase().includes(q) ||
      (g.fields.hersteller ?? '').toLowerCase().includes(q) ||
      (g.fields.geraet_typ?.label ?? '').toLowerCase().includes(q)
    ), [enrichedGeraete, q]);

  const geraeteByNetz = useMemo(() => {
    const map = new Map<string | null, EnrichedGeraete[]>();
    filteredGeraete.forEach(g => {
      const netzId = extractRecordId(g.fields.netzwerk_ref) ?? null;
      if (!map.has(netzId)) map.set(netzId, []);
      map.get(netzId)!.push(g);
    });
    return map;
  }, [filteredGeraete]);

  const verbindungenByNetz = useMemo(() => {
    const map = new Map<string | null, EnrichedVerbindungen[]>();
    enrichedVerbindungen.forEach(v => {
      const netzId = extractRecordId(v.fields.netzwerk_verbindung_ref) ?? null;
      if (!map.has(netzId)) map.set(netzId, []);
      map.get(netzId)!.push(v);
    });
    return map;
  }, [enrichedVerbindungen]);

  const verbindungenForGeraet = useMemo(() => {
    if (!selectedGeraetId) return [];
    const url = createRecordUrl(APP_IDS.GERAETE, selectedGeraetId);
    return enrichedVerbindungen.filter(
      v => v.fields.quellgeraet === url || v.fields.zielgeraet === url
    );
  }, [enrichedVerbindungen, selectedGeraetId]);

  const selectedGeraet = useMemo(() =>
    selectedGeraetId ? enrichedGeraete.find(g => g.record_id === selectedGeraetId) ?? null : null,
    [enrichedGeraete, selectedGeraetId]);

  // ── Stats ──
  const aktiveGeraete = geraete.filter(g => g.fields.geraet_status?.key === 'aktiv').length;
  const aktiveNetzwerke = netzwerke.filter(n => n.fields.netzwerk_status?.key === 'aktiv').length;
  const aktiveVerbindungen = verbindungen.filter(v => v.fields.verbindung_status?.key === 'aktiv').length;

  // ── Handlers ──
  const handleDeleteGeraet = async () => {
    if (!deleteGeraet) return;
    await LivingAppsService.deleteGeraeteEntry(deleteGeraet.record_id);
    if (selectedGeraetId === deleteGeraet.record_id) setSelectedGeraetId(null);
    setDeleteGeraet(null);
    fetchAll();
  };

  const handleDeleteNetz = async () => {
    if (!deleteNetz) return;
    await LivingAppsService.deleteNetzwerkeEntry(deleteNetz.record_id);
    setDeleteNetz(null);
    fetchAll();
  };

  const handleDeleteVerb = async () => {
    if (!deleteVerb) return;
    await LivingAppsService.deleteVerbindungenEntry(deleteVerb.record_id);
    setDeleteVerb(null);
    fetchAll();
  };

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  const unassigned = geraeteByNetz.get(null) ?? [];

  return (
    <div className="space-y-6">
      {/* ── Workflow-Navigation ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <a href="#/intents/geraet-einrichten" className="flex items-center gap-4 bg-card border border-border border-l-4 border-l-primary rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow no-underline group">
          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
            <IconDeviceDesktop size={20} className="text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm text-foreground">Gerät einrichten</p>
            <p className="text-xs text-muted-foreground mt-0.5 truncate">Standort → Netzwerk → Gerät → Verbindungen</p>
          </div>
          <IconChevronRight size={16} className="text-muted-foreground shrink-0 group-hover:text-primary transition-colors" />
        </a>
        <a href="#/intents/netzwerk-commissioning" className="flex items-center gap-4 bg-card border border-border border-l-4 border-l-primary rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow no-underline group">
          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
            <IconNetwork size={20} className="text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm text-foreground">Netzwerk in Betrieb nehmen</p>
            <p className="text-xs text-muted-foreground mt-0.5 truncate">Standort → Netzwerk anlegen → Geräte → Verbindungen</p>
          </div>
          <IconChevronRight size={16} className="text-muted-foreground shrink-0 group-hover:text-primary transition-colors" />
        </a>
      </div>

      {/* ── KPI Row ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          title="Netzwerke"
          value={String(netzwerke.length)}
          description={`${aktiveNetzwerke} aktiv`}
          icon={<IconNetwork size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Geräte"
          value={String(geraete.length)}
          description={`${aktiveGeraete} aktiv`}
          icon={<IconDeviceDesktop size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Verbindungen"
          value={String(verbindungen.length)}
          description={`${aktiveVerbindungen} aktiv`}
          icon={<IconPlugConnected size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Standorte"
          value={String(standorte.length)}
          description="erfasst"
          icon={<IconMapPin size={18} className="text-muted-foreground" />}
        />
      </div>

      {/* ── Main Workspace ── */}
      <div className="flex flex-col lg:flex-row gap-4 min-h-0">
        {/* Left: Network Tree */}
        <div className="flex-1 min-w-0 flex flex-col gap-3">
          {/* Toolbar */}
          <div className="flex flex-wrap gap-2 items-center">
            <div className="relative flex-1 min-w-0">
              <IconSearch size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Gerät, IP, Hersteller suchen…"
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-8 h-8 text-sm"
              />
            </div>
            <Button size="sm" onClick={() => { setEditNetz(null); setNetzDialog(true); }}>
              <IconPlus size={14} className="mr-1 shrink-0" />
              <span className="hidden sm:inline">Netzwerk</span>
            </Button>
            <Button size="sm" variant="outline" onClick={() => { setEditGeraet(null); setGeraetDialog(true); }}>
              <IconPlus size={14} className="mr-1 shrink-0" />
              <span className="hidden sm:inline">Gerät</span>
            </Button>
          </div>

          {/* Network groups */}
          <div className="space-y-2 overflow-y-auto" style={{ maxHeight: 'calc(100vh - 280px)' }}>
            {netzwerke.map(netz => {
              const expanded = expandedNetz.has(netz.record_id);
              const devices = geraeteByNetz.get(netz.record_id) ?? [];
              const verbsCount = (verbindungenByNetz.get(netz.record_id) ?? []).length;
              const statusKey = netz.fields.netzwerk_status?.key;
              const isSelected = selectedNetzId === netz.record_id;

              return (
                <div
                  key={netz.record_id}
                  className={`rounded-2xl border overflow-hidden transition-colors ${isSelected ? 'border-primary/40 bg-primary/5' : 'border-border bg-card'}`}
                >
                  {/* Network header row */}
                  <div
                    className="flex items-center gap-2 px-3 py-2.5 cursor-pointer hover:bg-muted/40 transition-colors"
                    onClick={() => {
                      toggleNetz(netz.record_id);
                      setSelectedNetzId(netz.record_id === selectedNetzId ? null : netz.record_id);
                    }}
                  >
                    <span className="text-muted-foreground shrink-0">
                      {expanded ? <IconChevronDown size={15} /> : <IconChevronRight size={15} />}
                    </span>
                    <IconNetwork size={15} className="text-primary shrink-0" />
                    <span className="font-semibold text-sm truncate min-w-0 flex-1">
                      {netz.fields.netzwerk_name ?? '—'}
                    </span>
                    <span className="hidden sm:inline text-xs text-muted-foreground shrink-0">
                      {netz.fields.netzwerk_typ?.label ?? ''}
                    </span>
                    {netz.fields.ip_bereich && (
                      <code className="hidden md:inline text-xs bg-muted px-1.5 py-0.5 rounded font-mono text-muted-foreground shrink-0">
                        {netz.fields.ip_bereich}
                      </code>
                    )}
                    <span className={`text-xs px-2 py-0.5 rounded-full border font-medium shrink-0 ${statusColor(statusKey)}`}>
                      {netz.fields.netzwerk_status?.label ?? '—'}
                    </span>
                    <span className="text-xs text-muted-foreground shrink-0">{devices.length} Geräte</span>
                    {verbsCount > 0 && (
                      <span className="text-xs text-muted-foreground shrink-0">{verbsCount} Verb.</span>
                    )}
                    {/* Actions */}
                    <div className="flex gap-1 shrink-0 ml-1" onClick={e => e.stopPropagation()}>
                      <button
                        className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                        onClick={() => { setEditNetz(netz); setNetzDialog(true); }}
                        title="Netzwerk bearbeiten"
                      >
                        <IconPencil size={13} />
                      </button>
                      <button
                        className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                        onClick={() => setDeleteNetz(netz)}
                        title="Netzwerk löschen"
                      >
                        <IconTrash size={13} />
                      </button>
                    </div>
                  </div>

                  {/* Expanded devices */}
                  {expanded && (
                    <div className="border-t border-border bg-muted/20">
                      {devices.length === 0 ? (
                        <div className="px-4 py-3 text-xs text-muted-foreground italic">
                          Keine Geräte in diesem Netzwerk
                          <button
                            className="ml-2 text-primary underline"
                            onClick={() => {
                              setEditGeraet(null);
                              setGeraetDialog(true);
                            }}
                          >
                            Gerät hinzufügen
                          </button>
                        </div>
                      ) : (
                        <div className="divide-y divide-border/50">
                          {devices.map(g => (
                            <DeviceRow
                              key={g.record_id}
                              geraet={g}
                              selected={selectedGeraetId === g.record_id}
                              onClick={() => setSelectedGeraetId(g.record_id === selectedGeraetId ? null : g.record_id)}
                              onEdit={() => { setEditGeraet(g); setGeraetDialog(true); }}
                              onDelete={() => setDeleteGeraet(g)}
                            />
                          ))}
                        </div>
                      )}
                      {/* Verbindungen in this network */}
                      {(verbindungenByNetz.get(netz.record_id) ?? []).length > 0 && (
                        <div className="px-3 py-2 border-t border-border/50 flex flex-wrap gap-1.5 items-center">
                          <span className="text-xs text-muted-foreground">Verbindungen:</span>
                          {(verbindungenByNetz.get(netz.record_id) ?? []).map(v => (
                            <span
                              key={v.record_id}
                              className={`text-xs px-2 py-0.5 rounded-full border cursor-pointer ${statusColor(v.fields.verbindung_status?.key)} hover:opacity-80`}
                              onClick={() => { setEditVerb(v); setVerbDialog(true); }}
                              title="Verbindung bearbeiten"
                            >
                              {v.fields.verbindung_name ?? `${v.quellgeraetName} → ${v.zielgeraetName}`}
                            </span>
                          ))}
                          <button
                            className="text-xs text-primary underline ml-1"
                            onClick={() => { setEditVerb(null); setVerbDialog(true); }}
                          >
                            + Verbindung
                          </button>
                        </div>
                      )}
                      {(verbindungenByNetz.get(netz.record_id) ?? []).length === 0 && (
                        <div className="px-3 py-2 border-t border-border/50">
                          <button
                            className="text-xs text-primary underline"
                            onClick={() => { setEditVerb(null); setVerbDialog(true); }}
                          >
                            + Verbindung hinzufügen
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {/* Unassigned devices */}
            {unassigned.length > 0 && (
              <div className="rounded-2xl border border-dashed border-border bg-card overflow-hidden">
                <div className="flex items-center gap-2 px-3 py-2.5">
                  <IconDeviceDesktop size={15} className="text-muted-foreground shrink-0" />
                  <span className="text-sm text-muted-foreground font-medium">Keinem Netzwerk zugeordnet</span>
                  <span className="text-xs text-muted-foreground ml-auto">{unassigned.length} Geräte</span>
                </div>
                <div className="border-t border-border/50 divide-y divide-border/50">
                  {unassigned.map(g => (
                    <DeviceRow
                      key={g.record_id}
                      geraet={g}
                      selected={selectedGeraetId === g.record_id}
                      onClick={() => setSelectedGeraetId(g.record_id === selectedGeraetId ? null : g.record_id)}
                      onEdit={() => { setEditGeraet(g); setGeraetDialog(true); }}
                      onDelete={() => setDeleteGeraet(g)}
                    />
                  ))}
                </div>
              </div>
            )}

            {netzwerke.length === 0 && geraete.length === 0 && (
              <div className="flex flex-col items-center justify-center py-16 gap-3 text-center">
                <IconNetwork size={48} className="text-muted-foreground" stroke={1.5} />
                <div>
                  <p className="font-medium text-foreground">Keine Daten vorhanden</p>
                  <p className="text-sm text-muted-foreground mt-1">Erstelle dein erstes Netzwerk oder füge Geräte hinzu.</p>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => { setEditNetz(null); setNetzDialog(true); }}>
                    <IconPlus size={14} className="mr-1" />Netzwerk
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => { setEditGeraet(null); setGeraetDialog(true); }}>
                    <IconPlus size={14} className="mr-1" />Gerät
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Device Detail Panel */}
        {selectedGeraet && (
          <div className="w-full lg:w-80 shrink-0 rounded-2xl border border-border bg-card overflow-hidden self-start">
            <div className="flex items-center gap-2 px-4 py-3 border-b border-border bg-muted/30">
              <DeviceIcon typ={selectedGeraet.fields.geraet_typ?.key} />
              <span className="font-semibold text-sm truncate min-w-0 flex-1">
                {selectedGeraet.fields.geraet_name ?? '—'}
              </span>
              <button
                className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors shrink-0"
                onClick={() => { setEditGeraet(selectedGeraet); setGeraetDialog(true); }}
                title="Bearbeiten"
              >
                <IconPencil size={14} />
              </button>
              <button
                className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors shrink-0"
                onClick={() => setDeleteGeraet(selectedGeraet)}
                title="Löschen"
              >
                <IconTrash size={14} />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <DetailRow label="Typ" value={selectedGeraet.fields.geraet_typ?.label} />
              <DetailRow label="Status">
                <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${statusColor(selectedGeraet.fields.geraet_status?.key)}`}>
                  {selectedGeraet.fields.geraet_status?.label ?? '—'}
                </span>
              </DetailRow>
              <DetailRow label="IP-Adresse" value={selectedGeraet.fields.ip_adresse} mono />
              <DetailRow label="MAC-Adresse" value={selectedGeraet.fields.mac_adresse} mono />
              <DetailRow label="Hersteller" value={selectedGeraet.fields.hersteller} />
              <DetailRow label="Modell" value={selectedGeraet.fields.modell} />
              <DetailRow label="Betriebssystem" value={selectedGeraet.fields.betriebssystem} />
              <DetailRow label="Seriennummer" value={selectedGeraet.fields.seriennummer} mono />
              {selectedGeraet.netzwerk_refName && (
                <DetailRow label="Netzwerk" value={selectedGeraet.netzwerk_refName} />
              )}
              {selectedGeraet.standort_refName && (
                <DetailRow label="Standort" value={selectedGeraet.standort_refName} />
              )}
              {selectedGeraet.fields.geraet_beschreibung && (
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Beschreibung</p>
                  <p className="text-sm text-foreground">{selectedGeraet.fields.geraet_beschreibung}</p>
                </div>
              )}

              {/* Verbindungen */}
              {verbindungenForGeraet.length > 0 && (
                <div>
                  <p className="text-xs text-muted-foreground mb-1.5">Verbindungen ({verbindungenForGeraet.length})</p>
                  <div className="space-y-1">
                    {verbindungenForGeraet.map(v => (
                      <div
                        key={v.record_id}
                        className="flex items-center gap-2 p-2 rounded-lg bg-muted/40 cursor-pointer hover:bg-muted transition-colors"
                        onClick={() => { setEditVerb(v); setVerbDialog(true); }}
                      >
                        <IconPlugConnected size={12} className="text-muted-foreground shrink-0" />
                        <span className="text-xs truncate min-w-0 flex-1">
                          {v.fields.verbindung_name ?? `${v.quellgeraetName} → ${v.zielgeraetName}`}
                        </span>
                        <span className={`text-xs px-1.5 py-0.5 rounded-full border font-medium shrink-0 ${statusColor(v.fields.verbindung_status?.key)}`}>
                          {v.fields.verbindung_status?.label ?? '—'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <Button
                size="sm"
                variant="outline"
                className="w-full mt-2"
                onClick={() => { setEditVerb(null); setVerbDialog(true); }}
              >
                <IconPlus size={13} className="mr-1" />Verbindung hinzufügen
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* ── Verbindungen-Übersicht (wenn kein Gerät ausgewählt) ── */}
      {!selectedGeraet && verbindungen.length > 0 && (
        <div className="rounded-2xl border border-border bg-card overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <div className="flex items-center gap-2">
              <IconPlugConnected size={16} className="text-primary shrink-0" />
              <span className="font-semibold text-sm">Verbindungen</span>
              <Badge variant="secondary" className="text-xs">{verbindungen.length}</Badge>
            </div>
            <Button size="sm" variant="outline" onClick={() => { setEditVerb(null); setVerbDialog(true); }}>
              <IconPlus size={13} className="mr-1" />Neu
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/20">
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Name</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground hidden sm:table-cell">Typ</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground hidden md:table-cell">Quelle → Ziel</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground hidden lg:table-cell">Bandbreite</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Status</th>
                  <th className="w-16" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {enrichedVerbindungen.map(v => (
                  <tr key={v.record_id} className="hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-2.5 font-medium truncate max-w-[140px]">
                      {v.fields.verbindung_name ?? '—'}
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground hidden sm:table-cell">
                      {v.fields.verbindung_typ?.label ?? '—'}
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground hidden md:table-cell">
                      <span className="truncate max-w-[180px] block">
                        {v.quellgeraetName || '?'} → {v.zielgeraetName || '?'}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground hidden lg:table-cell">
                      {v.fields.bandbreite ?? '—'}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${statusColor(v.fields.verbindung_status?.key)}`}>
                        {v.fields.verbindung_status?.label ?? '—'}
                      </span>
                    </td>
                    <td className="px-2 py-2.5">
                      <div className="flex gap-1">
                        <button
                          className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                          onClick={() => { setEditVerb(v); setVerbDialog(true); }}
                          title="Bearbeiten"
                        >
                          <IconPencil size={13} />
                        </button>
                        <button
                          className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                          onClick={() => setDeleteVerb(v)}
                          title="Löschen"
                        >
                          <IconTrash size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── Dialogs ── */}
      <GeraeteDialog
        open={geraetDialog}
        onClose={() => { setGeraetDialog(false); setEditGeraet(null); }}
        onSubmit={async (fields) => {
          if (editGeraet) {
            await LivingAppsService.updateGeraeteEntry(editGeraet.record_id, fields);
          } else {
            await LivingAppsService.createGeraeteEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={editGeraet?.fields}
        netzwerkeList={netzwerke}
        standorteList={standorte}
        enablePhotoScan={AI_PHOTO_SCAN['Geraete']}
      />

      <NetzwerkeDialog
        open={netzDialog}
        onClose={() => { setNetzDialog(false); setEditNetz(null); }}
        onSubmit={async (fields) => {
          if (editNetz) {
            await LivingAppsService.updateNetzwerkeEntry(editNetz.record_id, fields);
          } else {
            await LivingAppsService.createNetzwerkeEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={editNetz?.fields}
        enablePhotoScan={AI_PHOTO_SCAN['Netzwerke']}
      />

      <VerbindungenDialog
        open={verbDialog}
        onClose={() => { setVerbDialog(false); setEditVerb(null); }}
        onSubmit={async (fields) => {
          if (editVerb) {
            await LivingAppsService.updateVerbindungenEntry(editVerb.record_id, fields);
          } else {
            await LivingAppsService.createVerbindungenEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={editVerb?.fields}
        geraeteList={geraete}
        netzwerkeList={netzwerke}
        enablePhotoScan={AI_PHOTO_SCAN['Verbindungen']}
      />

      <ConfirmDialog
        open={!!deleteGeraet}
        title="Gerät löschen"
        description={`Gerät „${deleteGeraet?.fields.geraet_name ?? ''}" wirklich löschen?`}
        onConfirm={handleDeleteGeraet}
        onClose={() => setDeleteGeraet(null)}
      />
      <ConfirmDialog
        open={!!deleteNetz}
        title="Netzwerk löschen"
        description={`Netzwerk „${deleteNetz?.fields.netzwerk_name ?? ''}" wirklich löschen?`}
        onConfirm={handleDeleteNetz}
        onClose={() => setDeleteNetz(null)}
      />
      <ConfirmDialog
        open={!!deleteVerb}
        title="Verbindung löschen"
        description={`Verbindung „${deleteVerb?.fields.verbindung_name ?? ''}" wirklich löschen?`}
        onConfirm={handleDeleteVerb}
        onClose={() => setDeleteVerb(null)}
      />
    </div>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function DeviceRow({
  geraet,
  selected,
  onClick,
  onEdit,
  onDelete,
}: {
  geraet: EnrichedGeraete;
  selected: boolean;
  onClick: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const statusKey = geraet.fields.geraet_status?.key;
  return (
    <div
      className={`flex items-center gap-2 px-4 py-2 cursor-pointer hover:bg-muted/30 transition-colors ${selected ? 'bg-primary/5' : ''}`}
      onClick={onClick}
    >
      <DeviceIcon typ={geraet.fields.geraet_typ?.key} />
      <span className="text-sm font-medium truncate min-w-0 flex-1">
        {geraet.fields.geraet_name ?? '—'}
      </span>
      {geraet.fields.geraet_typ?.label && (
        <span className="text-xs text-muted-foreground hidden sm:block shrink-0">
          {geraet.fields.geraet_typ.label}
        </span>
      )}
      {geraet.fields.ip_adresse && (
        <code className="text-xs bg-muted px-1.5 py-0.5 rounded font-mono text-muted-foreground hidden md:block shrink-0">
          {geraet.fields.ip_adresse}
        </code>
      )}
      <span className={`text-xs px-2 py-0.5 rounded-full border font-medium shrink-0 ${statusColor(statusKey)}`}>
        {geraet.fields.geraet_status?.label ?? '—'}
      </span>
      <div className="flex gap-1 shrink-0" onClick={e => e.stopPropagation()}>
        <button
          className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
          onClick={onEdit}
          title="Bearbeiten"
        >
          <IconPencil size={13} />
        </button>
        <button
          className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
          onClick={onDelete}
          title="Löschen"
        >
          <IconTrash size={13} />
        </button>
      </div>
    </div>
  );
}

function DetailRow({
  label,
  value,
  mono,
  children,
}: {
  label: string;
  value?: string | null;
  mono?: boolean;
  children?: React.ReactNode;
}) {
  if (!value && !children) return null;
  return (
    <div className="flex items-start gap-2">
      <span className="text-xs text-muted-foreground w-24 shrink-0 pt-0.5">{label}</span>
      {children ?? (
        mono ? (
          <code className="text-xs font-mono bg-muted px-1.5 py-0.5 rounded break-all">{value}</code>
        ) : (
          <span className="text-sm text-foreground break-all">{value}</span>
        )
      )}
    </div>
  );
}

// ─── Skeleton & Error ────────────────────────────────────────────────────────

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
      <Skeleton className="h-10 rounded-xl" />
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  );
}

function DashboardError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const [repairing, setRepairing] = useState(false);
  const [repairStatus, setRepairStatus] = useState('');
  const [repairDone, setRepairDone] = useState(false);
  const [repairFailed, setRepairFailed] = useState(false);

  const handleRepair = async () => {
    setRepairing(true);
    setRepairStatus('Reparatur wird gestartet...');
    setRepairFailed(false);
    const errorContext = JSON.stringify({
      type: 'data_loading',
      message: error.message,
      stack: (error.stack ?? '').split('\n').slice(0, 10).join('\n'),
      url: window.location.href,
    });
    try {
      const resp = await fetch(REPAIR_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ appgroup_id: APPGROUP_ID, error_context: errorContext }),
      });
      if (!resp.ok || !resp.body) { setRepairing(false); setRepairFailed(true); return; }
      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const raw of lines) {
          const line = raw.trim();
          if (!line.startsWith('data: ')) continue;
          const content = line.slice(6);
          if (content.startsWith('[STATUS]')) setRepairStatus(content.replace(/^\[STATUS]\s*/, ''));
          if (content.startsWith('[DONE]')) { setRepairDone(true); setRepairing(false); }
          if (content.startsWith('[ERROR]') && !content.includes('Dashboard-Links')) setRepairFailed(true);
        }
      }
    } catch { setRepairing(false); setRepairFailed(true); }
  };

  if (repairDone) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <div className="w-12 h-12 rounded-2xl bg-green-500/10 flex items-center justify-center">
          <IconCheck size={22} className="text-green-500" />
        </div>
        <div className="text-center">
          <h3 className="font-semibold text-foreground mb-1">Dashboard repariert</h3>
          <p className="text-sm text-muted-foreground max-w-xs">Das Problem wurde behoben. Bitte laden Sie die Seite neu.</p>
        </div>
        <Button size="sm" onClick={() => window.location.reload()}>
          <IconRefresh size={14} className="mr-1" />Neu laden
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
        <IconAlertCircle size={22} className="text-destructive" />
      </div>
      <div className="text-center">
        <h3 className="font-semibold text-foreground mb-1">Fehler beim Laden</h3>
        <p className="text-sm text-muted-foreground max-w-xs">
          {repairing ? repairStatus : error.message}
        </p>
      </div>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={onRetry} disabled={repairing}>Erneut versuchen</Button>
        <Button size="sm" onClick={handleRepair} disabled={repairing}>
          {repairing
            ? <span className="inline-block w-3.5 h-3.5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin mr-1" />
            : <IconTool size={14} className="mr-1" />}
          {repairing ? 'Reparatur läuft...' : 'Dashboard reparieren'}
        </Button>
      </div>
      {repairFailed && <p className="text-sm text-destructive">Automatische Reparatur fehlgeschlagen. Bitte kontaktieren Sie den Support.</p>}
    </div>
  );
}
