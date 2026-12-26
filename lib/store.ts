import { create } from "zustand";
import { buildCatalog } from "./catalog";
import { CATEGORIES } from "./categories";
import { liveClock, reanchor, simTime, type ClockState } from "./clock";
import type { CategoryId, GroupError, GroupResponse, SatelliteMeta } from "./types";

export interface GroupState { loading: boolean; data?: GroupResponse; error?: string }

interface AppState {
  groups: Record<string, GroupState>;
  catalog: SatelliteMeta[];
  enabled: Record<CategoryId, boolean>;
  selectedId: number | null;
  follow: boolean;
  clock: ClockState;
  load: (group: string) => Promise<void>;
  toggle: (id: CategoryId) => void;
  select: (id: number | null) => void;
  setFollow: (follow: boolean) => void;
  setSpeed: (speed: number) => void;
  togglePause: () => void;
  goLive: () => void;
  seek: (ms: number) => void;
}

export const useStore = create<AppState>((set, get) => ({
  groups: {},
  catalog: [],
  enabled: Object.fromEntries(CATEGORIES.map((c) => [c.id, c.defaultOn])) as Record<CategoryId, boolean>,
  selectedId: null,
  follow: false,
  clock: liveClock(),

  load: async (group) => {
    const previous = get().groups[group];
    if (previous?.loading) return;
    set((s) => ({ groups: { ...s.groups, [group]: { ...previous, loading: true } } }));
    let next: GroupState;
    try {
      const res = await fetch(`/api/satellites?group=${group}`);
      const body = (await res.json()) as GroupResponse | GroupError;
      next = "error" in body ? { loading: false, data: previous?.data, error: body.error } : { loading: false, data: body };
    } catch {
      next = { loading: false, data: previous?.data, error: "Could not reach the ORBITAL server" };
    }
    set((s) => {
      const groups = { ...s.groups, [group]: next };
      const changed = next.data?.retrievedAt !== previous?.data?.retrievedAt;
      if (!changed) return { groups };
      return { groups, catalog: buildCatalog(Object.fromEntries(Object.entries(groups).map(([k, v]) => [k, v.data]))) };
    });
  },

  toggle: (id) => set((s) => ({ enabled: { ...s.enabled, [id]: !s.enabled[id] } })),
  select: (selectedId) => set({ selectedId, follow: selectedId !== null }),
  setFollow: (follow) => set({ follow }),
  setSpeed: (speed) => set((s) => ({ clock: reanchor(s.clock, { speed, paused: false }) })),
  togglePause: () => set((s) => ({ clock: reanchor(s.clock, { paused: !s.clock.paused }) })),
  goLive: () => set({ clock: liveClock() }),
  seek: (ms) => set((s) => ({ clock: reanchor(s.clock, { anchorSim: ms }) })),
}));

export const now = () => simTime(useStore.getState().clock);
