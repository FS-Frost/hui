import { button } from "../../src/hui.module.js";
import "../devMode.js";

// Shows or hides the panel of hui-dev.js, which explains what changes in the page
export function devModeButton(linkClass) {
    const { buttonText, toggle } = globalThis.devMode;
    return button({
        title: "A panel lists each signal that changes, and a box marks what it updates. It reloads the page.",
        class: `${linkClass} cursor-pointer text-slate-500 dark:text-slate-400`
    }, buttonText).$onClick(toggle);
}
