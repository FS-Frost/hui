// Pieces shared by several screens
import { a, button, dialog, div, h1, h2, label, onCleanup, p, signal, span, when } from "../../src/hui.module.js";
import { whenLoaded } from "../../src/hui-data.module.js";
import { openDialog } from "../../src/hui-dialog.module.js";
import { menu, popover } from "../../src/hui-popover.module.js";
import { router } from "./router.js";

const LOADING_DELAY = 200; // Milliseconds

const buttonClass = "inline-block px-4 py-2 text-sm font-medium rounded-lg transition cursor-pointer disabled:opacity-50 disabled:cursor-default";
const primaryClass = `${buttonClass} bg-indigo-600 hover:bg-indigo-700 text-white`;
const secondaryClass = `${buttonClass} bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700`;

export const fieldClass = "w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500";
export const mutedClass = "text-sm text-slate-500 dark:text-slate-400";

const priceFormat = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
export const formatPrice = (price) => priceFormat.format(price);

// They accept the same as the builder that they wrap: primaryButton({ disabled: true }, "Save")
export const primaryButton = (...content) => button({ class: primaryClass }, ...content);
export const secondaryButton = (...content) => button({ class: secondaryClass }, ...content);
export const primaryLink = (...content) => a({ class: primaryClass }, ...content);
export const secondaryLink = (...content) => a({ class: secondaryClass }, ...content);

// The heading of a screen, which is also the title of the page
export function pageTitle(text, ...actions) {
    router.setTitle(() => `${typeof text === "function" ? text() : text} · hui backoffice`);

    return div({ class: "flex flex-wrap items-center justify-between gap-3 mb-6" },
        h1({ class: "text-2xl font-bold" }, text),
        div({ class: "flex gap-2" }, ...actions)
    );
}

export const card = (...content) => div({ class: "p-6 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800" }, ...content);

// The error of a field, of a row or of a whole list. It is hidden while there is none
export const fieldError = (form, name) => p({ class: "mt-1 text-sm text-rose-700 dark:text-rose-300" }).$error(form, name);

export function errorMessage(getError, ...actions) {
    return when(getError, error => div({ class: "flex flex-wrap items-center justify-between gap-3 mb-4 px-4 py-3 text-sm rounded-lg text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50" },
        p({ role: "alert" }, error.message),
        ...actions
    ));
}

// What opens next to a button. Its margin is the distance to it
const floatingClass = "m-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 shadow-lg";
const itemClass = "block w-full px-4 py-2 text-sm text-left cursor-pointer focus:outline-none focus:bg-slate-100 dark:focus:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800";

export const menuItem = (...content) => button({ class: itemClass }, ...content);

export function actionsMenu(opener, ...items) {
    return menu(opener, () => div({ class: `${floatingClass} min-w-48 py-1` }, ...items.map(item => item())), { align: "end" });
}

export const panel = (opener, view) => popover(opener, close => div({ class: `${floatingClass} p-4` }, view(close)), { align: "end" });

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
    return div(
        label({ class: "block" },
            span({ class: "block mb-1 text-sm font-medium" }, text),
            control.$field(form, name).$class(fieldClass)
        ),
        p({ role: "status", class: mutedClass }, () => form.isChecking(name) && "Checking…"),
        fieldError(form, name)
    );
}

// Appears only if the wait is noticeable, so that fast answers do not make the page flicker
function afterDelay(view) {
    const isVisible = signal(false);
    const timer = setTimeout(() => isVisible.set(true), LOADING_DELAY);
    onCleanup(() => clearTimeout(timer));

    return when(isVisible, view);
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
export function loaded(resource, view) {
    return div(whenLoaded(resource, view, {
        delay: LOADING_DELAY,
        loading: () => p({ class: mutedClass }, "Loading…"),
        error: (error, retry) => errorMessage(() => error, secondaryButton("Try again").$onClick(retry)),
        retrying: retryMessage
    }));
}
