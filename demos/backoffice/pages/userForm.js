import { createForm } from "../../../src/hui-forms.module.js";
import { refresh, resource } from "../../../src/hui-data.module.js";
import { div, form, input, option, select } from "../../../src/hui.module.js";
import { checkMail, getUser, isTemporary, ROLES, saveUser } from "../api.js";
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
    const user = createForm({
        initial,
        validate,
        check: { mail: (mail, { signal }) => checkMail(mail, signal) },
        save: saveUser
    });
    const goTo = router.navigateFromHere();
    confirmLeave(user);

    async function submit() {
        if (!await user.submit()) return;
        refresh("users", "user");
        goTo(`/users/${user.result().id}`, { replace: true });
    }

    return card(
        errorMessage(user.saveError),
        form({ class: "space-y-4", novalidate: true },
            formField(user, "name", "Name", input()),
            formField(user, "mail", "Email", input({ type: "email" })),
            formField(user, "role", "Role", select(ROLES.map(role => option(role).$value(role)))),
            div({ class: "flex gap-2 pt-2" },
                primaryButton(() => user.isSaving() ? "Saving…" : "Save").$attr("disabled", user.isSaving),
                secondaryLink("Cancel", cancelUrl)
            )
        ).$onSubmit(submit) // The form shows its own messages
    );
}

// Creates a user, or edits the one in the address
export function userFormPage({ id }) {
    if (!id) return [pageTitle("New user"), userForm(NEW_USER, router.href("/users"))];

    // Without cache: a form must start with the current data
    const user = resource(() => id, (id, { signal }) => getUser(id, signal), { retries: 2, shouldRetry: isTemporary });
    return [pageTitle("Edit user"), loaded(user, () => userForm(user(), router.href(`/users/${id}`)))];
}
