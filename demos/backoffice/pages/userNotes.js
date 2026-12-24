import { createForm } from "../../../src/hui-forms.module.js";
import { refresh, resource } from "../../../src/hui-data.module.js";
import { div, each, form, li, p, textarea, ul, when } from "../../../src/hui.module.js";
import { addNote, getNotes, isTemporary } from "../api.js";
import { card, errorMessage, formField, loaded, mutedClass, primaryButton } from "../components.js";
import { router } from "../router.js";
import { canEdit } from "../session.js";

function noteForm(userId) {
    const note = createForm({
        initial: { text: "" },
        validate: ({ text }) => ({ text: !text.trim() && "Write a note" }),
        save: ({ text }) => addNote(userId, text.trim())
    });
    router.confirmLeave(note.isDirty);

    async function submit() {
        if (!await note.submit()) return;
        note.reset();
        refresh("notes");
    }

    return form(
        errorMessage(note.saveError),
        formField(note, "text", "New note", textarea()),
        primaryButton(() => note.isSaving() ? "Saving…" : "Add note").$attr("disabled", note.isSaving)
    ).$class("mt-6 space-y-3").$onSubmit(submit);
}

export function userNotes({ id }) {
    const notes = resource(() => id, (id, { signal }) => getNotes(id, signal), {
        cache: "notes",
        retries: 2,
        shouldRetry: isTemporary
    });

    return card(
        loaded(notes, () => div(
            ul(each(notes, note => note.id, note => li(() => note().text))).$class("space-y-2 list-disc pl-5 text-sm"),
            p(() => notes().length === 0 && "There are no notes.").$class(mutedClass)
        )),
        when(canEdit, () => noteForm(id))
    );
}
