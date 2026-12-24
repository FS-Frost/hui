// hui-forms: values, errors and saving of a form. Optional, load it after hui.js.
// With modules, import from "./hui-forms.module.js".

/**
 * @template V
 * @typedef {{ [K in keyof V]?: string | false | null | undefined }} FieldErrors
 */

/**
 * @template V, T
 * @typedef {Object} FormOptions
 * @property {V} initial - The first value of each field.
 * @property {(values: V) => FieldErrors<V>} [validate] - Returns the message of each wrong field. It also runs when the signals it reads change.
 * @property {(values: V) => T | Promise<T>} save - To reject some fields, throw an error with their messages: Object.assign(new Error("Rejected"), { fields: { mail: "Already used" } }).
 */

/** @param {ReturnType<typeof createHui>} hui */
function createHuiForms({ signal, computed, untracked }) {
    // The click on a button first takes the focus away from the field. If its error appeared at that moment,
    // it could move the button before the click ends, and the click would be lost
    let isPointerDown = false;
    document.addEventListener("pointerdown", () => { isPointerDown = true; }, true);
    for (const event of ["pointerup", "pointercancel"]) {
        document.addEventListener(event, () => { isPointerDown = false; }, true);
    }

    /**
     * Runs something now or, if a click is in progress, once it ends.
     * @param {() => void} run
     */
    function afterPointer(run) {
        if (!isPointerDown) return run();
        const controller = new AbortController();
        const finish = () => {
            controller.abort();
            setTimeout(run); // The click comes right after
        };
        for (const event of ["pointerup", "pointercancel"]) {
            document.addEventListener(event, finish, { signal: controller.signal });
        }
    }

    /**
     * Keeps the values and errors of a form. The error of a field appears when the user leaves it, or when saving.
     * @template {Record<string, any>} V
     * @template T
     * @param {FormOptions<V, T>} options
     */
    function createForm({ initial, validate = () => /** @type {FieldErrors<V>} */ ({}), save }) {
        const saved = signal({ ...initial }); // To know if there are changes
        const values = signal({ ...initial });
        const visited = signal(/** @type {Partial<Record<keyof V, boolean>>} */ ({})); // Fields whose errors are shown
        const rejected = signal(/** @type {FieldErrors<V>} */ ({})); // Messages of the last save()
        const isSaving = signal(false);
        const saveError = signal(/** @type {any} */ (null));
        const result = signal(/** @type {T | undefined} */ (undefined));
        /** @type {Map<string, HTMLElement>} */
        const elements = new Map(); // The element of each field
        let resetCount = 0;

        const errors = computed(() => {
            /** @type {FieldErrors<V>} */
            const current = validate(values());
            const all = Object.keys(values()).map(name => [name, current[name] || rejected()[name] || null]);
            return /** @type {Record<keyof V, string | null>} */ (Object.fromEntries(all));
        });
        const isDirty = computed(() => Object.keys(values()).some(name => !Object.is(values()[name], saved()[name])));

        /**
         * Explains a wrong field name, which would otherwise go unnoticed.
         * @param {keyof V} name
         */
        function checkName(name) {
            if (!Object.hasOwn(values.peek(), name)) {
                throw new Error(`hui: the form has no field "${String(name)}". Add it to "initial"`);
            }
        }

        /**
         * Changes a field from the code.
         * @template {keyof V} K
         * @param {K} name
         * @param {V[K]} value
         */
        function set(name, value) {
            checkName(name);
            values.update(current => ({ ...current, [name]: value }));
            if (rejected.peek()[name]) rejected.update(/** @returns {FieldErrors<V>} */ current => ({ ...current, [name]: null }));
        }

        /**
         * Marks a field as visited: from now on, its error is shown.
         * @param {keyof V} name
         */
        function visit(name) {
            if (!visited.peek()[name]) visited.update(current => ({ ...current, [name]: true }));
        }

        /** Marks all the fields as visited, when saving. */
        function visitAll() {
            visited.set(/** @type {any} */ (Object.fromEntries(Object.keys(values.peek()).map(name => [name, true]))));
        }

        /**
         * The value of a field, for $value().
         * @template {keyof V} K
         * @param {K} name
         * @returns {() => V[K]}
         */
        function value(name) {
            checkName(name);
            return () => values()[name];
        }

        /**
         * The error to show for a field, or null.
         * @param {keyof V} name
         * @returns {() => string | null}
         */
        function error(name) {
            checkName(name);
            return () => visited()[name] ? errors()[name] : null;
        }

        /**
         * Updates a field with what the user writes, for $onInput(). A field that starts with a number or a boolean keeps its type.
         * @param {keyof V} name
         */
        function onInput(name) {
            checkName(name);
            return (/** @type {Event} */ event) => {
                const target = /** @type {HTMLInputElement} */ (event.target);
                const first = initial[name];
                if (typeof first === "boolean") set(name, /** @type {any} */ (target.checked));
                else if (typeof first === "number") set(name, /** @type {any} */ (target.value === "" ? null : Number(target.value)));
                else set(name, /** @type {any} */ (target.value));
            };
        }

        /**
         * Shows the error of a field from now on, for $on("blur").
         * @param {keyof V} name
         */
        function onBlur(name) {
            checkName(name);
            return () => {
                const count = resetCount;
                afterPointer(() => {
                    if (count === resetCount) visit(name); // Otherwise, that click was on a button such as "Cancel"
                });
            };
        }

        /**
         * Used by $field(): connects the value, the changes and the error of an element with a field.
         * @param {UnfinishedElement} element - An input, textarea or select of hui.
         * @param {keyof V & string} name
         */
        function connect(element, name) {
            checkName(name);
            elements.set(name, element);

            if (typeof initial[name] === "boolean") element.$checked(value(name));
            else element.$value(value(name));

            const isSelect = element instanceof HTMLSelectElement;
            element[isSelect ? "$onChange" : "$onInput"](onInput(name));
            element.$on("blur", onBlur(name));
            element.$attr("aria-invalid", () => error(name)() ? "true" : null);
        }

        /** Focuses the first wrong field, in the order of the page. */
        function focusFirstError() {
            const wrong = [...elements]
                .filter(([name, element]) => errors.peek()[name] && element.isConnected)
                .map(([, element]) => element)
                .sort((a, b) => a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);
            wrong[0]?.focus();
        }

        /**
         * Saves if there are no errors; otherwise, shows them and focuses the first wrong field.
         * While it saves, calling it again is ignored.
         * @returns {Promise<boolean>} True if it was saved.
         */
        async function submit() {
            if (isSaving.peek()) return false;
            visitAll();
            rejected.set({});
            saveError.set(null);

            if (Object.values(errors.peek()).some(Boolean)) {
                focusFirstError();
                return false;
            }

            const sent = values.peek();
            isSaving.set(true);
            try {
                const answer = await untracked(async () => save(sent));
                if (!Object.is(result.peek(), answer)) result.set(answer);
                saved.set(sent); // What was written meanwhile is still unsaved
                return true;
            } catch (reason) {
                const hasKnownField = Object.keys(reason?.fields ?? {}).some(name => Object.hasOwn(sent, name));
                if (hasKnownField) {
                    rejected.set(reason.fields);
                    focusFirstError();
                } else saveError.set(reason ?? new Error("It could not be saved"));
                return false;
            } finally {
                isSaving.set(false);
            }
        }

        /**
         * Goes back to the first values, or to others, without errors.
         * @param {V} [nextValues]
         */
        function reset(nextValues = initial) {
            resetCount++;
            saved.set({ ...nextValues });
            values.set({ ...nextValues });
            visited.set({});
            rejected.set({});
            saveError.set(null);
        }

        return {
            value, error, onInput, onBlur, set, submit, reset, connect,
            values: () => values(),
            /** True if something is not saved: router.confirmLeave(form.isDirty). */
            isDirty: () => isDirty(),
            isSaving: () => isSaving(),
            /** The error of the last save, if it does not belong to a field. */
            saveError: () => saveError(),
            /** What the last save returned. */
            result: () => result()
        };
    }

    return { createForm };
}

if (!globalThis.hui) throw new Error("hui: load hui.js before hui-forms.js");
if (!globalThis.hui.createForm) Object.assign(globalThis.hui, createHuiForms(globalThis.hui));

/** @type {ReturnType<typeof createHuiForms>["createForm"]} */
globalThis.createForm = globalThis.hui.createForm;
