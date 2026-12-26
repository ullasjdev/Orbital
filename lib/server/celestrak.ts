/**
 * Server-only CelesTrak GP client.
 *
 * CelesTrak allows one download per data update (about every 2 hours), answers
 * repeats with HTTP 403 and firewalls clients that keep erroring. So:
 *  - every download is written to disk and reused for 2 hours;
 *  - concurrent requests share one upstream call;
 *  - after a failure we serve the old copy and do not retry until a cooldown ends.
 */
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { CATEGORIES } from "../categories";
import type { GroupError, GroupResponse, OmmRecord } from "../types";

const BASE_URL = process.env.CELESTRAK_BASE_URL ?? "https://celestrak.org/NORAD/elements/gp.php";
const TTL_MS = 2 * 60 * 60 * 1000;
const NETWORK_COOLDOWN_MS = 10 * 60 * 1000;

export const ALLOWED_GROUPS = new Set(CATEGORIES.map((c) => c.group));

interface CacheEntry { retrievedAt: string; records: OmmRecord[] }
interface Failure { until: number; message: string }

const memory = new Map<string, CacheEntry>();
const failures = new Map<string, Failure>();
const inflight = new Map<string, Promise<GroupResponse | GroupError>>();

const cacheDirs = () => [
  process.env.CELESTRAK_CACHE_DIR ?? path.join(/*turbopackIgnore: true*/ process.cwd(), ".cache", "celestrak"),
  path.join(os.tmpdir(), "orbital-celestrak"), // read-only deployments
];

async function readDisk<T>(name: string): Promise<T | null> {
  for (const dir of cacheDirs()) {
    try {
      return JSON.parse(await fs.readFile(path.join(/*turbopackIgnore: true*/ dir, name), "utf8")) as T;
    } catch { /* try the next location */ }
  }
  return null;
}

async function writeDisk(name: string, value: unknown) {
  for (const dir of cacheDirs()) {
    try {
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(path.join(/*turbopackIgnore: true*/ dir, name), JSON.stringify(value));
      return;
    } catch { /* try the next location */ }
  }
}

export function isValidRecord(r: unknown): r is OmmRecord {
  const o = r as Record<string, unknown>;
  return !!o && typeof o.OBJECT_NAME === "string" && typeof o.EPOCH === "string" &&
    ["NORAD_CAT_ID", "MEAN_MOTION", "ECCENTRICITY", "INCLINATION", "RA_OF_ASC_NODE",
      "ARG_OF_PERICENTER", "MEAN_ANOMALY", "BSTAR"].every((k) => o[k] !== "" && Number.isFinite(Number(o[k])));
}

async function load(group: string): Promise<GroupResponse | GroupError> {
  const cached = memory.get(group) ?? (await readDisk<CacheEntry>(`${group}.json`));
  if (cached) memory.set(group, cached);
  if (cached && Date.now() - Date.parse(cached.retrievedAt) < TTL_MS) {
    return { group, ...cached, status: "fresh" };
  }

  const failure = failures.get(group) ?? (await readDisk<Failure>(`${group}.failure.json`));
  const fallback = (f: Failure): GroupResponse | GroupError =>
    cached
      ? { group, ...cached, status: "stale", warning: f.message }
      : { group, error: f.message, retryAfterSeconds: Math.max(1, Math.ceil((f.until - Date.now()) / 1000)) };
  if (failure && failure.until > Date.now()) return fallback(failure);

  let cooldown = NETWORK_COOLDOWN_MS;
  try {
    const res = await fetch(`${BASE_URL}?GROUP=${encodeURIComponent(group)}&FORMAT=JSON`, {
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
      headers: { "User-Agent": "ORBITAL satellite explorer" },
    });
    if (!res.ok) {
      cooldown = TTL_MS; // never hammer an HTTP error
      throw new Error(`CelesTrak answered HTTP ${res.status}${res.status === 403 ? " (already downloaded since its last update, or blocked)" : ""}`);
    }
    const body: unknown = await res.json().catch(() => null);
    const records = Array.isArray(body) ? body.filter(isValidRecord) : [];
    if (!records.length) throw new Error("CelesTrak returned no usable OMM records");
    const entry = { retrievedAt: new Date().toISOString(), records };
    memory.set(group, entry);
    failures.delete(group);
    await writeDisk(`${group}.json`, entry);
    return { group, ...entry, status: "fresh" };
  } catch (err) {
    const message = err instanceof Error && err.message.startsWith("CelesTrak") ? err.message : "Could not reach CelesTrak";
    const f = { until: Date.now() + cooldown, message };
    failures.set(group, f);
    await writeDisk(`${group}.failure.json`, f);
    return fallback(f);
  }
}

export function getGroup(group: string) {
  let pending = inflight.get(group);
  if (!pending) {
    pending = load(group).finally(() => inflight.delete(group));
    inflight.set(group, pending);
  }
  return pending;
}
