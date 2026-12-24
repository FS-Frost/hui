// hui-data as an ES module: import { resource, action, refresh, clearCache, pagedResource, storedSignal, liveSignal } from "./hui-data.module.js";
import "./hui.js";
import "./hui-data.js";

export const { resource, action, refresh, clearCache, pagedResource, storedSignal, liveSignal } = /** @type {ReturnType<typeof createHuiData>} */ (globalThis.hui);
