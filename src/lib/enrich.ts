import type { EnrichedGeraete, EnrichedVerbindungen } from '@/types/enriched';
import type { Geraete, Netzwerke, Standorte, Verbindungen } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function resolveDisplay(url: unknown, map: Map<string, any>, ...fields: string[]): string {
  if (!url) return '';
  const id = extractRecordId(url);
  if (!id) return '';
  const r = map.get(id);
  if (!r) return '';
  return fields.map(f => String(r.fields[f] ?? '')).join(' ').trim();
}

interface GeraeteMaps {
  netzwerkeMap: Map<string, Netzwerke>;
  standorteMap: Map<string, Standorte>;
}

export function enrichGeraete(
  geraete: Geraete[],
  maps: GeraeteMaps
): EnrichedGeraete[] {
  return geraete.map(r => ({
    ...r,
    netzwerk_refName: resolveDisplay(r.fields.netzwerk_ref, maps.netzwerkeMap, 'netzwerk_name'),
    standort_refName: resolveDisplay(r.fields.standort_ref, maps.standorteMap, 'standort_name'),
  }));
}

interface VerbindungenMaps {
  geraeteMap: Map<string, Geraete>;
  netzwerkeMap: Map<string, Netzwerke>;
}

export function enrichVerbindungen(
  verbindungen: Verbindungen[],
  maps: VerbindungenMaps
): EnrichedVerbindungen[] {
  return verbindungen.map(r => ({
    ...r,
    quellgeraetName: resolveDisplay(r.fields.quellgeraet, maps.geraeteMap, 'geraet_name'),
    zielgeraetName: resolveDisplay(r.fields.zielgeraet, maps.geraeteMap, 'geraet_name'),
    netzwerk_verbindung_refName: resolveDisplay(r.fields.netzwerk_verbindung_ref, maps.netzwerkeMap, 'netzwerk_name'),
  }));
}
