import { a, div, each, fieldset, input, label, legend, li, listen, p, span, ul, when } from "../../../src/hui.module.js";
import { resource } from "../../../src/hui-data.module.js";
import { ROLES, searchUsers } from "../api.js";
import { fieldClass, loaded, mutedClass, pageTitle, panel, primaryLink, secondaryButton } from "../components.js";
import { router } from "../router.js";
import { canEdit } from "../session.js";

function userRow(user) {
    return li(
        a({
            href: () => router.href(`/users/${user.id()}`),
            class: "flex justify-between gap-4 px-4 py-3 transition hover:bg-slate-50 dark:hover:bg-slate-800"
        },
            span({ class: "font-medium" }, user.name),
            span({ class: mutedClass }, user.role)
        )
    );
}

function roleOption(roles, role) {
    return label({ class: "flex items-center gap-2 text-sm cursor-pointer" },
        input({ type: "checkbox" })
            .$checked(() => roles().includes(role))
            .$onChange(({ target }) => roles.update(list => target.checked ? [...list, role] : list.filter(other => other !== role))),
        role
    );
}

function roleFilter(roles) {
    const text = () => roles().length > 0 ? `Roles (${roles().length})` : "Roles";

    return panel(secondaryButton({ class: "shrink-0" }, text), close => [
        fieldset({ class: "space-y-2 mb-4" },
            legend({ class: "mb-2 text-sm font-medium" }, "Show only"),
            ROLES.map(role => roleOption(roles, role))
        ),
        div({ class: "flex gap-2" },
            secondaryButton("Clear").$onClick(() => roles.set([])),
            secondaryButton("Done").$onClick(close)
        )
    ]);
}

// The key "/" goes to the search, as in many sites, unless the user is writing or in a dialog or menu
function focusWithSlash(field) {
    listen(document, "keydown", (event) => {
        if (event.key !== "/" || event.target.closest("input, textarea, select, dialog, [popover]")) return;
        event.preventDefault(); // Or it would be written in the field
        field.focus();
    });
    return field;
}

export function usersPage() {
    // The filters live in the address: they can be shared, and Back returns to them
    const search = router.querySignal("q", "");
    const roles = router.querySignal("role", []);
    const users = resource(() => ({ text: search(), roles: roles() }), (filters, { signal }) => searchUsers(filters, signal), {
        cache: "users",
        delay: 300, // Milliseconds without typing before searching
        keepPrevious: true,
        keepFresh: true, // Shows the changes of others when coming back to the tab
        refreshEvery: 60_000,
        timeout: 10_000
    });

    return [
        pageTitle("Users", when(canEdit, () => primaryLink({ href: router.href("/users/new") }, "New user"))),
        div({ class: "flex gap-2 mb-4" },
            focusWithSlash(input({
                type: "search",
                placeholder: "Search by name or email (press /)",
                "aria-label": "Search users",
                class: fieldClass
            })
                .$bind(search)),
            roleFilter(roles)
        ),
        loaded(users, () => div({ class: () => users.isLoading() ? "opacity-60" : "" },
            ul({ class: "bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800 overflow-hidden" }, each(users, "id", userRow)),
            p({ class: `${mutedClass} mt-3` }, () => users().length === 0 && "No users found.")
        ))
    ];
}
