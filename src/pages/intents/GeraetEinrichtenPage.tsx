import { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { IntentWizardShell } from '@/components/IntentWizardShell';
import { EntitySelectStep } from '@/components/EntitySelectStep';
import { StatusBadge } from '@/components/StatusBadge';
import { useDashboardData } from '@/hooks/useDashboardData';
import { LivingAppsService, createRecordUrl, extractRecordId } from '@/services/livingAppsService';
import { APP_IDS } from '@/types/app';
import type { Standorte, Netzwerke, Geraete, Verbindungen } from '@/types/app';
import { StandorteDialog } from '@/components/dialogs/StandorteDialog';
import { NetzwerkeDialog } from '@/components/dialogs/NetzwerkeDialog';
import { GeraeteDialog } from '@/components/dialogs/GeraeteDialog';
import { VerbindungenDialog } from '@/components/dialogs/VerbindungenDialog';
import { Button } from '@/components/ui/button';
import {
  IconPlus,
  IconCheck,
  IconMapPin,
  IconNetwork,
  IconDeviceLaptop,
  IconPlugConnected,
  IconArrowRight,
  IconServer,
} from '@tabler/icons-react';

const WIZARD_STEPS = [
  { label: 'Standort' },
  { label: 'Netzwerk' },
  { label: 'Gerät' },
  { label: 'Verbindungen' },
];

export default function GeraetEinrichtenPage() {
  const [searchParams] = useSearchParams();

  // Parse initial step from URL (?step=N, 1-based)
  const initialStep = useMemo(() => {
    const s = parseInt(searchParams.get('step') ?? '', 10);
    return s >= 1 && s <= 4 ? s : 1;
  }, []);

  const [currentStep, setCurrentStep] = useState(initialStep);

  // Selections
  const [selectedStandort, setSelectedStandort] = useState<Standorte | null>(null);
  const [selectedNetzwerk, setSelectedNetzwerk] = useState<Netzwerke | null>(null);
  const [newGeraetId, setNewGeraetId] = useState<string | null>(null);
  const [newGeraetName, setNewGeraetName] = useState<string>('');

  // Dialog open states
  const [standortDialogOpen, setStandortDialogOpen] = useState(false);
  const [netzwerkDialogOpen, setNetzwerkDialogOpen] = useState(false);
  const [geraetDialogOpen, setGeraetDialogOpen] = useState(false);
  const [verbindungDialogOpen, setVerbindungDialogOpen] = useState(false);

  const { standorte, netzwerke, geraete, verbindungen, loading, error, fetchAll } = useDashboardData();

  // Pre-select from URL params (after data loads)
  useEffect(() => {
    if (loading) return;
    const standortId = searchParams.get('standortId');
    const netzwerkId = searchParams.get('netzwerkId');
    if (standortId && !selectedStandort) {
      const found = standorte.find(s => s.record_id === standortId);
      if (found) setSelectedStandort(found);
    }
    if (netzwerkId && !selectedNetzwerk) {
      const found = netzwerke.find(n => n.record_id === netzwerkId);
      if (found) setSelectedNetzwerk(found);
    }
  }, [loading, standorte, netzwerke]);

  // Derived: device count on selected network
  const deviceCountOnNetwork = useMemo(() => {
    if (!selectedNetzwerk) return 0;
    return geraete.filter(g => {
      const refUrl = g.fields.netzwerk_ref ?? '';
      return extractRecordId(refUrl) === selectedNetzwerk.record_id;
    }).length;
  }, [geraete, selectedNetzwerk]);

  // Derived: connections for new device
  const newDeviceConnections = useMemo<Verbindungen[]>(() => {
    if (!newGeraetId) return [];
    return verbindungen.filter(v => {
      const quelleId = extractRecordId(v.fields.quellgeraet ?? '');
      const zielId = extractRecordId(v.fields.zielgeraet ?? '');
      return quelleId === newGeraetId || zielId === newGeraetId;
    });
  }, [verbindungen, newGeraetId]);

  // Handlers
  function handleStandortSelect(id: string) {
    const found = standorte.find(s => s.record_id === id) ?? null;
    setSelectedStandort(found);
    setCurrentStep(2);
  }

  function handleNetzwerkSelect(id: string) {
    const found = netzwerke.find(n => n.record_id === id) ?? null;
    setSelectedNetzwerk(found);
    setCurrentStep(3);
  }

  async function handleStandortCreated(fields: Record<string, unknown>) {
    const res = await LivingAppsService.createStandorteEntry(fields as Parameters<typeof LivingAppsService.createStandorteEntry>[0]);
    await fetchAll();
    // Auto-select newly created standort
    const entries = Object.entries(res as Record<string, unknown>);
    if (entries.length > 0) {
      const [newId] = entries[0];
      const refreshed = await LivingAppsService.getStandorte();
      const newRecord = refreshed.find(s => s.record_id === newId);
      if (newRecord) {
        setSelectedStandort(newRecord);
        setCurrentStep(2);
      }
    }
  }

  async function handleNetzwerkCreated(fields: Record<string, unknown>) {
    const res = await LivingAppsService.createNetzwerkeEntry(fields as Parameters<typeof LivingAppsService.createNetzwerkeEntry>[0]);
    await fetchAll();
    const entries = Object.entries(res as Record<string, unknown>);
    if (entries.length > 0) {
      const [newId] = entries[0];
      const refreshed = await LivingAppsService.getNetzwerke();
      const newRecord = refreshed.find(n => n.record_id === newId);
      if (newRecord) {
        setSelectedNetzwerk(newRecord);
        setCurrentStep(3);
      }
    }
  }

  async function handleGeraetCreated(fields: Record<string, unknown>) {
    const res = await LivingAppsService.createGeraeteEntry(fields as Parameters<typeof LivingAppsService.createGeraeteEntry>[0]);
    await fetchAll();
    const entries = Object.entries(res as Record<string, unknown>);
    if (entries.length > 0) {
      const [newId] = entries[0];
      setNewGeraetId(newId);
      // Find the name from fields or from the refreshed list
      const refreshed = await LivingAppsService.getGeraete();
      const newRecord = refreshed.find(g => g.record_id === newId);
      setNewGeraetName(newRecord?.fields.geraet_name ?? (fields.geraet_name as string) ?? 'Neues Gerät');
    }
    setCurrentStep(4);
  }

  async function handleVerbindungCreated(fields: Record<string, unknown>) {
    await LivingAppsService.createVerbindungenEntry(fields as Parameters<typeof LivingAppsService.createVerbindungenEntry>[0]);
    await fetchAll();
  }

  function handleFinish() {
    window.location.hash = '/geraete';
  }

  // Step content rendering
  function renderStep() {
    switch (currentStep) {
      case 1:
        return (
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-semibold">Standort auswählen</h2>
              <p className="text-sm text-muted-foreground mt-1">
                Wähle den Standort, an dem das neue Gerät eingerichtet werden soll.
              </p>
            </div>
            <EntitySelectStep
              items={standorte.map(s => ({
                id: s.record_id,
                title: s.fields.standort_name ?? '(Kein Name)',
                subtitle: [
                  [s.fields.strasse, s.fields.hausnummer].filter(Boolean).join(' '),
                  [s.fields.plz, s.fields.stadt].filter(Boolean).join(' '),
                ].filter(Boolean).join(', '),
                icon: <IconMapPin size={18} className="text-primary" />,
              }))}
              onSelect={handleStandortSelect}
              searchPlaceholder="Standort suchen..."
              emptyIcon={<IconMapPin size={32} />}
              emptyText="Noch keine Standorte vorhanden."
              createLabel="Neuen Standort anlegen"
              onCreateNew={() => setStandortDialogOpen(true)}
              createDialog={
                <StandorteDialog
                  open={standortDialogOpen}
                  onClose={() => setStandortDialogOpen(false)}
                  onSubmit={handleStandortCreated}
                />
              }
            />
          </div>
        );

      case 2:
        return (
          <div className="space-y-4">
            {/* Context: selected standort */}
            {selectedStandort && (
              <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-muted/50 border text-sm">
                <IconMapPin size={15} className="text-muted-foreground shrink-0" />
                <span className="text-muted-foreground">Standort:</span>
                <span className="font-medium truncate">{selectedStandort.fields.standort_name}</span>
                <button
                  onClick={() => setCurrentStep(1)}
                  className="ml-auto text-xs text-primary hover:underline shrink-0"
                >
                  Ändern
                </button>
              </div>
            )}
            <div>
              <h2 className="text-lg font-semibold">Netzwerk auswählen</h2>
              <p className="text-sm text-muted-foreground mt-1">
                Wähle das Netzwerk, dem das neue Gerät zugeordnet werden soll.
              </p>
            </div>
            <EntitySelectStep
              items={netzwerke.map(n => {
                const subtitle = [
                  n.fields.netzwerk_typ?.label ?? '',
                  n.fields.ip_bereich ?? '',
                ].filter(Boolean).join(' · ');
                const deviceCount = geraete.filter(g => extractRecordId(g.fields.netzwerk_ref ?? '') === n.record_id).length;
                return {
                  id: n.record_id,
                  title: n.fields.netzwerk_name ?? '(Kein Name)',
                  subtitle,
                  status: n.fields.netzwerk_status
                    ? { key: n.fields.netzwerk_status.key, label: n.fields.netzwerk_status.label }
                    : undefined,
                  stats: [{ label: 'Geräte', value: deviceCount }],
                  icon: <IconNetwork size={18} className="text-primary" />,
                };
              })}
              onSelect={handleNetzwerkSelect}
              searchPlaceholder="Netzwerk suchen..."
              emptyIcon={<IconNetwork size={32} />}
              emptyText="Noch keine Netzwerke vorhanden."
              createLabel="Neues Netzwerk anlegen"
              onCreateNew={() => setNetzwerkDialogOpen(true)}
              createDialog={
                <NetzwerkeDialog
                  open={netzwerkDialogOpen}
                  onClose={() => setNetzwerkDialogOpen(false)}
                  onSubmit={handleNetzwerkCreated}
                />
              }
            />
          </div>
        );

      case 3:
        return (
          <div className="space-y-4">
            {/* Summary card */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {selectedStandort && (
                <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-muted/50 border">
                  <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                    <IconMapPin size={17} className="text-primary" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">Standort</p>
                    <p className="font-medium text-sm truncate">{selectedStandort.fields.standort_name}</p>
                  </div>
                  <button
                    onClick={() => setCurrentStep(1)}
                    className="ml-auto text-xs text-primary hover:underline shrink-0"
                  >
                    Ändern
                  </button>
                </div>
              )}
              {selectedNetzwerk && (
                <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-muted/50 border">
                  <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                    <IconNetwork size={17} className="text-primary" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-muted-foreground">Netzwerk</p>
                    <p className="font-medium text-sm truncate">{selectedNetzwerk.fields.netzwerk_name}</p>
                  </div>
                  <button
                    onClick={() => setCurrentStep(2)}
                    className="ml-auto text-xs text-primary hover:underline shrink-0"
                  >
                    Ändern
                  </button>
                </div>
              )}
            </div>

            {/* Live device count badge */}
            {selectedNetzwerk && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <IconServer size={15} className="shrink-0" />
                <span>
                  Bereits{' '}
                  <span className="font-semibold text-foreground">{deviceCountOnNetwork}</span>{' '}
                  {deviceCountOnNetwork === 1 ? 'Gerät' : 'Geräte'} in diesem Netzwerk
                </span>
              </div>
            )}

            <div>
              <h2 className="text-lg font-semibold">Gerät anlegen</h2>
              <p className="text-sm text-muted-foreground mt-1">
                Lege das neue Gerät an. Standort und Netzwerk werden automatisch vorausgefüllt.
              </p>
            </div>

            {newGeraetId ? (
              <div className="flex flex-col items-center gap-4 py-8">
                <div className="w-14 h-14 rounded-2xl bg-green-100 flex items-center justify-center">
                  <IconCheck size={28} className="text-green-600" stroke={2.5} />
                </div>
                <div className="text-center">
                  <p className="font-semibold text-foreground">Gerät erfolgreich angelegt!</p>
                  <p className="text-sm text-muted-foreground mt-1 truncate max-w-xs">
                    {newGeraetName}
                  </p>
                </div>
                <Button onClick={() => setCurrentStep(4)} className="gap-2">
                  Weiter zu Verbindungen
                  <IconArrowRight size={16} />
                </Button>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-4 py-6">
                <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center">
                  <IconDeviceLaptop size={28} className="text-primary" />
                </div>
                <p className="text-sm text-muted-foreground text-center max-w-sm">
                  Klicke auf "Gerät anlegen", um das Formular zu öffnen.
                  Standort und Netzwerk sind bereits vorausgefüllt.
                </p>
                <Button onClick={() => setGeraetDialogOpen(true)} className="gap-2">
                  <IconPlus size={16} />
                  Gerät anlegen
                </Button>
                <GeraeteDialog
                  open={geraetDialogOpen}
                  onClose={() => setGeraetDialogOpen(false)}
                  onSubmit={handleGeraetCreated}
                  defaultValues={{
                    netzwerk_ref: selectedNetzwerk
                      ? createRecordUrl(APP_IDS.NETZWERKE, selectedNetzwerk.record_id)
                      : undefined,
                    standort_ref: selectedStandort
                      ? createRecordUrl(APP_IDS.STANDORTE, selectedStandort.record_id)
                      : undefined,
                  }}
                  netzwerkeList={netzwerke}
                  standorteList={standorte}
                />
              </div>
            )}
          </div>
        );

      case 4:
        return (
          <div className="space-y-4">
            {/* Device summary */}
            <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-green-50 border border-green-200">
              <div className="w-9 h-9 rounded-xl bg-green-100 flex items-center justify-center shrink-0">
                <IconDeviceLaptop size={17} className="text-green-600" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs text-muted-foreground">Neues Gerät</p>
                <p className="font-medium text-sm truncate">{newGeraetName}</p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-green-100 text-green-700">
                  {newDeviceConnections.length}{' '}
                  {newDeviceConnections.length === 1 ? 'Verbindung' : 'Verbindungen'}
                </span>
              </div>
            </div>

            <div>
              <h2 className="text-lg font-semibold">Verbindungen konfigurieren</h2>
              <p className="text-sm text-muted-foreground mt-1">
                Füge optional Verbindungen von oder zu diesem Gerät hinzu.
              </p>
            </div>

            {/* Existing connections list */}
            {newDeviceConnections.length > 0 ? (
              <div className="space-y-2">
                {newDeviceConnections.map(v => {
                  const isSource = extractRecordId(v.fields.quellgeraet ?? '') === newGeraetId;
                  const otherDeviceId = isSource
                    ? extractRecordId(v.fields.zielgeraet ?? '')
                    : extractRecordId(v.fields.quellgeraet ?? '');
                  const otherDevice = geraete.find(g => g.record_id === otherDeviceId);
                  return (
                    <div
                      key={v.record_id}
                      className="flex items-center gap-3 p-3 rounded-xl border bg-card overflow-hidden"
                    >
                      <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                        <IconPlugConnected size={16} className="text-primary" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-sm truncate">
                          {v.fields.verbindung_name ?? '(Kein Name)'}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">
                          {isSource ? 'zu' : 'von'}{' '}
                          {otherDevice?.fields.geraet_name ?? otherDeviceId ?? '—'}
                          {v.fields.verbindung_typ?.label ? ` · ${v.fields.verbindung_typ.label}` : ''}
                        </p>
                      </div>
                      {v.fields.verbindung_status && (
                        <StatusBadge
                          statusKey={v.fields.verbindung_status.key}
                          label={v.fields.verbindung_status.label}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <IconPlugConnected size={32} className="mx-auto mb-2 opacity-30" />
                <p className="text-sm">Noch keine Verbindungen vorhanden.</p>
              </div>
            )}

            {/* Add connection button */}
            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <Button
                variant="outline"
                onClick={() => setVerbindungDialogOpen(true)}
                className="gap-2 flex-1 sm:flex-none"
              >
                <IconPlus size={16} />
                Verbindung hinzufügen
              </Button>
              <Button onClick={handleFinish} className="gap-2 flex-1 sm:flex-none">
                <IconCheck size={16} />
                Fertigstellen
              </Button>
            </div>

            <VerbindungenDialog
              open={verbindungDialogOpen}
              onClose={() => setVerbindungDialogOpen(false)}
              onSubmit={async (fields) => {
                await handleVerbindungCreated(fields as Record<string, unknown>);
              }}
              defaultValues={
                newGeraetId
                  ? { quellgeraet: createRecordUrl(APP_IDS.GERAETE, newGeraetId) }
                  : undefined
              }
              geraeteList={geraete}
              netzwerkeList={netzwerke}
            />
          </div>
        );

      default:
        return null;
    }
  }

  return (
    <IntentWizardShell
      title="Gerät einrichten"
      subtitle="Richte ein neues Netzwerkgerät Schritt für Schritt ein."
      steps={WIZARD_STEPS}
      currentStep={currentStep}
      onStepChange={setCurrentStep}
      loading={loading}
      error={error}
      onRetry={fetchAll}
    >
      {renderStep()}
    </IntentWizardShell>
  );
}
