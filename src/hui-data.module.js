// hui-data as an ES module: import { resource, action, refresh, clearCache, pagedResource, storedSignal, liveSignal, whenLoaded, onRequestError } from "./hui-data.module.js";
import "./hui.js";
import "./hui-data.js";

export const { resource, action, refresh, clearCache, pagedResource, storedSignal, liveSignal, whenLoaded, onRequestError } = /** @type {ReturnType<typeof createHuiData>} */ (/** @type {any} */ (globalThis).hui);
