export type SocketConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'error';

export interface LiveOccupancyGenderCount {
  male: number;
  female: number;
}

export interface LiveOccupancyEvent {
  ts: number;
  siteId: string;
  siteOccupancy: number;
  zoneId?: string;
  zoneOccupancy?: number;
  genderCount?: LiveOccupancyGenderCount;
}

export interface AlertEvent {
  ts: number;
  eventId: string;
  direction?: 'entry' | 'exit' | string;
  personName?: string;
  severity?: 'low' | 'medium' | 'high' | string;
  zoneName?: string;
  zoneId?: string;
  siteName?: string;
  siteId: string;
  personId?: string;
}

export interface AlertNotification extends AlertEvent {
  read: boolean;
}
