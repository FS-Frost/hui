// hui-forms: values, errors and saving of a form. Optional, load it after hui.js.
// With modules, import from "./hui-forms.module.js".

/** @typedef {string | false | null | undefined} FieldMessage - The message of a wrong field. Anything else means that it is right. */

/** @typedef {readonly any[] | ((...args: any[]) => any) | Date | Blob | Map<any, any> | Set<any>} WholeValue - Objects that a form keeps as they are, without fields inside. */

/**
 * The names of the fields of a form, also inside its objects: "mail", "address.city".
 * @template V
 * @typedef {0 extends 1 & V ? any : { [K in keyof V & string]: K | (V[K] extends WholeValue ? never : V[K] extends object ? `${K}.${FieldPath<V[K]>}` : never) }[keyof V & string]} FieldPath
 */

/**
 * The type of a field, from its name.
 * @template V, P
 * @typedef {P extends keyof V ? V[P] : P extends `${infer H}.${infer T}` ? H extends keyof V ? FieldValue<V[H], T> : never : never} FieldValue
 */

/**
 * The names of the fields that are lists of rows.
 * @template V
 * @typedef {{ [K in keyof V & string]: V[K] extends readonly (infer R)[] ? [R] extends [never] ? K : R extends object ? K : never : never }[keyof V & string]} ListName
 */

/**
 * The messages of an object or a row: one for each field, or an object with the ones of the fields inside.
 * @template V
 * @typedef {{ [K in keyof V]?: FieldMessage | (V[K] extends WholeValue ? never : V[K] extends object ? ObjectErrors<V[K]> : never) }} ObjectErrors
 */

/**
 * The messages of a form. In a list of rows, a message for the whole list, or an array with the messages of each row.
 * @template V
 * @typedef {{ [K in keyof V]?: FieldMessage | (V[K] extends (infer R)[] ? (ObjectErrors<R> | null | undefined)[] : V[K] extends WholeValue ? never : V[K] extends object ? ObjectErrors<V[K]> : never) }} FieldErrors
 */

/**
 * The type of the rows of a list.
 * @template L
 * @typedef {L extends (infer R)[] ? R : never} RowOf
 */

/**
 * @template V, T
 * @typedef {Object} FormOptions
 * @property {V} initial - The first value of each field.
 * @property {(values: V) => FieldErrors<V>} [validate] - Returns the message of each wrong field. It also runs when the signals it reads change.
 * @property {{ [P in FieldPath<V>]?: (value: FieldValue<V, P>, options: { signal: AbortSignal }) => FieldMessage | Promise<FieldMessage> }} [check] - Asks the server if a field is valid, when the user leaves it or saves. It is not asked again for the same value, nor for the one that was already saved. If it fails, saving is not blocked: the server must check again when saving.
 * @property {string[]} [refresh] - The names of the cached data that saving changes. After saving, it is loaded again, like refresh() of hui-data.js.
 * @property {(result: T) => void} [onSaved] - Runs after saving, with what save() returned, for example to close the form or go to another screen.
 * @property {(values: V) => T | Promise<T>} save - To reject some fields, throw an error with their messages: Object.assign(new Error("Rejected"), { fields: { mail: "Already used" } }).
 * @property {number} [timeout] - Milliseconds that saving can take. After them, saveError() has an error whose name is "TimeoutError", although the server may have saved it anyway. By default, there is no limit.
 */

/**
 * @param {ReturnType<typeof createHui> & {
 *     getInspector: () => Inspector | null,
 *     connectField: (element: UnfinishedElement, connection: FieldConnection) => void,
 *     readField: (element: UnfinishedElement, first: unknown) => unknown,
 *     refresh?: (...names: string[]) => void
 * }} hui - With refresh() only if the page also loads hui-data.js.
 */
function createHuiForms(hui) {
    const { signal, computed, effect, onCleanup, untracked, each, getInspector, readField } = hui;

    // The click on a button first takes the focus away from the field. If its error appeared at that moment,
    // it could move the button before the click ends, and the click would be lost
    let isPointerDown = false;
    let formCount = 0;
    let errorCount = 0;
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
     * If a value is a list of rows: an array of plain objects.
     * @param {unknown} value
     */
    function isRowList(value) {
        return Array.isArray(value) && value.every(isPlain);
    }

    /**
     * If a value is an object written with { }, and not a File or a Date, for example.
     * @param {unknown} value
     */
    function isPlain(value) {
        return typeof value === "object" && value !== null && Object.getPrototypeOf(value) === Object.prototype;
    }

    /**
     * If two values are the same. Arrays and rows are compared by what they contain.
     * @param {any} a
     * @param {any} b
     * @returns {boolean}
     */
    function isSame(a, b) {
        if (Object.is(a, b)) return true;
        if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((item, index) => isSame(item, b[index]));
        if (!isPlain(a) || !isPlain(b)) return false;
        const names = Object.keys(a);
        return names.length === Object.keys(b).length && names.every(name => isSame(a[name], b[name]));
    }

    /**
     * Splits the name of a field: "address.city" is the field "city" of "address", unless there is a field with that exact name.
     * @param {object} source - The object that has the field.
     * @param {string} name
     * @returns {[head: string, rest: string | null]}
     */
    function splitName(source, name) {
        const dot = Object.hasOwn(source, name) ? -1 : name.indexOf(".");
        return dot < 0 ? [name, null] : [name.slice(0, dot), name.slice(dot + 1)];
    }

    /**
     * If an object has a field, also inside its objects.
     * @param {any} source
     * @param {string} name
     * @returns {boolean}
     */
    function hasField(source, name) {
        if (!isPlain(source)) return false;
        const [head, rest] = splitName(source, name);
        return Object.hasOwn(source, head) && (rest === null || hasField(source[head], rest));
    }

    /**
     * Reads a field, also inside the objects.
     * @param {any} source
     * @param {string} name
     * @returns {any}
     */
    function readPath(source, name) {
        if (!isPlain(source)) return undefined;
        const [head, rest] = splitName(source, name);
        return rest === null ? source[head] : readPath(source[head], rest);
    }

    /**
     * A copy of an object with another value in a field. What does not change is not copied.
     * @param {any} source
     * @param {string} name
     * @param {unknown} value
     * @returns {any}
     */
    function writePath(source, name, value) {
        const [head, rest] = splitName(source ?? {}, name);
        return { ...source, [head]: rest === null ? value : writePath(source?.[head], rest, value) };
    }

    /**
     * Stops waiting for something when its time ends.
     * @template T
     * @param {() => Promise<T>} run
     * @param {number} timeout - Milliseconds. With 0, there is no limit.
     * @returns {Promise<T>}
     */
    async function limitTime(run, timeout) {
        if (timeout <= 0) return run();
        /** @type {number | undefined} */
        let timer;
        const limit = new Promise((_, reject) => {
            timer = setTimeout(() => reject(new DOMException(`There was no answer in ${timeout} ms`, "TimeoutError")), timeout);
        });
        try {
            return await /** @type {Promise<T>} */ (Promise.race([run(), limit]));
        } finally {
            clearTimeout(timer);
        }
    }

    /**
     * Keeps the values and errors of a form. The error of a field appears when the user leaves it, or when saving.
     * @template {Record<string, any>} V
     * @template T
     * @param {FormOptions<V, T>} options
     */
    function createForm({ initial, validate = () => /** @type {FieldErrors<V>} */ ({}), check = {}, save, refresh: names = [], onSaved, timeout = 0 }) {
        if (names.length > 0 && !hui.refresh) throw new Error('hui: load hui-data.js to use "refresh" in createForm()');

        /**
         * What the server said about a value. While it is asked, isPending is true.
         * @typedef {{ value: unknown, message: string | null, isPending: boolean, hasFailed: boolean, promise: Promise<void> | null }} CheckResult
         */

        /**
         * How to read and change a field, of the form or of a row. The path identifies it: "mail", "address.city" or "lines[3].price".
         * @typedef {Object} Field
         * @property {string} path
         * @property {unknown} first - Its first value, whose type it keeps.
         * @property {() => any} read
         * @property {(value: any) => void} write
         * @property {() => void} [onLeave] - Runs when the user leaves it.
         */

        const formId = ++formCount;
        const creator = {}; // Tells hui-dev.js where the form was created
        getInspector()?.created(creator);
        const saved = signal({ ...initial }); // To know if there are changes
        // Rows are replaced when they change, so each one passes its key to the next
        /** @type {WeakMap<object, number>} */
        const rowKeys = new WeakMap();
        /** @type {Map<number, Record<string, unknown>>} */
        const firstRows = new Map(); // By key, to keep the type of its fields
        let nextRowKey = 0;
        const values = signal(separateAllRows(initial));

        // The next ones are kept by the path of each field
        const visited = signal(/** @type {Record<string, boolean>} */ ({})); // Fields whose errors are shown
        const rejected = signal(/** @type {Record<string, string | null>} */ ({})); // Messages of the last save()
        const checks = signal(/** @type {Record<string, CheckResult>} */ ({}));
        /** @type {Map<string, HTMLElement>} */
        const elements = new Map();
        const errorIds = signal(/** @type {Record<string, string[]>} */ ({})); // The ID of the elements that show the error of each field

        const isSaving = signal(false);
        const saveError = signal(/** @type {any} */ (null));
        const result = signal(/** @type {T | undefined} */ (undefined));
        /** @type {Map<string, AbortController>} */
        const checkControllers = new Map();
        let resetCount = 0;

        /**
         * Copies the rows that are twice in a list, also as an earlier version of another, so that each one has its own key.
         * @param {any} value - Of any field. If nothing is repeated, it is returned as it is.
         */
        function separateRows(value) {
            if (!isRowList(value)) return value;
            const used = new Set();
            const rows = value.map((/** @type {object} */ row) => {
                const id = rowKeys.get(row) ?? row;
                if (used.has(id)) return { ...row };
                used.add(id);
                return row;
            });
            return used.size === rows.length ? value : rows;
        }

        /**
         * A copy of the values of a form, without repeated rows in its lists.
         * @param {V} source
         * @returns {V}
         */
        function separateAllRows(source) {
            return /** @type {V} */ (Object.fromEntries(Object.entries(source).map(([name, value]) => [name, separateRows(value)])));
        }

        /**
         * The keys of some rows, which stay the same while the user edits, adds and removes.
         * @param {Record<string, unknown>[]} rows
         * @returns {number[]}
         */
        function getRowKeys(rows) {
            return rows.map((row) => {
                let key = rowKeys.get(row);
                if (key === undefined) {
                    key = nextRowKey++;
                    rowKeys.set(row, key);
                    firstRows.set(key, row);
                }
                return key;
            });
        }

        /**
         * The path of a field of a row.
         * @param {string} listName
         * @param {number} key
         * @param {string} name
         */
        function getRowPath(listName, key, name) {
            return `${listName}[${key}].${name}`;
        }

        /**
         * Adds the messages of an object, and of the objects inside it.
         * @param {Record<string, string | null>} byPath
         * @param {string} prefix - The path of the object, with its dot.
         * @param {any} messages
         * @param {Record<string, unknown>} source - The object that they are about.
         */
        function addMessages(byPath, prefix, messages, source) {
            for (const [name, value] of Object.entries(source)) {
                const own = messages?.[name];
                byPath[prefix + name] = typeof own === "object" ? null : own || null;
                if (isPlain(value)) addMessages(byPath, `${prefix}${name}.`, typeof own === "object" ? own : null, /** @type {any} */ (value));
            }
        }

        /**
         * Turns messages by field and row into messages by path.
         * @param {FieldErrors<V>} messages
         * @param {V} source - The values that they are about.
         * @returns {Record<string, string | null>}
         */
        function getMessagesByPath(messages, source) {
            /** @type {Record<string, string | null>} */
            const byPath = {};
            addMessages(byPath, "", messages, source);
            for (const [name, value] of Object.entries(source)) {
                if (!isRowList(value)) continue;
                const own = /** @type {any} */ (messages)[name];
                getRowKeys(value).forEach((key, index) => addMessages(byPath, getRowPath(name, key, ""), Array.isArray(own) ? own[index] : null, value[index]));
            }
            return byPath;
        }

        /** The message of each field and row, by its path, even if it is not shown yet. */
        const errors = computed(() => {
            const byPath = getMessagesByPath(validate(values()), values());
            for (const path of Object.keys(byPath)) {
                byPath[path] ||= rejected()[path] || null;
            }
            for (const [name, { value, message }] of Object.entries(checks())) {
                if (Object.is(value, readPath(values(), name))) byPath[name] ||= message;
            }
            return byPath;
        });
        const isDirty = computed(() => Object.keys(values()).some(name => !isSame(values()[name], saved()[name])));

        /**
         * Explains a wrong field name, which would otherwise go unnoticed.
         * @param {string} name
         */
        function checkName(name) {
            if (!hasField(values.peek(), name)) {
                throw new Error(`hui: the form has no field "${name}". Add it to "initial"`);
            }
        }

        /**
         * Changes a field from the code.
         * @template {FieldPath<V>} P
         * @param {P} name - A field inside an object is "address.city".
         * @param {FieldValue<V, P>} value
         */
        function set(name, value) {
            checkName(name);
            values.update(current => writePath(current, name, separateRows(value)));
            forgetRejection(name);
        }

        /**
         * Removes the messages of the last save() from a field that has changed, from the object that contains it and from the fields inside it.
         * @param {string} path
         */
        function forgetRejection(path) {
            const isRelated = (/** @type {string} */ other) => `${other}.`.startsWith(`${path}.`) || path.startsWith(`${other}.`);
            const messages = Object.entries(rejected.peek());
            if (messages.some(([other, message]) => message && isRelated(other))) {
                rejected.set(Object.fromEntries(messages.filter(([other]) => !isRelated(other))));
            }
        }

        /**
         * Marks a field as visited: from now on, its error is shown.
         * @param {string} path
         */
        function visit(path) {
            if (!visited.peek()[path]) visited.update(current => ({ ...current, [path]: true }));
        }

        /** Marks all the fields as visited, when saving. */
        function visitAll() {
            visited.set(Object.fromEntries(Object.keys(errors.peek()).map(path => [path, true])));
        }

        // --- Fields ---

        /**
         * A field of the form.
         * @param {FieldPath<V>} name
         * @returns {Field}
         */
        function getField(name) {
            checkName(name);
            return {
                path: name,
                first: readPath({ ...initial }, name),
                read: () => readPath(values(), name),
                write: value => set(name, value),
                onLeave: () => { startCheck(name); }
            };
        }

        /**
         * The error to show for a field, or null.
         * @param {Field} field
         * @returns {() => string | null}
         */
        function createErrorReader({ path }) {
            return () => visited()[path] ? errors()[path] ?? null : null;
        }

        /**
         * Updates a field with what the user writes or chooses.
         * @param {Field} field
         * @returns {(event: Event) => void}
         */
        function createInputHandler({ first, write }) {
            return event => write(readField(/** @type {HTMLInputElement} */ (event.target), first));
        }

        /**
         * Shows the error of a field once the user leaves it.
         * @param {Field} field
         * @returns {() => void}
         */
        function createBlurHandler({ path, onLeave }) {
            return () => {
                const count = resetCount;
                afterPointer(() => {
                    if (count !== resetCount) return; // That click was on a button such as "Cancel"
                    visit(path);
                    onLeave?.();
                });
            };
        }

        /**
         * Connects the value, the changes and the error of an element with a field.
         * @param {UnfinishedElement} element
         * @param {Field} field
         */
        function connectField(element, field) {
            elements.set(field.path, element);
            hui.connectField(element, { ...field, group: `hui-form-${formId}-${field.path}` });
            const handleBlur = createBlurHandler(field);
            if (element.localName.includes("-")) {
                // The focus of a web component may be in something inside it, which does not send "blur" to it
                element.$on("focusout", (/** @type {FocusEvent} */ { relatedTarget }) => {
                    if (!element.contains(/** @type {Node | null} */ (relatedTarget))) handleBlur();
                });
            } else element.$on("blur", handleBlur);
            element.$attr("aria-invalid", () => createErrorReader(field)() ? "true" : null);

            /** @type {string[]} */
            let current = [];
            effect(() => {
                const next = createErrorReader(field)() ? errorIds()[field.path] ?? [] : [];
                if (next.length === 0 && current.length === 0) return;

                // The field may have a description of its own, such as a help text
                const own = (element.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(id => id && !current.includes(id));
                element.$attr("aria-describedby", [...own, ...next].join(" ") || null);
                current = next;
            });
        }

        /**
         * Shows the error of a field in an element, which screen readers will read with the field.
         * @param {UnfinishedElement} element
         * @param {Field} field
         */
        function connectError(element, field) {
            const { path } = field;
            const error = createErrorReader(field);
            element.id ||= `hui-error-${++errorCount}`;
            element.$attr("hidden", () => error() === null).$append(error);

            const { id } = element;
            effect(() => {
                errorIds.update(ids => ({ ...ids, [path]: [...ids[path] ?? [], id] }));
                onCleanup(() => errorIds.update(ids => ({ ...ids, [path]: ids[path].filter(other => other !== id) })));
            });
        }

        /** Focuses the first wrong field, in the order of the page. */
        function focusFirstError() {
            const [first] = [...elements]
                .filter(([path, element]) => errors.peek()[path] && element.isConnected)
                .map(([, element]) => element)
                .sort((a, b) => a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);
            const isRadio = first instanceof HTMLInputElement && first.type === "radio";
            (isRadio ? document.getElementsByName(first.name)[0] : first)?.focus();
        }

        // --- Rows ---

        /**
         * A list of rows, such as the lines of an order. Its initial value is an array of objects.
         * @template {ListName<V>} K
         * @param {K} listName
         */
        function list(listName) {
            /** @typedef {K extends keyof V ? RowOf<V[K]> : never} R */
            /** @typedef {{ key: number, index: number, row: R }} RowEntry */

            checkName(listName);
            if (!isRowList(values.peek()[listName])) {
                throw new Error(`hui: list("${listName}") needs an array of objects in "initial", such as { ${listName}: [{ name: "" }] }, or an empty one`);
            }

            /** @type {Map<number, RowEntry>} */
            let previousEntries = new Map();
            const entries = computed(() => {
                /** @type {R[]} */
                const rows = values()[listName];
                const nextEntries = getRowKeys(/** @type {any[]} */ (rows)).map((key, index) => {
                    // The same entry if nothing changed, so that only the row that changes is updated
                    const previous = previousEntries.get(key);
                    return previous?.row === rows[index] && previous.index === index ? previous : { key, index, row: rows[index] };
                });
                previousEntries = new Map(nextEntries.map(entry => [entry.key, entry]));
                return nextEntries;
            });

            /**
             * Replaces the rows.
             * @param {(rows: R[], keys: number[]) => R[]} change
             */
            function updateRows(change) {
                const rows = values.peek()[listName];
                set(listName, /** @type {any} */ (change(rows, getRowKeys(rows))));
            }

            /**
             * What the view of a row receives. It is used like the form: $field(line, "price").
             * @param {ReadonlySignal<RowEntry>} entry
             */
            function createRow(entry) {
                const { key } = entry.peek();

                /**
                 * Changes a field of the row from the code.
                 * @template {FieldPath<R>} P
                 * @param {P} name
                 * @param {FieldValue<R, P>} value
                 */
                function setInRow(name, value) {
                    checkRowName(name);
                    updateRows((rows, keys) => rows.map((row, index) => {
                        if (keys[index] !== key) return row;
                        const nextRow = writePath(row, name, value);
                        rowKeys.set(nextRow, key); // It is still the same row for the page
                        return nextRow;
                    }));
                    forgetRejection(getRowPath(listName, key, name));
                }

                /**
                 * Explains a wrong name.
                 * @param {string} name
                 */
                function checkRowName(name) {
                    if (!hasField(entry.peek().row, name)) {
                        throw new Error(`hui: the rows of "${listName}" have no field "${name}"`);
                    }
                }

                /**
                 * A field of the row.
                 * @param {FieldPath<R>} name
                 * @returns {Field}
                 */
                function getRowField(name) {
                    checkRowName(name);
                    return {
                        path: getRowPath(listName, key, name),
                        first: readPath(firstRows.get(key), name),
                        read: () => readPath(entry().row, name),
                        write: value => setInRow(name, value)
                    };
                }

                /** Removes the row. */
                function remove() {
                    updateRows((rows, keys) => rows.filter((row, index) => keys[index] !== key));
                }

                /**
                 * Moves the row to another place, with what was written in it and its errors.
                 * @param {number} index - From 0. Before the first place, it stays in the first one, and after the last place, in the last one.
                 */
                function moveTo(index) {
                    const rows = values.peek()[listName];
                    const from = getRowKeys(rows).indexOf(key);
                    const to = Math.max(0, Math.min(index, rows.length - 1));
                    if (from < 0 || from === to) return;
                    updateRows(([...nextRows]) => {
                        nextRows.splice(to, 0, ...nextRows.splice(from, 1));
                        return nextRows;
                    });
                }

                return {
                    ...createFieldMethods(getRowField),
                    set: setInRow,
                    remove,
                    moveTo,
                    values: () => entry().row,
                    index: () => entry().index
                };
            }

            /**
             * Shows an element for each row. The view runs once per row, which keeps its element when others are added or removed.
             * @param {(row: ReturnType<typeof createRow>) => Element} view
             */
            function eachRow(view) {
                return each(entries, ({ key }) => key, entry => view(createRow(entry)));
            }

            /**
             * Adds a row.
             * @param {R} row - All its fields, with their first values.
             * @param {number} [index] - Its place, from 0. By default, the end.
             */
            function add(row, index = Infinity) {
                updateRows(([...nextRows]) => {
                    nextRows.splice(Math.max(0, index), 0, { .../** @type {any} */ (row) });
                    return nextRows;
                });
            }

            return { each: eachRow, add, count: () => entries().length };
        }

        /**
         * The functions that a form and its rows share. They receive the name of a field.
         * @template N
         * @param {(name: N) => Field} findField
         */
        function createFieldMethods(findField) {
            return {
                value: (/** @type {N} */ name) => findField(name).read,
                error: (/** @type {N} */ name) => createErrorReader(findField(name)),
                onInput: (/** @type {N} */ name) => createInputHandler(findField(name)),
                onBlur: (/** @type {N} */ name) => createBlurHandler(findField(name)),
                /** Used by $field(). */
                connect: (/** @type {UnfinishedElement} */ element, /** @type {N & string} */ name) => connectField(element, findField(name)),
                /** Used by $error(). */
                connectError: (/** @type {UnfinishedElement} */ element, /** @type {N & string} */ name) => connectError(element, findField(name))
            };
        }

        /**
         * The value of a field, for $value().
         * @template {FieldPath<V>} P
         * @param {P} name
         * @returns {() => FieldValue<V, P>}
         */
        function value(name) {
            return getField(name).read;
        }

        // --- Asking the server ---

        /**
         * Asks if the current value of a field is valid, unless it is known: it is wrong, it is the saved one, or it was already asked.
         * @param {string} name
         * @returns {Promise<void> | null} Ends when there is an answer. Null if there is nothing to wait for.
         */
        function startCheck(name) {
            const ask = /** @type {Record<string, any>} */ (check)[name];
            const currentValue = readPath(values.peek(), name);
            if (!ask || isSame(currentValue, readPath(saved.peek(), name))) return null;

            const known = checks.peek()[name];
            if (known && !known.hasFailed && Object.is(known.value, currentValue)) return known.promise;
            if (errors.peek()[name]) return null;

            checkControllers.get(name)?.abort();
            const controller = new AbortController();
            checkControllers.set(name, controller);

            /** @type {CheckResult} */
            const answer = { value: currentValue, message: null, isPending: false, hasFailed: false, promise: null };
            const report = getInspector()?.requested("check", creator, { source: { [name]: currentValue } });
            controller.signal.addEventListener("abort", () => report?.finished("cancelled"));
            const promise = (async () => {
                try {
                    answer.message = await untracked(() => ask(currentValue, { signal: controller.signal })) || null;
                    report?.finished("done");
                } catch (reason) {
                    report?.finished("failed", reason);
                    if (controller.signal.aborted) return;
                    answer.hasFailed = true; // The server will decide when saving
                    const message = `hui: "${name}" could not be checked`;
                    console.warn(message, reason);
                    getInspector()?.warned(message);
                }
                if (!controller.signal.aborted) checks.update(current => ({ ...current, [name]: answer }));
            })();
            checks.update(current => ({ ...current, [name]: { ...answer, isPending: true, promise } }));
            return promise;
        }

        /**
         * True while the server is asked about a field.
         * @param {FieldPath<V>} name
         */
        function isChecking(name) {
            checkName(name);
            const current = checks()[name];
            return Boolean(current?.isPending) && Object.is(current.value, readPath(values(), name));
        }

        /** Forgets what the server said, and what it is being asked. */
        function clearChecks() {
            for (const controller of checkControllers.values()) controller.abort();
            checkControllers.clear();
            checks.set({});
        }

        // --- Saving ---

        /**
         * Saves if there are no errors; otherwise, shows them and focuses the first wrong field.
         * While it saves, calling it again is ignored.
         * @returns {Promise<boolean>} True if it was saved.
         */
        async function submit() {
            if (!await trySaving()) return false;
            hui.refresh?.(...names);
            onSaved?.(/** @type {T} */ (result.peek()));
            return true;
        }

        /**
         * Saves, and keeps the error instead of throwing it.
         * @returns {Promise<boolean>} True if it was saved.
         */
        async function trySaving() {
            if (isSaving.peek()) return false;
            visitAll();
            rejected.set({});
            saveError.set(null);

            if (Object.values(errors.peek()).some(Boolean)) {
                focusFirstError();
                return false;
            }

            const sent = values.peek();
            const count = resetCount;
            const pendingChecks = Object.keys(check).map(startCheck).filter(Boolean);
            isSaving.set(true);
            /** @type {RequestReport | undefined} */
            let report;
            try {
                if (pendingChecks.length > 0) {
                    await Promise.all(pendingChecks);
                    if (count !== resetCount) return false;
                    const isRejected = Object.entries(checks.peek()).some(([name, { value, message }]) => message && Object.is(value, readPath(sent, name)));
                    if (isRejected) {
                        focusFirstError();
                        return false;
                    }
                }

                report = getInspector()?.requested("save", creator);
                const answer = await untracked(() => limitTime(async () => save(sent), timeout));
                if (!Object.is(result.peek(), answer)) result.set(answer);
                saved.set(sent); // What was written meanwhile is still unsaved
                report?.finished("done");
                return true;
            } catch (/** @type {any} */ reason) {
                report?.finished("failed", reason);
                const messages = getMessagesByPath(reason?.fields ?? {}, sent);
                if (Object.values(messages).some(Boolean)) {
                    rejected.set(messages);
                    focusFirstError();
                } else {
                    saveError.set(reason ?? new Error("It could not be saved"));
                    // For onRequestError() of hui-data.js, which may not be loaded
                    document.dispatchEvent(new CustomEvent("hui-request-error", { detail: saveError.peek() }));
                }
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
            values.set(separateAllRows(nextValues));
            visited.set({});
            rejected.set({});
            clearChecks();
            saveError.set(null);
        }

        return {
            ...createFieldMethods(getField),
            value, set, list, isChecking, submit, reset,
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

{
    const page = /** @type {any} */ (globalThis);
    if (!page.hui) throw new Error("hui: load hui.js before hui-forms.js");
    if (!page.hui.createForm) Object.assign(page.hui, createHuiForms(page.hui));
    page.createForm = page.hui.createForm; // Not var, so that a script can declare that name for itself
}
