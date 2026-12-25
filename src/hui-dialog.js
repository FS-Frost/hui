// hui-dialog: opens a dialog from the code and waits for its answer. Optional, load it after hui.js.
// With modules, import from "./hui-dialog.module.js".

/** @param {ReturnType<typeof createHui>} hui */
function createHuiDialog({ effect, onCleanup, untracked, dialog }) {
    /**
     * Shows a dialog over the page, and waits until it is closed. The rest of the page does not respond meanwhile.
     * It also closes, without an answer, when the user presses Escape or goes to another screen of the router.
     * @template [T=unknown] - The type of the answer: openDialog<User>(...). Without it, the answer can only be compared, as in "if".
     * @param {(close: (answer?: T) => void) => Child} view - Returns the content, or a dialog() to give it classes. Call close(answer) in its buttons.
     * @returns {Promise<T | undefined>} The answer, or undefined if it was closed without one. It rejects if the view fails.
     */
    function openDialog(view) {
        return new Promise((resolve, reject) => {
            /** @type {HTMLDialogElement | null} */
            let element = null;
            let isClosed = false;
            let stop = () => {};

            /**
             * Removes the dialog, and the browser returns the focus to where it was.
             * @param {T} [answer]
             */
            function close(answer) {
                if (isClosed) return;
                isClosed = true;
                document.removeEventListener("hui-navigate", closeWithoutAnswer);
                element?.close();
                element?.remove();
                stop();
                resolve(answer);
            }

            const closeWithoutAnswer = () => close();

            // An effect owns what the view creates, so that it can be disposed. The view runs only once
            stop = effect(() => untracked(() => {
                try {
                    const content = view(close);
                    element = content instanceof HTMLDialogElement ? content : dialog(content);
                } catch (reason) {
                    isClosed = true;
                    reject(reason);
                }
            }));
            const opened = /** @type {HTMLDialogElement | null} */ (element);
            if (isClosed || !opened) return stop();

            opened.addEventListener("close", closeWithoutAnswer); // Escape
            document.addEventListener("hui-navigate", closeWithoutAnswer); // Sent by hui-router.js
            document.body.append(opened);
            opened.showModal();

            try {
                onCleanup(closeWithoutAnswer);
            } catch {
                // It was opened by an event, as usual, and not while a component was being created
            }
        });
    }

    return { openDialog };
}

{
    const page = /** @type {any} */ (globalThis);
    if (!page.hui) throw new Error("hui: load hui.js before hui-dialog.js");
    if (!page.hui.openDialog) Object.assign(page.hui, createHuiDialog(page.hui));
    page.openDialog = page.hui.openDialog; // Not var, so that a script can declare that name for itself
}
