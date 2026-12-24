// hui-dialog as an ES module: import { openDialog } from "./hui-dialog.module.js";
import "./hui.js";
import "./hui-dialog.js";

export const { openDialog } = /** @type {ReturnType<typeof createHuiDialog>} */ (/** @type {any} */ (globalThis).hui);
