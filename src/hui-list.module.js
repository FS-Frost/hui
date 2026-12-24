// hui-list as an ES module: import { virtualList } from "./hui-list.module.js";
import "./hui.js";
import "./hui-list.js";

export const { virtualList } = /** @type {ReturnType<typeof createHuiList>} */ (/** @type {any} */ (globalThis).hui);
