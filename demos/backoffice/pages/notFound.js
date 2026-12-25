import { p } from "../../../src/hui.module.js";
import { card, mutedClass, pageTitle, primaryLink } from "../components.js";
import { router } from "../router.js";

export function notFoundPage({ path }) {
    return [
        pageTitle("Page not found"),
        card(
            p({ class: `${mutedClass} mb-4` }, `There is no screen at ${path}.`),
            primaryLink({ href: router.href("/") }, "Go home")
        )
    ];
}
