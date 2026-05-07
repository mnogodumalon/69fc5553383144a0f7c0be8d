// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
export type GeoLocation = { lat: number; long: number; info?: string };

export interface Standorte {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    standort_name?: string;
    standort_beschreibung?: string;
    strasse?: string;
    hausnummer?: string;
    plz?: string;
    stadt?: string;
    land?: string;
    geo?: GeoLocation; // { lat, long, info }
  };
}

export interface Netzwerke {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    netzwerk_name?: string;
    netzwerk_beschreibung?: string;
    netzwerk_typ?: LookupValue;
    ip_bereich?: string;
    vlan_id?: number;
    netzwerk_status?: LookupValue;
    verantwortlich_vorname?: string;
    verantwortlich_nachname?: string;
    verantwortlich_email?: string;
  };
}

export interface Geraete {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    geraet_name?: string;
    geraet_typ?: LookupValue;
    hersteller?: string;
    modell?: string;
    seriennummer?: string;
    ip_adresse?: string;
    mac_adresse?: string;
    betriebssystem?: string;
    geraet_status?: LookupValue;
    installationsdatum?: string; // Format: YYYY-MM-DD oder ISO String
    netzwerk_ref?: string; // applookup -> URL zu 'Netzwerke' Record
    standort_ref?: string; // applookup -> URL zu 'Standorte' Record
    geraet_beschreibung?: string;
  };
}

export interface Verbindungen {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    verbindung_name?: string;
    verbindung_typ?: LookupValue;
    bandbreite?: string;
    protokoll?: string;
    verbindung_status?: LookupValue;
    quellgeraet?: string; // applookup -> URL zu 'Geraete' Record
    zielgeraet?: string; // applookup -> URL zu 'Geraete' Record
    netzwerk_verbindung_ref?: string; // applookup -> URL zu 'Netzwerke' Record
    verbindung_beschreibung?: string;
  };
}

export const APP_IDS = {
  STANDORTE: '69fc551f7760e5e8a5460856',
  NETZWERKE: '69fc552a1e8f8cc050352819',
  GERAETE: '69fc552c5fc2de4d51b038df',
  VERBINDUNGEN: '69fc552da337ff645a04970b',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  'netzwerke': {
    netzwerk_typ: [{ key: "lan", label: "LAN" }, { key: "wan", label: "WAN" }, { key: "wlan", label: "WLAN" }, { key: "vpn", label: "VPN" }, { key: "man", label: "MAN" }, { key: "san", label: "SAN" }, { key: "sonstiges", label: "Sonstiges" }],
    netzwerk_status: [{ key: "aktiv", label: "Aktiv" }, { key: "inaktiv", label: "Inaktiv" }, { key: "geplant", label: "Geplant" }],
  },
  'geraete': {
    geraet_typ: [{ key: "router", label: "Router" }, { key: "switch", label: "Switch" }, { key: "server", label: "Server" }, { key: "firewall", label: "Firewall" }, { key: "access_point", label: "Access Point" }, { key: "load_balancer", label: "Load Balancer" }, { key: "drucker", label: "Drucker" }, { key: "sonstiges", label: "Sonstiges" }],
    geraet_status: [{ key: "aktiv", label: "Aktiv" }, { key: "inaktiv", label: "Inaktiv" }, { key: "wartung", label: "Wartung" }],
  },
  'verbindungen': {
    verbindung_typ: [{ key: "ethernet_kupfer", label: "Ethernet (Kupfer)" }, { key: "glasfaser", label: "Glasfaser" }, { key: "wlan", label: "WLAN" }, { key: "vpn_tunnel", label: "VPN-Tunnel" }, { key: "seriell", label: "Seriell" }, { key: "sonstiges", label: "Sonstiges" }],
    verbindung_status: [{ key: "aktiv", label: "Aktiv" }, { key: "inaktiv", label: "Inaktiv" }, { key: "gestoert", label: "Gestört" }],
  },
};

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'standorte': {
    'standort_name': 'string/text',
    'standort_beschreibung': 'string/textarea',
    'strasse': 'string/text',
    'hausnummer': 'string/text',
    'plz': 'string/text',
    'stadt': 'string/text',
    'land': 'string/text',
    'geo': 'geo',
  },
  'netzwerke': {
    'netzwerk_name': 'string/text',
    'netzwerk_beschreibung': 'string/textarea',
    'netzwerk_typ': 'lookup/select',
    'ip_bereich': 'string/text',
    'vlan_id': 'number',
    'netzwerk_status': 'lookup/radio',
    'verantwortlich_vorname': 'string/text',
    'verantwortlich_nachname': 'string/text',
    'verantwortlich_email': 'string/email',
  },
  'geraete': {
    'geraet_name': 'string/text',
    'geraet_typ': 'lookup/select',
    'hersteller': 'string/text',
    'modell': 'string/text',
    'seriennummer': 'string/text',
    'ip_adresse': 'string/text',
    'mac_adresse': 'string/text',
    'betriebssystem': 'string/text',
    'geraet_status': 'lookup/radio',
    'installationsdatum': 'date/date',
    'netzwerk_ref': 'applookup/select',
    'standort_ref': 'applookup/select',
    'geraet_beschreibung': 'string/textarea',
  },
  'verbindungen': {
    'verbindung_name': 'string/text',
    'verbindung_typ': 'lookup/select',
    'bandbreite': 'string/text',
    'protokoll': 'string/text',
    'verbindung_status': 'lookup/radio',
    'quellgeraet': 'applookup/select',
    'zielgeraet': 'applookup/select',
    'netzwerk_verbindung_ref': 'applookup/select',
    'verbindung_beschreibung': 'string/textarea',
  },
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | LookupValue | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | LookupValue[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateStandorte = StripLookup<Standorte['fields']>;
export type CreateNetzwerke = StripLookup<Netzwerke['fields']>;
export type CreateGeraete = StripLookup<Geraete['fields']>;
export type CreateVerbindungen = StripLookup<Verbindungen['fields']>;