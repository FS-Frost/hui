import { p, when } from "../../../src/hui.module.js";
import { resource } from "../../../src/hui-data.module.js";
import { getUser, isTemporary } from "../api.js";
import { card, loaded, mutedClass, pageTitle, primaryLink, secondaryLink } from "../components.js";
import { router } from "../router.js";
import { canEdit } from "../session.js";

export function userPage({ id }) {
    const user = resource(() => id, (id, { signal }) => getUser(id, signal), {
        cache: "user",
        retries: 2,
        shouldRetry: isTemporary
    });

    return [
        pageTitle(
            () => user()?.name ?? `User ${id}`,
            secondaryLink("All users", router.href("/users")),
            when(() => user() && canEdit(), () => primaryLink("Edit", router.href(`/users/${id}/edit`)))
        ),
        loaded(user, () => card(
            p(() => user().mail).$class("mb-1"),
            p(() => user().role).$class(mutedClass)
        ))
    ];
}
