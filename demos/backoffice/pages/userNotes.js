import { createForm } from "../../../src/hui-forms.module.js";
import { action, refresh, resource } from "../../../src/hui-data.module.js";
import { button, div, each, form, li, p, span, textarea, ul, when } from "../../../src/hui.module.js";
import { addNote, deleteNote, getNotes, isTemporary } from "../api.js";
import { card, confirmDialog, confirmLeave, errorMessage, formField, loaded, mutedClass, primaryButton } from "../components.js";
import { canEdit } from "../session.js";

function noteForm(userId) {
    const note = createForm({
        initial: { text: "" },
        validate: ({ text }) => ({ text: !text.trim() && "Write a note" }),
        save: ({ text }) => addNote(userId, text.trim())
    });
    confirmLeave(note);

    async function submit() {
        if (!await note.submit()) return;
        note.reset();
        refresh("notes");
    }

    return form({ class: "mt-6 space-y-3" },
        errorMessage(note.saveError),
        formField(note, "text", "New note", textarea()),
        primaryButton(() => note.isSaving() ? "Saving…" : "Add note").$attr("disabled", note.isSaving)
    ).$onSubmit(submit);
}

function noteItem(note, onDelete) {
    return li({ class: "flex justify-between gap-4 py-2 text-sm" },
        span(() => note().text),
        when(canEdit, () => button({
            "aria-label": () => `Delete the note: ${note().text}`,
            class: "shrink-0 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
        }, "Delete")
            .$onClick(onDelete))
    ).$animate({ enter: "appear", leave: "disappear" }); // See index.html
}

export function userNotes({ id }) {
    const notes = resource(() => id, (id, { signal }) => getNotes(id, signal), {
        cache: "notes",
        retries: 2,
        shouldRetry: isTemporary
    });

    // The note disappears at once. If the server fails, it comes back with the error
    const remove = action(deleteNote, {
        parallel: true, // Several notes can be deleted without waiting
        preview: id => notes.preview(list => list.filter(note => note.id !== id))
    });

    async function removeNote({ id, text }) {
        if (!await confirmDialog("Delete the note?", text, "Delete")) return;
        if (await remove.run(id)) refresh("notes");
    }

    return card(
        errorMessage(remove.error),
        loaded(notes, () => div(
            ul({ class: "divide-y divide-slate-200 dark:divide-slate-800" }, each(notes, note => note.id, note => noteItem(note, () => removeNote(note())))),
            p({ class: mutedClass }, () => notes().length === 0 && "There are no notes.")
        )),
        when(canEdit, () => noteForm(id))
    );
}
