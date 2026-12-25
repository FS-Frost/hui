import { menuItem } from "./components.js";
import "../devMode.js";

// Shows or hides the panel of hui-dev.js, which explains what changes in the page
export function devModeItem() {
    const { buttonText, toggle } = globalThis.devMode;
    return menuItem({
        title: "A panel lists each signal that changes, and a box marks what it updates. It reloads the page."
    }, buttonText).$onClick(toggle);
}
