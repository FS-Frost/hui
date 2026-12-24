// hui-router as an ES module: import { createRouter, lazy } from "./hui-router.module.js";
import "./hui.js";
import "./hui-router.js";

export const { createRouter, lazy } = /** @type {ReturnType<typeof createHuiRouter>} */ (/** @type {any} */ (globalThis).hui);
