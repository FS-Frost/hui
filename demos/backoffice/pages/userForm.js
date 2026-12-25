import { createForm } from "../../../src/hui-forms.module.js";
import { resource } from "../../../src/hui-data.module.js";
import { div, form, input, option, select } from "../../../src/hui.module.js";
import { checkMail, getUser, ROLES, saveUser } from "../api.js";
import { card, confirmLeave, errorMessage, formField, loaded, pageTitle, primaryButton, secondaryLink } from "../components.js";
import { router } from "../router.js";

const NEW_USER = { name: "", mail: "", role: ROLES[0] };

function validate({ name, mail }) {
    return {
        name: !name.trim() && "Write a name",
        mail: !/^\S+@\S+\.\S+$/.test(mail) && "Write a valid email"
    };
}

function userForm(initial, cancelUrl) {
    const goTo = router.navigateFromHere();
    const user = createForm({
        initial,
        validate,
        check: { mail: (mail, { signal }) => checkMail(mail, signal) },
        save: saveUser,
        refresh: ["users", "user"],
        onSaved: ({ id }) => goTo(`/users/${id}`, { replace: true })
    });
    confirmLeave(user);

    return card(
        errorMessage(user.saveError),
        form({ class: "space-y-4" },
            formField(user, "name", "Name", input()),
            formField(user, "mail", "Email", input({ type: "email" })),
            formField(user, "role", "Role", select(ROLES.map(role => option({ value: role }, role)))),
            div({ class: "flex gap-2 pt-2" },
                primaryButton({ disabled: user.isSaving }, () => user.isSaving() ? "Saving…" : "Save"),
                secondaryLink({ href: cancelUrl }, "Cancel")
            )
        ).$form(user)
    );
}

// Creates a user, or edits the one in the address
export function userFormPage({ id }) {
    if (!id) return [pageTitle("New user"), userForm(NEW_USER, router.href("/users"))];

    // Without cache: a form must start with the current data
    const user = resource(() => id, (id, { signal }) => getUser(id, signal));
    return [pageTitle("Edit user"), loaded(user, () => userForm(user(), router.href(`/users/${id}`)))];
}
