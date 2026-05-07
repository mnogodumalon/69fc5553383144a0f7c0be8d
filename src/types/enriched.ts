import type { Geraete, Verbindungen } from './app';

export type EnrichedGeraete = Geraete & {
  netzwerk_refName: string;
  standort_refName: string;
};

export type EnrichedVerbindungen = Verbindungen & {
  quellgeraetName: string;
  zielgeraetName: string;
  netzwerk_verbindung_refName: string;
};
