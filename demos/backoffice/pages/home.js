import { p } from "../../../src/hui.module.js";
import { card, mutedClass, pageTitle, primaryLink } from "../components.js";
import { router } from "../router.js";
import { session } from "../session.js";

export function homePage() {
    return [
        pageTitle(() => `Hello, ${session().name}`),
        card(
            p({ class: `${mutedClass} mb-4` }, "Open a user, reload the page or share its address: you come back to the same screen."),
            primaryLink("See the users", router.href("/users"))
        )
    ];
}
