import { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useDashboardData } from '@/hooks/useDashboardData';
import { LivingAppsService, createRecordUrl, extractRecordId } from '@/services/livingAppsService';
import { APP_IDS } from '@/types/app';
import type { Standorte, Netzwerke, Geraete, Verbindungen } from '@/types/app';
import { IntentWizardShell } from '@/components/IntentWizardShell';
import { EntitySelectStep } from '@/components/EntitySelectStep';
import { StatusBadge } from '@/components/StatusBadge';
import { StandorteDialog } from '@/components/dialogs/StandorteDialog';
import { NetzwerkeDialog } from '@/components/dialogs/NetzwerkeDialog';
import { GeraeteDialog } from '@/components/dialogs/GeraeteDialog';
import { VerbindungenDialog } from '@/components/dialogs/VerbindungenDialog';
import { Button } from '@/components/ui/button';
import {
  IconPlus,
  IconCheck,
  IconNetwork,
  IconServer,
  IconPlugConnected,
  IconMapPin,
  IconArrowRight,
  IconBolt,
} from '@tabler/icons-react';

const WIZARD_STEPS = [
  { label: 'Standort' },
  { label: 'Netzwerk' },
  { label: 'Geräte' },
  { label: 'Verbindungen' },
];

export default function NetzwerkCommissioningPage() {
  const [searchParams] = useSearchParams();

  // Read deep-link params from URL (hash-based routing uses searchParams via react-router)
  const urlStep = parseInt(searchParams.get('step') ?? '1', 10);
  const urlStandortId = searchParams.get('standortId') ?? null;

  const { standorte, netzwerke, geraete, verbindungen, loading, error, fetchAll } =
    useDashboardData();

  // Wizard step state (1-based)
  const [currentStep, setCurrentStep] = useState<number>(
    urlStep >= 1 && urlStep <= 4 ? urlStep : 1
  );

  // Selections
  const [selectedStandortId, setSelectedStandortId] = useState<string | null>(urlStandortId);
  const [selectedNetzwerkId, setSelectedNetzwerkId] = useState<string | null>(null);

  // Dialog open states
  const [standorteDialogOpen, setStandorteDialogOpen] = useState(false);
  const [netzwerkeDialogOpen, setNetzwerkeDialogOpen] = useState(false);
  const [geraeteDialogOpen, setGeraeteDialogOpen] = useState(false);
  const [verbindungenDialogOpen, setVerbindungenDialogOpen] = useState(false);

  // Sync URL step on mount if provided
  useEffect(() => {
    if (urlStep >= 1 && urlStep <= 4) {
      setCurrentStep(urlStep);
    }
    if (urlStandortId) {
      setSelectedStandortId(urlStandortId);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Derived: selected standort record
  const selectedStandort: Standorte | null = useMemo(
    () => (selectedStandortId ? standorte.find(s => s.record_id === selectedStandortId) ?? null : null),
    [standorte, selectedStandortId]
  );

  // Derived: selected netzwerk record
  const selectedNetzwerk: Netzwerke | null = useMemo(
    () => (selectedNetzwerkId ? netzwerke.find(n => n.record_id === selectedNetzwerkId) ?? null : null),
    [netzwerke, selectedNetzwerkId]
  );

  // Derived: geraete belonging to the selected network
  const networkGeraete: Geraete[] = useMemo(() => {
    if (!selectedNetzwerkId) return [];
    return geraete.filter(g => {
      const refId = extractRecordId(g.fields.netzwerk_ref);
      return refId === selectedNetzwerkId;
    });
  }, [geraete, selectedNetzwerkId]);

  // Derived: verbindungen belonging to the selected network
  const networkVerbindungen: Verbindungen[] = useMemo(() => {
    if (!selectedNetzwerkId) return [];
    return verbindungen.filter(v => {
      const refId = extractRecordId(v.fields.netzwerk_verbindung_ref);
      return refId === selectedNetzwerkId;
    });
  }, [verbindungen, selectedNetzwerkId]);

  // Geraete for the VerbindungenDialog (only devices in this network)
  const geraeteForDialog: Geraete[] = useMemo(() => {
    if (!selectedNetzwerkId) return geraete;
    return networkGeraete.length > 0 ? networkGeraete : geraete;
  }, [geraete, networkGeraete, selectedNetzwerkId]);

  // Helper: find geraet name by applookup URL
  function geraetNameByUrl(url: string | undefined): string {
    if (!url) return '—';
    const id = extractRecordId(url);
    if (!id) return '—';
    const g = geraete.find(gg => gg.record_id === id);
    return g?.fields.geraet_name ?? id;
  }

  // Step 1: Standort auswählen
  async function handleStandortCreate(fields: Standorte['fields']) {
    const result = await LivingAppsService.createStandorteEntry(fields);
    await fetchAll();
    // Auto-select newly created record
    if (result && typeof result === 'object') {
      const newId = Object.keys(result)[0];
      if (newId) {
        setSelectedStandortId(newId);
        setCurrentStep(2);
      }
    }
  }

  function handleStandortSelect(id: string) {
    setSelectedStandortId(id);
    setCurrentStep(2);
  }

  // Step 2: Netzwerk anlegen / auswählen
  async function handleNetzwerkCreate(fields: Netzwerke['fields']) {
    const result = await LivingAppsService.createNetzwerkeEntry(fields);
    await fetchAll();
    if (result && typeof result === 'object') {
      const newId = Object.keys(result)[0];
      if (newId) {
        setSelectedNetzwerkId(newId);
        setCurrentStep(3);
      }
    }
  }

  function handleNetzwerkSelect(id: string) {
    setSelectedNetzwerkId(id);
    setCurrentStep(3);
  }

  // Step 3: Gerät hinzufügen
  async function handleGeraetCreate(fields: Geraete['fields']) {
    await LivingAppsService.createGeraeteEntry(fields);
    await fetchAll();
  }

  // Step 4: Verbindung erstellen
  async function handleVerbindungCreate(fields: Verbindungen['fields']) {
    await LivingAppsService.createVerbindungenEntry(fields);
    await fetchAll();
  }

  async function handleNetzwerkAktivieren() {
    if (!selectedNetzwerkId) return;
    await LivingAppsService.updateNetzwerkeEntry(selectedNetzwerkId, { netzwerk_status: 'aktiv' });
    await fetchAll();
    window.location.hash = '/netzwerke';
  }

  return (
    <IntentWizardShell
      title="Netzwerk in Betrieb nehmen"
      subtitle="Standort auswählen, Netzwerk anlegen, Geräte hinzufügen und verbinden"
      steps={WIZARD_STEPS}
      currentStep={currentStep}
      onStepChange={setCurrentStep}
      loading={loading}
      error={error}
      onRetry={fetchAll}
    >
      {/* ── STEP 1: Standort auswählen ── */}
      {currentStep === 1 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold">Standort auswählen</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Wähle den Standort aus, an dem das Netzwerk eingerichtet werden soll.
            </p>
          </div>

          <EntitySelectStep
            items={standorte.map(s => ({
              id: s.record_id,
              title: s.fields.standort_name ?? '(Kein Name)',
              subtitle: [s.fields.strasse, s.fields.hausnummer, s.fields.plz, s.fields.stadt]
                .filter(Boolean)
                .join(' '),
              icon: <IconMapPin size={18} className="text-primary" />,
            }))}
            onSelect={handleStandortSelect}
            searchPlaceholder="Standort suchen..."
            emptyIcon={<IconMapPin size={32} />}
            emptyText="Noch kein Standort vorhanden. Erstelle jetzt einen."
            createLabel="Neuen Standort anlegen"
            onCreateNew={() => setStandorteDialogOpen(true)}
            createDialog={
              <StandorteDialog
                open={standorteDialogOpen}
                onClose={() => setStandorteDialogOpen(false)}
                onSubmit={handleStandortCreate}
              />
            }
          />
        </div>
      )}

      {/* ── STEP 2: Netzwerk anlegen ── */}
      {currentStep === 2 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold">Netzwerk anlegen</h2>
            {selectedStandort && (
              <div className="flex items-center gap-2 mt-1">
                <IconMapPin size={14} className="text-muted-foreground shrink-0" />
                <span className="text-sm text-muted-foreground">
                  Standort:{' '}
                  <span className="font-medium text-foreground">
                    {selectedStandort.fields.standort_name ?? selectedStandort.record_id}
                  </span>
                </span>
              </div>
            )}
          </div>

          {/* Info panel: existing networks count */}
          <div className="rounded-lg border bg-muted/40 px-4 py-3 flex items-center gap-3">
            <IconNetwork size={18} className="text-muted-foreground shrink-0" />
            <p className="text-sm text-muted-foreground">
              Bereits vorhandene Netzwerke:{' '}
              <span className="font-semibold text-foreground">{netzwerke.length}</span>
            </p>
          </div>

          {/* Primary CTA: create new network */}
          <div className="space-y-2">
            <Button
              className="w-full gap-2"
              onClick={() => setNetzwerkeDialogOpen(true)}
            >
              <IconPlus size={16} />
              Neues Netzwerk anlegen
            </Button>
            <NetzwerkeDialog
              open={netzwerkeDialogOpen}
              onClose={() => setNetzwerkeDialogOpen(false)}
              onSubmit={handleNetzwerkCreate}
            />
          </div>

          {/* Divider */}
          <div className="flex items-center gap-3 text-muted-foreground">
            <div className="flex-1 h-px bg-border" />
            <span className="text-xs font-medium">oder vorhandenes Netzwerk auswählen</span>
            <div className="flex-1 h-px bg-border" />
          </div>

          {/* Select existing network */}
          <EntitySelectStep
            items={netzwerke.map(n => ({
              id: n.record_id,
              title: n.fields.netzwerk_name ?? '(Kein Name)',
              subtitle: `${n.fields.netzwerk_typ?.label ?? ''} · IP: ${n.fields.ip_bereich ?? 'n/a'}`,
              status: n.fields.netzwerk_status
                ? { key: n.fields.netzwerk_status.key, label: n.fields.netzwerk_status.label }
                : undefined,
              icon: <IconNetwork size={18} className="text-primary" />,
            }))}
            onSelect={handleNetzwerkSelect}
            searchPlaceholder="Netzwerk suchen..."
            emptyIcon={<IconNetwork size={32} />}
            emptyText="Kein bestehendes Netzwerk gefunden."
          />

          <Button
            variant="outline"
            className="w-full gap-2"
            onClick={() => setCurrentStep(1)}
          >
            Zurück
          </Button>
        </div>
      )}

      {/* ── STEP 3: Geräte hinzufügen ── */}
      {currentStep === 3 && (
        <div className="space-y-4">
          {/* Context header */}
          <div>
            <h2 className="text-lg font-semibold">Geräte hinzufügen</h2>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1">
              {selectedNetzwerk && (
                <div className="flex items-center gap-1.5">
                  <IconNetwork size={14} className="text-muted-foreground shrink-0" />
                  <span className="text-sm text-muted-foreground">
                    Netzwerk:{' '}
                    <span className="font-medium text-foreground">
                      {selectedNetzwerk.fields.netzwerk_name ?? selectedNetzwerkId}
                    </span>
                  </span>
                </div>
              )}
              {selectedStandort && (
                <div className="flex items-center gap-1.5">
                  <IconMapPin size={14} className="text-muted-foreground shrink-0" />
                  <span className="text-sm text-muted-foreground">
                    {selectedStandort.fields.standort_name ?? selectedStandortId}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Live device counter */}
          <div className="rounded-xl border bg-primary/5 px-4 py-3 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
              <IconServer size={20} className="text-primary" />
            </div>
            <div>
              <p className="text-2xl font-bold text-primary leading-none">{networkGeraete.length}</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {networkGeraete.length === 1 ? 'Gerät hinzugefügt' : 'Geräte hinzugefügt'}
              </p>
            </div>
          </div>

          {/* Add device button */}
          <div className="space-y-2">
            <Button
              className="w-full gap-2"
              onClick={() => setGeraeteDialogOpen(true)}
            >
              <IconPlus size={16} />
              Gerät hinzufügen
            </Button>
            <GeraeteDialog
              open={geraeteDialogOpen}
              onClose={() => setGeraeteDialogOpen(false)}
              onSubmit={handleGeraetCreate}
              netzwerkeList={netzwerke}
              standorteList={standorte}
              defaultValues={
                selectedNetzwerkId && selectedStandortId
                  ? {
                      netzwerk_ref: createRecordUrl(APP_IDS.NETZWERKE, selectedNetzwerkId),
                      standort_ref: createRecordUrl(APP_IDS.STANDORTE, selectedStandortId),
                    }
                  : undefined
              }
            />
          </div>

          {/* Hint if no devices yet */}
          {networkGeraete.length === 0 && (
            <div className="rounded-lg border border-dashed px-4 py-3">
              <p className="text-sm text-muted-foreground text-center">
                Noch keine Geräte in diesem Netzwerk. Füge jetzt dein erstes Gerät hinzu.
              </p>
            </div>
          )}

          {/* Already added devices list */}
          {networkGeraete.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                Hinzugefügte Geräte
              </p>
              <div className="space-y-2">
                {networkGeraete.map(g => (
                  <div
                    key={g.record_id}
                    className="flex items-center gap-3 p-3 rounded-xl border bg-card overflow-hidden"
                  >
                    <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                      <IconServer size={16} className="text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">
                        {g.fields.geraet_name ?? '(Kein Name)'}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {[
                          g.fields.geraet_typ?.label,
                          g.fields.ip_adresse,
                          g.fields.hersteller,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                    {g.fields.geraet_status && (
                      <StatusBadge
                        statusKey={g.fields.geraet_status.key}
                        label={g.fields.geraet_status.label}
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Navigation */}
          <div className="flex gap-2 pt-2">
            <Button
              variant="outline"
              className="flex-1 gap-2"
              onClick={() => setCurrentStep(2)}
            >
              Zurück
            </Button>
            <Button
              className="flex-1 gap-2"
              onClick={() => setCurrentStep(4)}
            >
              Weiter
              <IconArrowRight size={16} />
            </Button>
          </div>
        </div>
      )}

      {/* ── STEP 4: Verbindungen konfigurieren ── */}
      {currentStep === 4 && (
        <div className="space-y-4">
          {/* Context header */}
          <div>
            <h2 className="text-lg font-semibold">Verbindungen konfigurieren</h2>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1">
              {selectedNetzwerk && (
                <div className="flex items-center gap-1.5">
                  <IconNetwork size={14} className="text-muted-foreground shrink-0" />
                  <span className="text-sm text-muted-foreground">
                    <span className="font-medium text-foreground">
                      {selectedNetzwerk.fields.netzwerk_name ?? selectedNetzwerkId}
                    </span>
                  </span>
                </div>
              )}
              {selectedStandort && (
                <div className="flex items-center gap-1.5">
                  <IconMapPin size={14} className="text-muted-foreground shrink-0" />
                  <span className="text-sm text-muted-foreground">
                    {selectedStandort.fields.standort_name}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Summary stats row */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border bg-card px-4 py-3 flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                <IconServer size={16} className="text-primary" />
              </div>
              <div>
                <p className="text-xl font-bold leading-none">{networkGeraete.length}</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {networkGeraete.length === 1 ? 'Gerät' : 'Geräte'}
                </p>
              </div>
            </div>
            <div className="rounded-xl border bg-card px-4 py-3 flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                <IconPlugConnected size={16} className="text-primary" />
              </div>
              <div>
                <p className="text-xl font-bold leading-none">{networkVerbindungen.length}</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {networkVerbindungen.length === 1 ? 'Verbindung' : 'Verbindungen'}
                </p>
              </div>
            </div>
          </div>

          {/* Devices overview */}
          {networkGeraete.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                Geräte in diesem Netzwerk
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {networkGeraete.map(g => (
                  <div
                    key={g.record_id}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg border bg-muted/30 overflow-hidden"
                  >
                    <IconServer size={14} className="text-muted-foreground shrink-0" />
                    <span className="text-sm truncate">{g.fields.geraet_name ?? g.record_id}</span>
                    {g.fields.ip_adresse && (
                      <span className="text-xs text-muted-foreground truncate ml-auto shrink-0">
                        {g.fields.ip_adresse}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Create connection button */}
          <div className="space-y-2">
            <Button
              className="w-full gap-2"
              onClick={() => setVerbindungenDialogOpen(true)}
            >
              <IconPlus size={16} />
              Verbindung erstellen
            </Button>
            <VerbindungenDialog
              open={verbindungenDialogOpen}
              onClose={() => setVerbindungenDialogOpen(false)}
              onSubmit={handleVerbindungCreate}
              geraeteList={geraeteForDialog}
              netzwerkeList={netzwerke}
              defaultValues={
                selectedNetzwerkId
                  ? {
                      netzwerk_verbindung_ref: createRecordUrl(APP_IDS.NETZWERKE, selectedNetzwerkId),
                    }
                  : undefined
              }
            />
          </div>

          {/* Connections list */}
          {networkVerbindungen.length === 0 ? (
            <div className="rounded-lg border border-dashed px-4 py-3">
              <p className="text-sm text-muted-foreground text-center">
                Noch keine Verbindungen konfiguriert.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                Konfigurierte Verbindungen
              </p>
              <div className="space-y-2">
                {networkVerbindungen.map(v => (
                  <div
                    key={v.record_id}
                    className="p-3 rounded-xl border bg-card overflow-hidden"
                  >
                    <div className="flex items-center gap-2 flex-wrap">
                      <IconPlugConnected size={15} className="text-primary shrink-0" />
                      <span className="text-sm font-medium truncate">
                        {v.fields.verbindung_name ?? '(Kein Name)'}
                      </span>
                      {v.fields.verbindung_status && (
                        <StatusBadge
                          statusKey={v.fields.verbindung_status.key}
                          label={v.fields.verbindung_status.label}
                        />
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-1.5 text-xs text-muted-foreground flex-wrap">
                      <span className="truncate max-w-[120px]">
                        {geraetNameByUrl(v.fields.quellgeraet)}
                      </span>
                      <IconArrowRight size={12} className="shrink-0" />
                      <span className="truncate max-w-[120px]">
                        {geraetNameByUrl(v.fields.zielgeraet)}
                      </span>
                      {v.fields.verbindung_typ && (
                        <>
                          <span className="text-border">·</span>
                          <span>{v.fields.verbindung_typ.label}</span>
                        </>
                      )}
                      {v.fields.bandbreite && (
                        <>
                          <span className="text-border">·</span>
                          <span>{v.fields.bandbreite}</span>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Navigation */}
          <div className="flex gap-2 pt-2">
            <Button
              variant="outline"
              className="flex-1 gap-2"
              onClick={() => setCurrentStep(3)}
            >
              Zurück
            </Button>
            <Button
              className="flex-1 gap-2 bg-green-600 hover:bg-green-700 text-white"
              onClick={handleNetzwerkAktivieren}
            >
              <IconBolt size={16} />
              Netzwerk aktivieren
              <IconCheck size={16} />
            </Button>
          </div>

          {/* Activation hint */}
          <p className="text-xs text-muted-foreground text-center">
            Das Netzwerk wird auf "Aktiv" gesetzt und du wirst zur Netzwerkübersicht weitergeleitet.
          </p>
        </div>
      )}
    </IntentWizardShell>
  );
}
