/**
 * The pure-JavaScript part of satellite.js.
 * Its package entry also re-exports WebAssembly and pthread runtimes that we do
 * not use and that stall the Turbopack build, so we import the modules directly.
 */
export { json2satrec } from "../../node_modules/satellite.js/dist/io.js";
export { propagate } from "../../node_modules/satellite.js/dist/propagation/propagate.js";
export { gstime } from "../../node_modules/satellite.js/dist/propagation/gstime.js";
export { jday } from "../../node_modules/satellite.js/dist/ext.js";
export { sunPos } from "../../node_modules/satellite.js/dist/sun.js";
export { shadowFraction } from "../../node_modules/satellite.js/dist/shadow.js";
export { degreesLat, degreesLong, eciToGeodetic, geodeticToEcf } from "../../node_modules/satellite.js/dist/transforms.js";
export type { SatRec } from "../../node_modules/satellite.js/dist/propagation/SatRec.js";
