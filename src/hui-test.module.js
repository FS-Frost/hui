// hui-test as an ES module: import { mountTest } from "./hui-test.module.js";
import "./hui.js";
import "./hui-test.js";

export const { mountTest } = /** @type {ReturnType<typeof createHuiTest>} */ (/** @type {any} */ (globalThis).hui);
