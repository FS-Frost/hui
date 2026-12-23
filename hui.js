/**
 * @typedef {Object} DivProps
 * @property {(classes: string) => Div} $class
 * @property {(property: string, value: string) => Div} $style
 * @property {(...children: HTMLElement[]) => Div} $append
 *
 * @typedef {HTMLDivElement & DivProps} Div
 */

/**
 *
 * @param {...HTMLElement} [children]
 * @returns {Div}
 */
function div(...children) {
    let element = document.createElement("div");

    element.$append = (...children) => {
        for (const child of children) {
            if (Array.isArray(child)) {
                element.append(...child);
            } else {
                element.appendChild(child);
            }
        }

        return element;
    };

    element.$append(...children);

    element.$class = (value) => {
        element.classList.add(...value.split(" ").filter((x) => x.length > 0));
        return element;
    };

    element.$style = (property, value) => {
        element.style[property] = value;
        return element;
    };

    return element;
}

/**
 * @typedef {Object} HeadProps
 * @property {(classes: string) => Head} $class
 *
 * @typedef {HTMLHeadElement & HeadProps} Head
 */

/**
 *
 * @param {string} text
 * @returns {Head}
 */
function h1(text = "") {
    let element = document.createElement("h1");
    element.innerText = text;

    element.$class = (value) => {
        element.classList.add(...value.split(" ").filter((x) => x.length > 0));
        return element;
    };

    return element;
}

/**
 * @typedef {Object} ParagraphProps
 * @property {(classes: string) => Paragraph} $class
 *
 * @typedef {HTMLParagraphElement & ParagraphProps} Paragraph
 */

/**
 *
 * @param {string} text
 * @returns {Paragraph}
 */
function p(text = "") {
    let element = document.createElement("p");
    element.innerText = text;

    element.$class = (value) => {
        element.classList.add(...value.split(" ").filter((x) => x.length > 0));
        return element;
    };

    return element;
}

/**
 * @typedef {Object} AnchorProps
 * @property {(classes: string) => Anchor} $class
 * @property {(value: string) => Anchor} $href
 * @property {(value: string) => Anchor} $target
 *
 * @typedef {HTMLAnchorElement & AnchorProps} Anchor
 */

/**
 *
 * @param {string} text
 * @returns {Anchor}
 */
function a(text = "") {
    let element = document.createElement("a");
    element.innerText = text;

    element.$class = (value) => {
        element.classList.add(...value.split(" ").filter((x) => x.length > 0));
        return element;
    };

    element.$href = (value) => {
        element.href = value;
        return element;
    };

    element.$target = (value) => {
        element.target = value;
        return element;
    };

    return element;
}

/**
 * @typedef {Object} ButtonProps
 * @property {(classes: string) => Button} $class
 * @property {(handler: () => void) => Button} $onClick
 *
 * @typedef {HTMLButtonElement & ButtonProps} Button
 */

/**
 *
 * @param {string} text
 * @returns {Button}
 */
function button(text = "") {
    let element = document.createElement("button");
    element.innerText = text;

    element.$class = (value) => {
        element.classList.add(...value.split(" ").filter((x) => x.length > 0));
        return element;
    };

    element.$onClick = (handler) => {
        element.onclick = handler;
        return element;
    };

    return element;
}

/**
 * @typedef {Object} InputProps
 * @property {(classes: string) => Input} $class
 * @property {(id: string) => Input} $id
 * @property {(value: string) => Input} $value
 * @property {(value: string) => Input} $placeholder
 * @property {(value: string) => Input} $type
 * @property {(checked: boolean) => Input} $checked
 * @property {(handler: (e: Event) => void) => Input} $onInput
 * @property {(handler: (e: Event) => void) => Input} $onChange
 * @property {(handler: (e: KeyboardEvent) => void) => Input} $onKeyDown
 *
 * @typedef {HTMLInputElement & InputProps} Input
 */

/**
 *
 * @returns {Input}
 */
function input() {
    let element = document.createElement("input");

    element.$class = (value) => {
        element.classList.add(...value.split(" ").filter((x) => x.length > 0));
        return element;
    };

    element.$id = (value) => {
        element.id = value;
        return element;
    };

    element.$value = (value) => {
        element.value = value;
        return element;
    };

    element.$placeholder = (value) => {
        element.placeholder = value;
        return element;
    };

    element.$type = (value) => {
        element.type = value;
        return element;
    };

    element.$checked = (value) => {
        element.checked = Boolean(value);
        return element;
    };

    element.$onInput = (handler) => {
        element.oninput = handler;
        return element;
    };

    element.$onChange = (handler) => {
        element.onchange = handler;
        return element;
    };

    element.$onKeyDown = (handler) => {
        element.onkeydown = handler;
        return element;
    };

    return element;
}

/**
 * @typedef {Object} TableProps
 * @property {(classes: string) => Table} $class
 * @property {(...children: HTMLElement[]) => Table} $append
 *
 * @typedef {HTMLTableElement & TableProps} Table
 */

/**
 *
 * @param {...HTMLElement} [children]
 * @returns {Table}
 */
function table(...children) {
    let element = document.createElement("table");

    element.$append = (...children) => {
        for (const child of children) {
            if (Array.isArray(child)) {
                element.append(...child);
            } else {
                element.appendChild(child);
            }
        }
        return element;
    };

    element.$append(...children);

    element.$class = (value) => {
        element.classList.add(...value.split(" ").filter((x) => x.length > 0));
        return element;
    };

    return element;
}

function thead(...children) {
    let element = document.createElement("thead");
    element.$append = (...children) => {
        for (const child of children) {
            if (Array.isArray(child)) {
                element.append(...child);
            } else {
                element.appendChild(child);
            }
        }
        return element;
    };
    element.$append(...children);
    element.$class = (value) => {
        element.classList.add(...value.split(" ").filter((x) => x.length > 0));
        return element;
    };
    return element;
}

function tbody(...children) {
    let element = document.createElement("tbody");
    element.$append = (...children) => {
        for (const child of children) {
            if (Array.isArray(child)) {
                element.append(...child);
            } else {
                element.appendChild(child);
            }
        }
        return element;
    };
    element.$append(...children);
    element.$class = (value) => {
        element.classList.add(...value.split(" ").filter((x) => x.length > 0));
        return element;
    };
    return element;
}

function tr(...children) {
    let element = document.createElement("tr");
    element.$append = (...children) => {
        for (const child of children) {
            if (Array.isArray(child)) {
                element.append(...child);
            } else {
                element.appendChild(child);
            }
        }
        return element;
    };
    element.$append(...children);
    element.$class = (value) => {
        element.classList.add(...value.split(" ").filter((x) => x.length > 0));
        return element;
    };
    return element;
}

function th(text = "") {
    let element = document.createElement("th");
    element.innerText = text;
    element.$class = (value) => {
        element.classList.add(...value.split(" ").filter((x) => x.length > 0));
        return element;
    };
    return element;
}

/**
 * @typedef {Object} TableCellProps
 * @property {(classes: string) => TableCell} $class
 * @property {(...children: (HTMLElement|string|number)[]) => TableCell} $append
 * @property {(columns: number) => TableCell} $colSpan
 *
 * @typedef {HTMLTableCellElement & TableCellProps} TableCell
 */

/**
 * @param {...(HTMLElement|string|number)} [children]
 * @returns {TableCell}
 */
function td(...children) {
    let element = document.createElement("td");

    element.$append = (...children) => {
        for (const child of children) {
            if (Array.isArray(child)) {
                element.append(...child);
            } else if (child instanceof HTMLElement) {
                element.appendChild(child);
            } else if (child !== undefined && child !== null) {
                element.appendChild(document.createTextNode(child.toString()));
            }
        }
        return element;
    };

    element.$append(...children);

    element.$class = (value) => {
        element.classList.add(...value.split(" ").filter((x) => x.length > 0));
        return element;
    };

    element.$colSpan = (value) => {
        element.colSpan = value;
        return element;
    };

    return element;
}

/**
 * @typedef {Object} LabelProps
 * @property {(classes: string) => Label} $class
 * @property {(inputId: string) => Label} $for
 *
 * @typedef {HTMLLabelElement & LabelProps} Label
 */

/**
 * @param {string} text
 * @returns {Label}
 */
function label(text = "") {
    let element = document.createElement("label");
    element.innerText = text;
    element.$class = (value) => {
        element.classList.add(...value.split(" ").filter((x) => x.length > 0));
        return element;
    };
    element.$for = (value) => {
        element.htmlFor = value;
        return element;
    };
    return element;
}

/**
 * @typedef {Object} SpanProps
 * @property {(classes: string) => Span} $class
 * @property {(...children: HTMLElement[]) => Span} $append
 *
 * @typedef {HTMLSpanElement & SpanProps} Span
 */

/**
 * @param {string|HTMLElement} [content]
 * @returns {Span}
 */
function span(content = "") {
    let element = document.createElement("span");
    if (content instanceof HTMLElement) {
        element.appendChild(content);
    } else {
        element.innerText = content;
    }

    element.$append = (...children) => {
        for (const child of children) {
            if (Array.isArray(child)) {
                element.append(...child);
            } else {
                element.appendChild(child);
            }
        }
        return element;
    };

    element.$class = (value) => {
        element.classList.add(...value.split(" ").filter((x) => x.length > 0));
        return element;
    };

    return element;
}


/**
 * @typedef {Object} DialogProps
 * @property {(classes: string) => Dialog} $class
 * @property {(id: string) => Dialog} $id
 * @property {(...children: HTMLElement[]) => Dialog} $append
 *
 * @typedef {HTMLDialogElement & DialogProps} Dialog
 */

/**
 * @param {...HTMLElement} [children]
 * @returns {Dialog}
 */
function dialog(...children) {
    let element = document.createElement("dialog");

    element.$append = (...children) => {
        for (const child of children) {
            if (Array.isArray(child)) {
                element.append(...child);
            } else {
                element.appendChild(child);
            }
        }
        return element;
    };

    element.$append(...children);

    element.$class = (value) => {
        element.classList.add(...value.split(" ").filter((x) => x.length > 0));
        return element;
    };

    element.$id = (value) => {
        element.id = value;
        return element;
    };

    return element;
}


let apps = [];

/**
 * Creates a new HUI application.
 * @param {() => HTMLElement} component - The root component function.
 * @param {string} selector - The CSS selector for the root element. Defaults to "#app".
 */
function newApp(component, selector = "#app") {
    // Check if an app is already registered for this selector to avoid duplicates
    const existingApp = apps.find(a => a.selector === selector);
    if (existingApp) {
        existingApp.component = component;
    } else {
        apps.push({ component, selector });
    }
    render();
}

/**
 * Remembers the focused input of an app, so it can be focused again after its DOM is rebuilt.
 * Only inputs are tracked: restoring a button could leave the focus on a different action.
 * @param {Element} root
 * @returns {(() => void) | null} Restores the focus, or null if there is nothing to restore.
 */
function captureFocus(root) {
    const active = document.activeElement;
    if (!(active instanceof HTMLInputElement) || !root.contains(active)) return null;

    const { id, type, selectionStart, selectionEnd, selectionDirection } = active;

    // Position of the input inside the root, used when it has no id
    const path = [];
    for (let node = active; node !== root; node = node.parentElement) {
        path.unshift(Array.prototype.indexOf.call(node.parentElement.children, node));
    }

    return () => {
        const target = id
            ? document.getElementById(id)
            : path.reduce((node, index) => node?.children[index], root);

        if (!(target instanceof HTMLInputElement) || target.type !== type || !root.contains(target)) return;

        target.focus({ preventScroll: true });

        // Types such as "number" or "email" do not expose the cursor position
        if (selectionStart !== null) {
            target.setSelectionRange(selectionStart, selectionEnd, selectionDirection);
        }
    };
}

/**
 * Re-renders all registered HUI applications, keeping the focus and cursor of the active input.
 */
function render() {
    for (const app of apps) {
        const root = document.querySelector(app.selector);
        if (root == null) {
            console.warn(`HUI Warning: Root element "${app.selector}" not found`);
            continue;
        }

        const restoreFocus = captureFocus(root);
        root.innerHTML = "";
        root.appendChild(app.component());
        restoreFocus?.();
    }
}

