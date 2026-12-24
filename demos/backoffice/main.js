// A small system with several screens, built with hui and its optional files. Its API is simulated in api.js.
import { a, button, div, header, main, nav, newApp, span, strong, when } from "../../src/hui.module.js";
import { onRequestError, setRequestDefaults } from "../../src/hui-data.module.js";
import { isSessionError, isTemporary } from "./api.js";
import { loadingBar } from "./components.js";
import { devModeButton } from "./devModeButton.js";
import { router } from "./router.js";
import { logOut, session } from "./session.js";

const linkClass = "text-sm font-medium transition hover:text-indigo-600 dark:hover:text-indigo-400";

function navLink(text, path) {
    const color = () => router.isActive(path) ? "text-indigo-600 dark:text-indigo-400" : "text-slate-500 dark:text-slate-400";
    return a({ href: router.href(path), class: [linkClass, color] }, text);
}

// Addresses outside the app are normal links. They cannot be relative, because the current address changes
function demosLink() {
    return a({
        href: new URL("../../index.html?tab=app-backoffice", import.meta.url).href,
        class: `${linkClass} text-slate-500 dark:text-slate-400`
    }, "All demos");
}

function topBar() {
    return header({ class: "flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800" },
        div({ class: "flex flex-wrap items-center gap-x-6 gap-y-2" },
            strong("hui backoffice"),
            nav({ class: "flex flex-wrap gap-x-4 gap-y-2" }, navLink("Home", "/"), navLink("Users", "/users"), navLink("Orders", "/orders"), navLink("Activity", "/activity"), demosLink())
        ),
        div({ class: "flex flex-wrap items-center gap-x-4 gap-y-2" },
            devModeButton(linkClass),
            span({ class: "text-sm font-medium" }, () => session()?.name),
            button({ class: `${linkClass} cursor-pointer text-slate-500 dark:text-slate-400` }, "Log out").$onClick(() => logOut())
        )
    );
}

function app() {
    return div(
        when(router.isLoading, loadingBar),
        when(session, topBar),
        main({ class: "max-w-4xl mx-auto px-4 sm:px-6 py-8" }, router.view())
    );
}

// The simulated API fails sometimes. What is saved is never sent again on its own
setRequestDefaults({ retries: 2, shouldRetry: isTemporary });

// Any request can find out that the session has ended. After logging in, the user comes back to the same screen
onRequestError((error) => {
    if (isSessionError(error)) logOut("Your session has ended. Log in to continue where you were.");
});

newApp(app);
