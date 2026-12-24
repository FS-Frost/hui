import { computed, div, form, input, label, option, select, signal, span } from "../../../src/hui.module.js";
import { action, refresh, resource } from "../../../src/hui-data.module.js";
import { getUser, isTemporary, ROLES, saveUser } from "../api.js";
import { card, errorMessage, fieldClass, loaded, pageTitle, primaryButton, secondaryLink } from "../components.js";
import { router } from "../router.js";

const NEW_USER = { name: "", mail: "", role: ROLES[0] };

function field(text, control) {
    return label(
        span(text).$class("block mb-1 text-sm font-medium"),
        control.$class(fieldClass)
    ).$class("block");
}

function userForm(user, cancelUrl) {
    const draft = signal(user);
    const save = action(saveUser);

    const setField = (name, value) => draft.update(current => ({ ...current, [name]: value }));
    const isDirty = computed(() => !save.result() && Object.keys(user).some(name => draft()[name] !== user[name]));
    router.confirmLeave(isDirty);

    async function submit() {
        if (!await save.run(draft())) return;
        refresh("users", "user");
        router.navigate(`/users/${save.result().id}`, { replace: true });
    }

    return card(
        errorMessage(save.error),
        form(
            field("Name", input().$attr("required", true).$value(() => draft().name).$onInput(e => setField("name", e.target.value))),
            field("Email", input().$type("email").$attr("required", true).$value(() => draft().mail).$onInput(e => setField("mail", e.target.value))),
            field("Role", select(ROLES.map(role => option(role).$value(role))).$value(() => draft().role).$onChange(e => setField("role", e.target.value))),
            div(
                primaryButton(() => save.isRunning() ? "Saving…" : "Save").$attr("disabled", save.isRunning),
                secondaryLink("Cancel", cancelUrl)
            ).$class("flex gap-2 pt-2")
        ).$class("space-y-4").$onSubmit(submit)
    );
}

// Creates a user, or edits the one in the address
export function userFormPage({ id }) {
    if (!id) return [pageTitle("New user"), userForm(NEW_USER, router.href("/users"))];

    // Without cache: a form must start with the current data
    const user = resource(() => id, (id, { signal }) => getUser(id, signal), { retries: 2, shouldRetry: isTemporary });
    return [pageTitle("Edit user"), loaded(user, () => userForm(user(), router.href(`/users/${id}`)))];
}
