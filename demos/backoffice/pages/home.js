import { p, signal, when } from "../../../src/hui.module.js";
import { endSession } from "../api.js";
import { card, mutedClass, pageTitle, primaryLink, secondaryButton } from "../components.js";
import { router } from "../router.js";
import { session } from "../session.js";

// Lets the visitors see what the app does when the session ends: see onRequestError() in main.js
function sessionCard() {
    const hasEnded = signal(false);
    const end = () => {
        endSession();
        hasEnded.set(true);
    };

    return card(
        p({ class: `${mutedClass} mb-4` }, "See what happens if the session ends in the server while the app is open."),
        secondaryButton("End the session").$onClick(end),
        when(hasEnded, () => p({ role: "status", class: `${mutedClass} mt-4` }, "The server will reject the next request. Open Users to see it."))
    ).$class("mt-6");
}

export function homePage() {
    return [
        pageTitle(() => `Hello, ${session().name}`),
        card(
            p({ class: `${mutedClass} mb-4` }, "Open a user, reload the page or share its address: you come back to the same screen."),
            primaryLink({ href: router.href("/users") }, "See the users")
        ),
        sessionCard()
    ];
}
