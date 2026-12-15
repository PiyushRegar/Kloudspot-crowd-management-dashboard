export interface SiteZone {
  zoneId: string;
  name: string;
  securityLevel: string;
}

export interface Site {
  siteId: string;
  name: string;
  city: string;
  country: string;
  timezone: string;
  zones: SiteZone[];
}
