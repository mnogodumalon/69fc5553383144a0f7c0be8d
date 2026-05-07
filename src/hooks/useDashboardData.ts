import { useState, useEffect, useMemo, useCallback } from 'react';
import type { Standorte, Netzwerke, Geraete, Verbindungen } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';

export function useDashboardData() {
  const [standorte, setStandorte] = useState<Standorte[]>([]);
  const [netzwerke, setNetzwerke] = useState<Netzwerke[]>([]);
  const [geraete, setGeraete] = useState<Geraete[]>([]);
  const [verbindungen, setVerbindungen] = useState<Verbindungen[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchAll = useCallback(async () => {
    setError(null);
    try {
      const [standorteData, netzwerkeData, geraeteData, verbindungenData] = await Promise.all([
        LivingAppsService.getStandorte(),
        LivingAppsService.getNetzwerke(),
        LivingAppsService.getGeraete(),
        LivingAppsService.getVerbindungen(),
      ]);
      setStandorte(standorteData);
      setNetzwerke(netzwerkeData);
      setGeraete(geraeteData);
      setVerbindungen(verbindungenData);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Fehler beim Laden der Daten'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // Silent background refresh (no loading state change → no flicker)
  useEffect(() => {
    async function silentRefresh() {
      try {
        const [standorteData, netzwerkeData, geraeteData, verbindungenData] = await Promise.all([
          LivingAppsService.getStandorte(),
          LivingAppsService.getNetzwerke(),
          LivingAppsService.getGeraete(),
          LivingAppsService.getVerbindungen(),
        ]);
        setStandorte(standorteData);
        setNetzwerke(netzwerkeData);
        setGeraete(geraeteData);
        setVerbindungen(verbindungenData);
      } catch {
        // silently ignore — stale data is better than no data
      }
    }
    function handleRefresh() { void silentRefresh(); }
    window.addEventListener('dashboard-refresh', handleRefresh);
    return () => window.removeEventListener('dashboard-refresh', handleRefresh);
  }, []);

  const standorteMap = useMemo(() => {
    const m = new Map<string, Standorte>();
    standorte.forEach(r => m.set(r.record_id, r));
    return m;
  }, [standorte]);

  const netzwerkeMap = useMemo(() => {
    const m = new Map<string, Netzwerke>();
    netzwerke.forEach(r => m.set(r.record_id, r));
    return m;
  }, [netzwerke]);

  const geraeteMap = useMemo(() => {
    const m = new Map<string, Geraete>();
    geraete.forEach(r => m.set(r.record_id, r));
    return m;
  }, [geraete]);

  return { standorte, setStandorte, netzwerke, setNetzwerke, geraete, setGeraete, verbindungen, setVerbindungen, loading, error, fetchAll, standorteMap, netzwerkeMap, geraeteMap };
}