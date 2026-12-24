// A small system with several screens, built with hui, hui-data and hui-router. Its API is simulated in api.js.
import { a, button, div, effect, header, main, nav, newApp, p, span, strong, when } from "../hui.module.js";
import { isRetrying } from "./api.js";
import { router } from "./router.js";
import { logOut, session } from "./session.js";

const linkClass = "text-sm font-medium transition hover:text-indigo-600 dark:hover:text-indigo-400";

function navLink(text, path) {
    return a(text).$href(router.href(path)).$class(linkClass).$class(() =>
        router.isActive(path) ? "text-indigo-600 dark:text-indigo-400" : "text-slate-500 dark:text-slate-400"
    );
}

// Addresses outside the app are normal links. They cannot be relative, because the current address changes
function demosLink() {
    return a("All demos").$href(new URL("../index.html?tab=app-backoffice", import.meta.url).href).$class(`${linkClass} text-slate-500 dark:text-slate-400`);
}

function topBar() {
    return header(
        div(
            strong("hui backoffice"),
            nav(navLink("Home", "/"), navLink("Users", "/users"), demosLink()).$class("flex gap-4")
        ).$class("flex flex-wrap items-center gap-x-6 gap-y-2"),
        div(
            span(() => session()?.name).$class("text-sm font-medium"),
            button("Log out").$class(`${linkClass} cursor-pointer text-slate-500 dark:text-slate-400`).$onClick(logOut)
        ).$class("flex flex-wrap items-center gap-x-4 gap-y-2")
    ).$class("flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800");
}

function retryMessage() {
    return p("The server did not answer. Trying again…")
        .$attr("role", "status")
        .$class("fixed bottom-4 inset-x-4 mx-auto max-w-sm px-4 py-3 text-sm text-center rounded-lg shadow-lg bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900");
}

function app() {
    return div(
        when(session, topBar),
        main(router.view()).$class("max-w-4xl mx-auto px-4 sm:px-6 py-8"),
        when(isRetrying, retryMessage)
    );
}

effect(() => {
    document.title = router.path() === "/" ? "hui backoffice" : `${router.path().slice(1)} · hui backoffice`;
});

newApp(app);
