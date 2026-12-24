import { a, div, each, input, li, p, span, ul, when } from "../../../src/hui.module.js";
import { resource } from "../../../src/hui-data.module.js";
import { isTemporary, searchUsers } from "../api.js";
import { fieldClass, loaded, mutedClass, pageTitle, primaryLink } from "../components.js";
import { router } from "../router.js";
import { canEdit } from "../session.js";

function userRow(user) {
    return li(
        a({
            href: () => router.href(`/users/${user().id}`),
            class: "flex justify-between gap-4 px-4 py-3 transition hover:bg-slate-50 dark:hover:bg-slate-800"
        },
            span({ class: "font-medium" }, () => user().name),
            span({ class: mutedClass }, () => user().role)
        )
    );
}

export function usersPage() {
    // The search lives in the address: it can be shared, and Back returns to it
    const search = () => router.query().q ?? "";
    const users = resource(search, (text, { signal }) => searchUsers(text, signal), {
        cache: "users",
        delay: 300, // Milliseconds without typing before searching
        keepPrevious: true,
        keepFresh: true, // Shows the changes of others when coming back to the tab
        refreshEvery: 60_000,
        timeout: 10_000,
        retries: 2,
        shouldRetry: isTemporary
    });

    return [
        pageTitle("Users", when(canEdit, () => primaryLink("New user", router.href("/users/new")))),
        input({
            type: "search",
            placeholder: "Search by name or email",
            "aria-label": "Search users",
            class: `${fieldClass} mb-4`
        })
            .$value(search)
            .$onInput(e => router.setQuery({ q: e.target.value })),
        loaded(users, () => div({ class: () => users.isLoading() ? "opacity-60" : "" },
            ul({ class: "bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800 overflow-hidden" }, each(users, user => user.id, userRow)),
            p({ class: `${mutedClass} mt-3` }, () => users().length === 0 && "No users found.")
        ))
    ];
}
