import { div, p } from "../../../src/hui.module.js";
import { card, mutedClass, pageTitle, primaryButton, secondaryButton } from "../components.js";
import { logIn } from "../session.js";

// After logging in, canEnter() in router.js goes to the address that was requested
export function loginPage() {
    return div({ class: "max-w-md mx-auto" },
        pageTitle("Log in"),
        card(
            p({ class: `${mutedClass} mb-4` }, "This is a demo without passwords. Choose who you are:"),
            div({ class: "flex flex-wrap gap-2" },
                primaryButton("Admin").$onClick(() => logIn({ name: "Admin", role: "admin" })),
                secondaryButton("Guest (read only)").$onClick(() => logIn({ name: "Guest", role: "guest" }))
            )
        )
    );
}
