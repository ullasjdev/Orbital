/** Fast-changing hover state and label DOM nodes, kept apart from the app store. */
import { create } from "zustand";

export const useHover = create<{ hover: { id: number; x: number; y: number } | null }>(() => ({ hover: null }));

export const labelNodes = new Map<number, HTMLElement>();
export const controlsApi: { resetView?: () => void } = {};
