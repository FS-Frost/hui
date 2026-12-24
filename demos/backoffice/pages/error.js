import { p } from "../../../src/hui.module.js";
import { card, mutedClass, pageTitle, primaryButton } from "../components.js";

// Shown if the code of a screen fails. The menu still works
export function errorPage(error, retry) {
    return [
        pageTitle("Something went wrong"),
        card(
            p({ class: `${mutedClass} mb-4` }, "This screen could not be shown."),
            primaryButton("Try again").$onClick(retry)
        )
    ];
}
