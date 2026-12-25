// hui as an ES module: import { div, newApp, signal } from "./hui.module.js";
import "./hui.js";

export const {
    signal, computed, effect, onCleanup, untracked, flushUpdates, each, when, newApp,
    tag, guard, listen, mediaSignal,
    div, header, nav, main, section, aside, footer, ul, ol,
    li, pre, code, strong, span, h1, h2, h3, h4,
    p, a, img, button, form, label, input, textarea, select,
    option, table, thead, tbody, tr, th, td, dialog,
    fieldset, legend, details, summary, article, figure, figcaption, small, em, hr, br, caption, tfoot
} = /** @type {ReturnType<typeof createHui>} */ (/** @type {any} */ (globalThis).hui);
