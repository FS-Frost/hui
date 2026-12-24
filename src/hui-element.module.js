// hui-element as an ES module: import { defineElement } from "./hui-element.module.js";
import "./hui.js";
import "./hui-element.js";

export const { defineElement } = /** @type {ReturnType<typeof createHuiElement>} */ (/** @type {any} */ (globalThis).hui);
