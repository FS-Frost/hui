import { a, div, nav, p, when } from "../../../src/hui.module.js";
import { resource } from "../../../src/hui-data.module.js";
import { getUser, isTemporary } from "../api.js";
import { card, loaded, mutedClass, pageTitle, primaryLink, secondaryLink } from "../components.js";
import { router } from "../router.js";
import { canEdit } from "../session.js";

// The layout and the details use the same data. As they share the name of the cache, it is requested once
function userResource(id) {
    return resource(() => id, (id, { signal }) => getUser(id, signal), {
        cache: "user",
        retries: 2,
        shouldRetry: isTemporary
    });
}

function tab(text, path) {
    const isActive = () => router.isActive(path, { exact: true });

    const color = () => isActive()
        ? "border-indigo-600 text-indigo-600 dark:text-indigo-400"
        : "border-transparent text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400";

    return a({
        href: router.href(path),
        "aria-current": () => isActive() ? "page" : null,
        class: () => `px-1 pb-2 text-sm font-medium border-b-2 transition ${color()}`
    }, text);
}

// What the tabs of a user share. It is not created again when the tab changes
export function userLayout({ id }, view) {
    const user = userResource(id);

    return [
        pageTitle(
            () => user()?.name ?? `User ${id}`,
            secondaryLink("All users", router.href("/users")),
            when(() => user() && canEdit(), () => primaryLink("Edit", router.href(`/users/${id}/edit`)))
        ),
        nav({
            "aria-label": "Sections of the user",
            class: "flex gap-6 mb-6 border-b border-slate-200 dark:border-slate-800"
        }, tab("Details", `/users/${id}`), tab("Notes", `/users/${id}/notes`)),
        div(view)
    ];
}

export function userDetails({ id }) {
    const user = userResource(id);

    return loaded(user, () => card(
        p({ class: "mb-1" }, () => user().mail),
        p({ class: mutedClass }, () => user().role)
    ));
}
