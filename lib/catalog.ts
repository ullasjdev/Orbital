/** Merge CelesTrak groups into one de-duplicated catalogue. */
import { CATEGORIES } from "./categories";
import { epochMs } from "./orbit/propagate";
import type { GroupResponse, SatelliteMeta } from "./types";

export function buildCatalog(groups: Record<string, GroupResponse | undefined>): SatelliteMeta[] {
  const seen = new Set<number>();
  const out: SatelliteMeta[] = [];
  for (const category of CATEGORIES) {
    const data = groups[category.group];
    if (!data) continue;
    for (const omm of data.records) {
      const id = Number(omm.NORAD_CAT_ID);
      if (seen.has(id)) continue;
      seen.add(id);
      out.push({
        index: out.length, id, name: omm.OBJECT_NAME.trim(), intlDesignator: omm.OBJECT_ID ?? "",
        category: category.id, omm, epochMs: epochMs(omm), retrievedAt: data.retrievedAt,
      });
    }
  }
  return out;
}

export function searchCatalog(catalog: SatelliteMeta[], query: string, limit = 60): SatelliteMeta[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const exact: SatelliteMeta[] = [], prefix: SatelliteMeta[] = [], rest: SatelliteMeta[] = [];
  for (const s of catalog) {
    const name = s.name.toLowerCase(), id = String(s.id);
    if (id === q || name === q) exact.push(s);
    else if (name.startsWith(q) || id.startsWith(q)) prefix.push(s);
    else if (name.includes(q) || s.intlDesignator.toLowerCase().includes(q)) rest.push(s);
  }
  return [...exact, ...prefix, ...rest].slice(0, limit);
}
