import type { CategoryId } from "./types";

export interface Category {
  id: CategoryId;
  label: string;
  /** CelesTrak GP group name. */
  group: string;
  color: string;
  defaultOn: boolean;
}

/** Listed in priority order: an object in several groups takes the first one. */
export const CATEGORIES: Category[] = [
  { id: "stations", label: "Space stations", group: "stations", color: "#ffffff", defaultOn: true },
  { id: "navigation", label: "Navigation", group: "gnss", color: "#ffb454", defaultOn: true },
  { id: "weather", label: "Weather", group: "weather", color: "#5ad1ff", defaultOn: true },
  { id: "observation", label: "Earth observation", group: "resource", color: "#6ee7a0", defaultOn: true },
  { id: "science", label: "Science", group: "science", color: "#c59bff", defaultOn: true },
  { id: "starlink", label: "Starlink", group: "starlink", color: "#7c93c9", defaultOn: true },
  { id: "oneweb", label: "OneWeb", group: "oneweb", color: "#ff7fa8", defaultOn: false },
  { id: "geo", label: "Geostationary", group: "geo", color: "#ffe66d", defaultOn: true },
  { id: "other", label: "All other active", group: "active", color: "#8b98a9", defaultOn: false },
];

export const categoryById = (id: CategoryId) => CATEGORIES.find((c) => c.id === id)!;

/** Well-known objects, matched by catalogue number against the live data. */
export const FEATURED: { id: number; label: string; about: string }[] = [
  { id: 25544, label: "ISS", about: "International Space Station, crewed continuously since 2000." },
  { id: 48274, label: "Tiangong", about: "Core module of China's Tiangong space station." },
  { id: 20580, label: "Hubble", about: "NASA/ESA Hubble Space Telescope, launched 1990." },
  { id: 25994, label: "Terra", about: "NASA Earth-observing satellite, launched 1999." },
  { id: 27424, label: "Aqua", about: "NASA satellite studying the water cycle, launched 2002." },
  { id: 49260, label: "Landsat 9", about: "NASA/USGS land-imaging satellite, launched 2021." },
  { id: 33591, label: "NOAA 19", about: "NOAA polar-orbiting weather satellite, launched 2009 and retired in 2025." },
  { id: 43013, label: "NOAA 20", about: "NOAA polar-orbiting weather satellite, launched 2017." },
  { id: 41866, label: "GOES 16", about: "NOAA geostationary weather satellite, launched 2016." },
];
