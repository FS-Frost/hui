// Pieces shared by several screens
import { a, button, dialog, div, h1, h2, label, onCleanup, p, signal, span, when } from "../../src/hui.module.js";
import { openDialog } from "../../src/hui-dialog.module.js";
import { router } from "./router.js";

const LOADING_DELAY = 200; // Milliseconds

const buttonClass = "inline-block px-4 py-2 text-sm font-medium rounded-lg transition cursor-pointer disabled:opacity-50 disabled:cursor-default";
const primaryClass = `${buttonClass} bg-indigo-600 hover:bg-indigo-700 text-white`;
const secondaryClass = `${buttonClass} bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700`;

export const fieldClass = "w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500";
export const mutedClass = "text-sm text-slate-500 dark:text-slate-400";

const priceFormat = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
export const formatPrice = (price) => priceFormat.format(price);

export function primaryButton(text) {
    return button({ class: primaryClass }, text);
}

export function secondaryButton(text) {
    return button({ class: secondaryClass }, text);
}

export function primaryLink(text, url) {
    return a({ href: url, class: primaryClass }, text);
}

export function secondaryLink(text, url) {
    return a({ href: url, class: secondaryClass }, text);
}

// The heading of a screen, which is also the title of the page
export function pageTitle(text, ...actions) {
    router.setTitle(() => `${typeof text === "function" ? text() : text} · hui backoffice`);

    return div({ class: "flex flex-wrap items-center justify-between gap-3 mb-6" },
        h1({ class: "text-2xl font-bold" }, text),
        div({ class: "flex gap-2" }, ...actions)
    );
}

export function card(...children) {
    return div({ class: "p-6 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800" }, ...children);
}

export function errorMessage(getError, ...actions) {
    return when(getError, () => div({ class: "flex flex-wrap items-center justify-between gap-3 mb-4 px-4 py-3 text-sm rounded-lg text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50" },
        p({ role: "alert" }, () => getError()?.message),
        ...actions
    ));
}

// Asks before something that cannot be undone. Returns true if the user accepts
export function confirmDialog(title, text, acceptText) {
    return openDialog(close => dialog({
        "aria-labelledby": "dialog-title",
        class: "m-auto w-[calc(100%-2rem)] max-w-sm p-6 rounded-xl bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 backdrop:bg-slate-900/50"
    },
        h2({ id: "dialog-title", class: "mb-2 text-lg font-bold" }, title),
        p({ class: `${mutedClass} mb-6` }, text),
        div({ class: "flex justify-end gap-2" },
            secondaryButton("Cancel").$onClick(() => close(false)),
            button({ class: `${buttonClass} bg-rose-600 hover:bg-rose-700 text-white` }, acceptText).$onClick(() => close(true))
        )
    ));
}

// Asks before leaving a screen whose form has unsaved changes
export function confirmLeave(form) {
    router.confirmLeave(form.isDirty, () => confirmDialog("Unsaved changes", "If you leave this page, you will lose them.", "Leave"));
}

// A field of a form made with createForm(), with its error below
export function formField(form, name, text, control) {
    const errorId = `${name}-error`;
    const error = form.error(name);

    return div(
        label({ class: "block" },
            span({ class: "block mb-1 text-sm font-medium" }, text),
            control.$field(form, name).$attr("aria-describedby", () => error() ? errorId : null).$class(fieldClass)
        ),
        p({ role: "status", class: mutedClass }, () => form.isChecking(name) && "Checking…"),
        when(error, () => p({ id: errorId, class: "mt-1 text-sm text-rose-700 dark:text-rose-300" }, error))
    );
}

// Appears only if the wait is noticeable, so that fast answers do not make the page flicker
function afterDelay(view) {
    const isVisible = signal(false);
    const timer = setTimeout(() => isVisible.set(true), LOADING_DELAY);
    onCleanup(() => clearTimeout(timer));

    return when(isVisible, view);
}

function loadingMessage() {
    return afterDelay(() => p({ class: mutedClass }, "Loading…"));
}

// While the file of a screen is downloading
export function loadingBar() {
    return afterDelay(() => div({
        role: "progressbar",
        "aria-label": "Loading the screen",
        class: "fixed top-0 inset-x-0 h-1 bg-indigo-600 animate-pulse"
    }));
}

function retryMessage() {
    return p({
        role: "status",
        class: "fixed bottom-4 inset-x-4 mx-auto max-w-sm px-4 py-3 text-sm text-center rounded-lg shadow-lg bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900"
    }, "The server did not answer. Trying again…");
}

// Shows a resource: its error with a button to try again, "Loading…", or its data
export function loaded(resource, view, tryAgain = resource.reload) {
    return div(
        errorMessage(resource.error, secondaryButton("Try again").$onClick(() => resource() ? tryAgain() : resource.reload())),
        when(
            () => resource() !== undefined,
            view,
            () => when(resource.isLoading, loadingMessage)
        ),
        when(resource.isRetrying, retryMessage)
    );
}
