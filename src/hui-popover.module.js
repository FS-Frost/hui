// hui-popover as an ES module: import { menu, popover } from "./hui-popover.module.js";
import "./hui.js";
import "./hui-popover.js";

export const { menu, popover } = /** @type {ReturnType<typeof createHuiPopover>} */ (/** @type {any} */ (globalThis).hui);
