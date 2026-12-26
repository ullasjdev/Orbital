import type { OMMJsonObject } from "satellite.js";

export type CategoryId =
  | "stations" | "navigation" | "weather" | "observation"
  | "science" | "starlink" | "oneweb" | "geo" | "other";

export type OmmRecord = OMMJsonObject;

export interface GroupResponse {
  group: string;
  records: OmmRecord[];
  /** When this server last downloaded the data from CelesTrak (ISO 8601). */
  retrievedAt: string;
  /** fresh = within the 2 h window; stale = refresh failed, older copy served. */
  status: "fresh" | "stale";
  warning?: string;
}

export interface GroupError {
  group: string;
  error: string;
  retryAfterSeconds: number;
}

export interface SatelliteMeta {
  /** Array index, shared with the propagation worker's buffers. */
  index: number;
  /** NORAD catalogue number. 1 to 9 digits, so never pad or truncate it. */
  id: number;
  name: string;
  intlDesignator: string;
  category: CategoryId;
  omm: OmmRecord;
  epochMs: number;
  retrievedAt: string;
}
