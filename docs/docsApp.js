// ---------------------------------------------------------------------------
// Example state and handlers: the page shows this same code next to its result
// ---------------------------------------------------------------------------

const count = signal(0);

function counter() {
    return div(
        h1("hui counter"),
        p("Current count: ", count),
        button("+ Add 1").$onClick(() => count.update(n => n + 1))
    );
}

const price = signal(100);
const total = computed(() => price() * 1.19);

const seconds = signal(0);

function clock() {
    const timer = setInterval(() => seconds.update(n => n + 1), 1000);
    onCleanup(() => clearInterval(timer));

    return p("Open for ", seconds, " seconds");
}

const isClockVisible = signal(false);

const saves = signal(0);

const memberName = signal("");

const role = signal("design");
const notes = signal("");
const sentMessage = signal("");

defineElement("like-button", { likes: 0, label: "Like" }, ({ likes, label }, host) =>
    button({ class: "px-3 py-1.5 rounded-lg bg-rose-600 text-white" }, label, " · ", likes).$onClick(() => {
        likes.update(n => n + 1);
        host.dispatchEvent(new Event("change"));
    })
);

const isUrgent = signal(false);
const isLocked = signal(false);

const lastAction = signal("none");
const sizes = signal({ small: true, large: false });

function actionButton(text) {
    return button({ class: "px-3 py-1.5 text-left rounded-md hover:bg-slate-100 dark:hover:bg-slate-700 focus:bg-slate-100 dark:focus:bg-slate-700" }, text)
        .$onClick(() => lastAction.set(text));
}

function sizeFilter(name) {
    return label({ class: "flex gap-2" },
        input({ type: "checkbox" })
            .$checked(() => sizes()[name])
            .$onChange(event => sizes.change(draft => { draft[name] = event.target.checked; })),
        name
    );
}

const pressedKey = signal("none");

function keyboardStatus() {
    const isNarrow = mediaSignal("(max-width: 640px)");
    listen(window, "keydown", event => pressedKey.set(event.key));

    return p("Last key: ", pressedKey, ". The window is ", () => isNarrow() ? "narrow" : "wide");
}

const isListening = signal(false);

// The example of web components. Without a connection, their elements stay empty
const LIBRARY = "https://cdn.jsdelivr.net/npm/@awesome.me/webawesome@3.16.0/dist-cdn/components";
for (const file of ["rating/rating.js", "color-picker/color-picker.js"]) import(`${LIBRARY}/${file}`).catch(console.warn);
const stars = signal(3);
const color = signal("#4f46e5");

const clicks = signal(0);

function clicker() {
    return button({ class: "px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-lg shadow-sm" }, "Clicked ", clicks, " times")
        .$onClick(() => clicks.update(n => n + 1));
}

const items = signal([
    { id: 1, title: "Write the docs" },
    { id: 2, title: "Build them with hui" },
    { id: 3, title: "Ship it" }
]);

function removeItem(id) {
    items.update(list => list.filter(item => item.id !== id));
}

const members = ["Alice", "Bob", "Carol"];
const query = signal("");
const matches = computed(() => members.filter(name => name.toLowerCase().includes(query().toLowerCase())));

const deletions = signal(0);

function openModal() {
    document.getElementById("confirm-dialog").showModal();
}

function closeModal() {
    document.getElementById("confirm-dialog").close();
}

function deleteConfirmed() {
    closeModal();
    deletions.update(n => n + 1);
}

const lastAnswer = signal("none");

async function askToDelete() {
    const answer = await openDialog(close => dialog({
        "aria-label": "Delete the report",
        class: "m-auto rounded-xl p-6 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 backdrop:bg-slate-900/50"
    },
        p({ class: "mb-4" }, "Delete the report?"),
        button({ class: "mr-2 px-3 py-1.5" }, "Cancel").$onClick(() => close("cancel")),
        button({ class: "px-3 py-1.5 rounded-lg bg-rose-600 text-white" }, "Delete").$onClick(() => close("delete"))
    ));

    lastAnswer.set(answer ?? "closed with Escape");
}

const isActive = signal(false);

const radius = signal(20);

const reading = signal({ celsius: 21 });

const tasks = signal([{ id: 1 }, { id: 2 }, { id: 3 }]);

function addTask() {
    tasks.update(list => [...list, { id: Math.max(0, ...list.map(({ id }) => id)) + 1 }]);
}

function removeTask(id) {
    tasks.update(list => list.filter(task => task.id !== id));
}

// Stands in for fetch() in these examples
function loadUser(id) {
    return new Promise(resolve => setTimeout(() => resolve({ name: `User ${id}` }), 600));
}

const userId = signal(1);
const user = resource(userId, loadUser);

const saveUser = action(() => new Promise(resolve => setTimeout(() => resolve("Saved"), 1000)));

// Stands in for a server that you can break
const isServerBroken = signal(false);

async function loadTeam() {
    await new Promise(resolve => setTimeout(resolve, 600));
    if (isServerBroken()) throw new Error("The server did not answer");
    return ["Ana", "Bruno"];
}

const team = resource(() => "all", loadTeam);

const slowReport = resource(() => "report", (id, { signal }) => new Promise(() => {}), { timeout: 3000 });

const upload = action((file, { signal }) => new Promise(resolve => setTimeout(() => resolve(`${file} uploaded`), 4000)), { cancelable: true });

const failures = signal([]);
onRequestError(error => failures.update(list => [error.message, ...list].slice(0, 3)));
const failingSave = action(async () => { throw new Error("Your session has ended"); });

const contact = createForm({
    initial: { name: "", mail: "" },
    validate: ({ name, mail }) => ({
        name: !name && "Write your name",
        mail: !mail.includes("@") && "Write a valid email"
    }),
    save: values => new Promise(resolve => setTimeout(() => resolve(`Hello, ${values.name}`), 600))
});

const order = createForm({
    initial: { size: "m", mail: "", lines: [{ product: "", amount: 1 }] },
    validate: ({ lines }) => ({
        lines: lines.length === 0 ? "Add a line" : lines.map(({ product }) => ({ product: !product && "Write a product" }))
    }),
    // Stands in for a server that knows which emails are taken
    check: { mail: mail => new Promise(resolve => setTimeout(() => resolve(mail === "ana@example.com" && "Already used"), 600)) },
    save: values => values
});
const orderLines = order.list("lines");

function orderLine(line) {
    return div({ class: "flex flex-wrap gap-2 mb-2" },
        input({ "aria-label": "Product", class: "w-32 px-2 py-1 border rounded-lg bg-transparent" }).$field(line, "product"),
        input({ type: "number", "aria-label": "Amount", class: "w-20 px-2 py-1 border rounded-lg bg-transparent" }).$field(line, "amount"),
        button({ type: "button" }, "Up").$onClick(() => line.moveTo(line.index() - 1)),
        button({ type: "button" }, "Remove").$onClick(line.remove),
        span({ class: "text-rose-600 dark:text-rose-400" }).$error(line, "product")
    );
}

const plan = signal("free");

function planOption(value, text) {
    return label({ class: "mr-4" }, input({ type: "radio", value }).$bind(plan), " ", text);
}

function sizeOption(value, text) {
    return label({ class: "mr-4" }, input({ type: "radio", value }).$field(order, "size"), " ", text);
}

function primaryButton(...content) {
    return button({ class: "px-3 py-1.5 rounded-lg bg-indigo-600 text-white disabled:opacity-50" }, ...content);
}

function loadPage(source, { cursor = 1 }) {
    const items = Array.from({ length: 20 }, (_, index) => ({ id: cursor + index }));
    return new Promise(resolve => setTimeout(() => resolve({ items, next: cursor < 81 ? cursor + 20 : null }), 500));
}

const results = pagedResource(() => "all", loadPage);

const visits = storedSignal("hui_docs_visits", 0);

const likes = resource(() => "likes", async () => 10);
const like = action(
    () => new Promise((resolve, reject) => setTimeout(() => reject(new Error("The server failed")), 1000)),
    { preview: () => likes.preview(total => total + 1) }
);

const rows = Array.from({ length: 20000 }, (_, index) => ({ id: index + 1 }));

const isConnected = signal(false);

// Stands in for a connection that sends a temperature every second
function connect(set) {
    const timer = setInterval(() => set((20 + Math.random() * 5).toFixed(1)), 1000);
    return () => clearInterval(timer);
}

const message = lazy(() => import("../src/hui.module.js"), "p");
const isOpen = signal(false);

function field(text, name, control) {
    return label({ class: "block mb-2" },
        text,
        control.$field(contact, name).$class("block w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"),
        p({ class: "text-rose-600 dark:text-rose-400" }).$error(contact, name)
    );
}

// ---------------------------------------------------------------------------
// Page content
// ---------------------------------------------------------------------------

// In these texts, `code` is rendered with code()

const NAV_GROUPS = [
    {
        title: "Getting Started",
        links: [
            { id: "introduction", text: "Introduction & Philosophy" },
            { id: "quick-start", text: "Quick Start Guide" },
            { id: "reactivity-model", text: "Reactivity & Signals" },
            { id: "modules", text: "Scripts & Modules" },
            { id: "async", text: "Waits, Failures & Loading" },
            { id: "routing", text: "Apps with Several Screens" },
            { id: "hosting", text: "Publishing Clean Addresses" },
            { id: "testing", text: "Testing Your App" },
            { id: "debugging", text: "Finding Mistakes" },
            { id: "internals", text: "How hui Works Inside" },
            { id: "built-with-hui", text: "Built with hui" }
        ]
    },
    {
        title: "API Reference",
        isApi: true,
        links: [
            { id: "api-signal", text: "signal(), computed()", terms: "signal computed peek set update untracked" },
            { id: "api-effect", text: "effect(), onCleanup()", terms: "effect onCleanup flushUpdates" },
            { id: "api-listen", text: "listen(), mediaSignal()", terms: "listen mediaSignal window document keydown resize scroll online shortcut media query responsive dark addEventListener events" },
            { id: "api-each", text: "each(), when()", terms: "each when lists conditions" },
            { id: "api-guard", text: "guard()", terms: "guard errors fallback retry" },
            { id: "api-resource", text: "resource(), refresh()", terms: "resource hui-data timeout load fetch isLoading isRetrying error reload cache retries refresh clearCache setRequestDefaults defaults" },
            { id: "api-action", text: "action()", terms: "action hui-data timeout cancel cancelable abort save run isRunning error result preview parallel optimistic refresh" },
            { id: "api-when-loaded", text: "whenLoaded()", terms: "whenLoaded hui-data async loading error empty retry states suspense" },
            { id: "api-request-error", text: "onRequestError()", terms: "onRequestError hui-data async errors session expired login global" },
            { id: "api-preview", text: "Changes shown at once", terms: "preview optimistic undo instant action" },
            { id: "api-paged", text: "pagedResource()", terms: "pagedResource hui-data load more infinite scroll pages cursor hasMore" },
            { id: "api-stored", text: "storedSignal()", terms: "storedSignal hui-data localStorage sessionStorage persist tabs" },
            { id: "api-live", text: "liveSignal()", terms: "liveSignal hui-data WebSocket EventSource SSE real time server sent push" },
            { id: "api-forms", text: "createForm(), $field(), $error()", terms: "createForm $field $form $error describedby onSaved refresh hui-forms validate errors submit reset isDirty isSaving form" },
            { id: "api-form-rows", text: "Rows, radios, files & checks", terms: "list each add moveTo reorder remove rows radio file upload check isChecking async validation server createForm hui-forms" },
            { id: "api-list", text: "virtualList()", terms: "virtualList hui-list long lists rows scroll performance" },
            { id: "api-open-dialog", text: "openDialog()", terms: "openDialog hui-dialog modal confirm ask answer escape" },
            { id: "api-popover", text: "menu(), popover()", terms: "menu popover hui-popover dropdown panel filters actions floating align escape arrows" },
            { id: "api-define-element", text: "defineElement()", terms: "defineElement hui-element web components custom elements tag shadow slot react wordpress embed" },
            { id: "api-lazy", text: "lazy()", terms: "lazy hui-router import download on demand isLoading" },
            { id: "api-test", text: "mountTest()", terms: "mountTest hui-test testing click type waitFor find field" },
            { id: "api-core", text: "newApp()", terms: "newApp core mount" },
            { id: "api-attributes", text: "{ class, ...attributes }", terms: "class attributes object first argument aria id disabled combine wrap component props spread" },
            { id: "api-shared", text: "$class, $attr, $onClick...", terms: "$class $style $attr $on $onClick $onInput $onChange $onKeyDown events shared methods" },
            { id: "api-animate", text: "$animate()", terms: "$animate animation transition enter move leave sort reorder slide flip fade css motion" },
            { id: "api-tag", text: "tag(name, ...children)", terms: "tag svg custom elements any" },
            { id: "api-web-components", text: "Web components, $prop()", terms: "$prop web components custom elements properties objects library $bind $field cdn" },
            { id: "api-div", text: "div(...children)", terms: "div" },
            { id: "api-containers", text: "section, header, nav...", terms: "section header nav main aside footer article figure figcaption containers" },
            { id: "api-span", text: "span(content)", terms: "span" },
            { id: "api-typography", text: "h1(text), p(text)...", terms: "h1 h2 h3 h4 p small em hr br typography" },
            { id: "api-lists", text: "ul, ol, li", terms: "ul ol li lists" },
            { id: "api-code", text: "code, pre, strong", terms: "code pre strong" },
            { id: "api-a", text: "a(text)", terms: "a link" },
            { id: "api-button", text: "button(text)", terms: "button" },
            { id: "api-input", text: "input(), $bind()", terms: "input $bind $value $checked two-way" },
            { id: "api-select", text: "select, option, textarea", terms: "select option textarea" },
            { id: "api-form", text: "form(...children)", terms: "form submit" },
            { id: "api-fieldset", text: "fieldset, legend", terms: "fieldset legend group radios fields" },
            { id: "api-details", text: "details, summary", terms: "details summary accordion collapse open close" },
            { id: "api-img", text: "img()", terms: "img image" },
            { id: "api-dialog", text: "dialog(...children)", terms: "dialog modal" },
            { id: "api-table", text: "table, thead, tbody, tr, td", terms: "table caption thead tbody tfoot tr th td" },
            { id: "api-label", text: "label(text)", terms: "label" }
        ]
    },
    {
        title: "Cookbook & Patterns",
        links: [
            { id: "pattern-lists", text: "Rendering Collections" },
            { id: "pattern-forms", text: "Forms & Inputs" },
            { id: "pattern-modals", text: "Native HTML5 Dialogs" },
            { id: "pattern-styles", text: "Dynamic Styles & Classes" }
        ]
    }
];

const CORE_TAG = "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400";
const CORE_BORDER = "border-indigo-200 dark:border-indigo-800/80";

const API_ITEMS = [
    {
        id: "api-signal",
        title: "signal(value), computed(calculate)",
        tag: "State",
        tagClasses: CORE_TAG,
        borderClasses: CORE_BORDER,
        intro: "A signal holds a value and updates whatever reads it. A computed is a value calculated from signals.",
        methodsTitle: "Methods",
        methods: [
            ["`count()`", "Reads the value and subscribes the part of the page that reads it."],
            ["`count.set(value)`", "Replaces the value."],
            ["`count.update(change)`", "Replaces the value with the result of a function that receives the current one."],
            ["`list.change(modify)`", "Modifies an object or a list, at any depth: `users.change(list => { list[0].address.city = \"Lima\"; })`. The function receives a draft, so the previous value stays the same and only what changed is copied. It cannot be async, and what is not an object with `{ }` or a list, such as a `Map`, a `Set`, or a `Date`, is replaced instead of modified. With tens of thousands of items, `update()` is faster."],
            ["`count.peek()`", "Reads the value without subscribing. `untracked(read)` does the same for a whole function."]
        ],
        example: {
            setup: ["const price = signal(100);\nconst total = computed(() => price() * 1.19);"],
            view: () =>
                div(
                    button({ class: "px-3 py-1.5 rounded-lg bg-indigo-600 text-white" }, "+10")
                        .$onClick(() => price.update(n => n + 10)),
                    p({ class: "mt-2" }, "Price: ", price, ". Total with tax: ", () => total().toFixed(2))
                )
        }
    },
    {
        id: "api-effect",
        title: "effect(run), onCleanup(cleanup)",
        tag: "Side effects",
        tagClasses: CORE_TAG,
        borderClasses: CORE_BORDER,
        intro: "Use an effect for work outside the page content, such as saving to `localStorage`. Use `onCleanup()` to stop timers and connections.",
        methodsTitle: "Functions",
        methods: [
            ["`effect(run)`", "Runs now, and again when the signals it reads change. Returns a function that stops it."],
            ["`onCleanup(cleanup)`", "Runs when the component is removed, or before the effect runs again."],
            ["`flushUpdates()`", "Applies pending changes now. They are otherwise grouped and applied right after your code finishes."],
            ["`Where to call them`", "In the component, not in a click handler: an effect created by a click has no component, so it runs until you stop it."]
        ],
        example: {
            setup: ["const seconds = signal(0);", clock, "const isClockVisible = signal(false);"],
            view: () =>
                div(
                    button({ class: "px-3 py-1.5 rounded-lg bg-indigo-600 text-white" }, () => isClockVisible() ? "Stop" : "Start")
                        .$onClick(() => isClockVisible.update(isVisible => !isVisible)),
                    when(isClockVisible, clock)
                )
        }
    },
    {
        id: "api-listen",
        title: "listen(target, event, handler), mediaSignal(query)",
        tag: "Events of the page",
        tagClasses: CORE_TAG,
        borderClasses: CORE_BORDER,
        intro: "For what happens outside your elements: keys, the size of the window, or the connection. They stop on their own when the component is removed. In an element, use its methods, such as `.$onClick()` or `.$on()`.",
        methodsTitle: "Functions",
        methods: [
            ["`listen(window, \"keydown\", handler)`", "Listens to `window`, `document`, or anything else that sends events. It returns a function that stops it before."],
            ["`{ capture, passive, once }`", "The options of `addEventListener()`, as the fourth value."],
            ["`mediaSignal(\"(max-width: 600px)\")`", "A signal that is `true` while the page meets a media query of CSS: `when(isNarrow, menuButton, sidebar)`. For a change of styles, CSS is enough."],
            ["`Where to call them`", "In the component. In your main file they last as long as the page. After an `await`, or in a click, they have no component: `listen()` goes on until you call what it returned."]
        ],
        example: {
            setup: ["const pressedKey = signal(\"none\");", keyboardStatus, "const isListening = signal(false);"],
            view: () =>
                div(
                    button({ class: "px-3 py-1.5 rounded-lg bg-indigo-600 text-white" }, () => isListening() ? "Stop" : "Listen to the keyboard")
                        .$onClick(() => isListening.update(value => !value)),
                    when(isListening, keyboardStatus)
                )
        }
    },
    {
        id: "api-each",
        title: "each(items, key, view), when(condition, view, otherwise)",
        tag: "Lists & conditions",
        tagClasses: CORE_TAG,
        borderClasses: CORE_BORDER,
        intro: "They change only the elements that need it. The rest keep their focus, scroll, and text.",
        methodsTitle: "Functions",
        methods: [
            ["`each(items, key, view)`", "Shows a list. `items` is a signal, a function, or an array; `key` is the field that identifies each item, such as `\"id\"`, or a function that returns something unique; `view` receives the item and returns one element. It runs once per key, so a row keeps its own state."],
            ["`p(item.name)`", "In the view, each field of the item is a function that keeps the page up to date. To calculate something with it, read it in a function: `p(() => item.name().toUpperCase())`."],
            ["`item()`", "The whole item, as it is now: `removeUser(item().id)`."],
            ["`if (item.isActive())`", "Remember the parentheses. Without them it is a function, so it is always true. The editor underlines it with `// @ts-check`, but nobody can notice `!item.isActive`."],
            ["`when(condition, view, otherwise)`", "Shows `view` while the condition is met, and the optional `otherwise` when it is not. If the condition is a value that may be missing, the view receives it, and it works like the item of a list: `when(user, user => p(user.name))`."]
        ],
        example: {
            setup: [
                "const items = signal([\n    { id: 1, title: \"Write the docs\" },\n    { id: 2, title: \"Build them with hui\" },\n    { id: 3, title: \"Ship it\" }\n]);"
            ],
            view: () =>
                div(
                    button({ class: "mb-2 px-3 py-1.5 rounded-lg bg-indigo-600 text-white" }, "Reverse")
                        .$onClick(() => items.update(list => [...list].reverse())),
                    ul(each(items, "id", item => li(item.title))),
                    when(() => items().length === 0, () => p("Nothing left to do"))
                )
        }
    },
    {
        id: "api-guard",
        title: "guard(view, fallback)",
        tag: "Errors",
        tagClasses: CORE_TAG,
        borderClasses: CORE_BORDER,
        intro: "Shows another content if a part of the page fails, now or later, instead of leaving a gap. The rest keeps working.",
        methodsTitle: "Functions",
        methods: [
            ["`view`", "Returns the content to protect. Errors of event handlers and requests are not included, since they do not affect what is shown."],
            ["`fallback(error, retry)`", "Returns what to show instead. Call `retry()` to show the view again. The error also goes to the console."]
        ],
        example: {
            setup: ["const reading = signal({ celsius: 21 });"],
            view: () =>
                div(
                    button({ class: "px-3 py-1.5 rounded-lg bg-rose-600 text-white" }, "Break it")
                        .$onClick(() => reading.set(null)),
                    guard(
                        () => p({ class: "mt-2" }, () => `${reading().celsius} °C`),
                        (error, retry) => p({ class: "mt-2" }, "No reading. ", button({ class: "text-indigo-600 dark:text-indigo-400 underline" }, "Try again")
                            .$onClick(() => { reading.set({ celsius: 22 }); retry(); })
                        )
                    )
                )
        }
    },
    {
        id: "api-resource",
        title: "resource(getSource, load, options)",
        tag: "hui-data.js",
        tagClasses: CORE_TAG,
        borderClasses: CORE_BORDER,
        intro: "Loads data, and loads it again when its source changes. An old answer never replaces a newer one. Load `hui-data.js` after `hui.js` to use it.",
        methodsTitle: "Methods",
        methods: [
            ["`user()`", "The data, or `undefined` until it arrives."],
            ["`user.isLoading()`", "Tells if a request is running."],
            ["`user.error()`", "The error of the last request, or `null`."],
            ["`user.reload()`", "Loads it again, keeping the data while it does."],
            ["`getSource`", "A signal or function. Nothing is loaded while it returns `null`, `undefined`, or `false`."],
            ["`load(source, { signal })`", "Returns the data. Pass `signal` to `fetch()` to cancel old requests."],
            ["`{ keepPrevious: true }`", "Shows the previous data while the next one arrives, for example in a search."],
            ["`{ delay: 300 }`", "Waits those milliseconds after the source changes, so that a search is not requested for each letter. The first load does not wait."],
            ["`{ retries: 2, shouldRetry }`", "Tries again after an error, waiting a little longer each time. `shouldRetry(error)` returns `false` for errors that would happen again. Meanwhile, `user.isRetrying()` is true."],
            ["`{ cache: \"user\" }`", "Remembers the data: when the same source is needed again, it is shown at once and updated behind. Several parts that ask for the same at the same time share one request. Use a different name for each kind of data, and no cache in forms, which must start with the current data."],
            ["`{ keepFresh: true }`", "Loads it again when the user comes back to the tab, or the connection comes back. The page does not notice until the data arrives: `user.isLoading()` stays `false`. If it fails, the data stays and `user.error()` tells why."],
            ["`{ refreshEvery: 30000 }`", "Does the same every so many milliseconds, except while the tab is hidden."],
            ["`{ timeout: 10000 }`", "Cancels each attempt that takes longer, which fails with an error whose `name` is `\"TimeoutError\"`. Without it, there is no limit."],
            ["`user.preview(change)`", "Shows a change before the server confirms it. It is used in the `preview` option of `action()`."],
            ["`refresh(\"user\", ...)`", "Forgets the data cached with those names and reloads what is on the page. Call it after saving."],
            ["`setRequestDefaults({ retries: 2, shouldRetry, timeout })`", "Chooses those options for every `resource()` and `pagedResource()` without its own. Call it once, in the main file. What is saved is not affected."],
            ["`clearCache()`", "Forgets everything. Call it when the session ends, or the next person could see data of the previous one."]
        ],
        example: {
            setup: [loadUser, "const userId = signal(1);\nconst user = resource(userId, loadUser);"],
            view: () =>
                div(
                    button({ class: "px-3 py-1.5 rounded-lg bg-indigo-600 text-white" }, "Next user")
                        .$onClick(() => userId.update(id => id + 1)),
                    p({ class: "mt-2" }, () => user.isLoading() ? "Loading..." : user()?.name),
                    p(() => user.error()?.message)
                )
        }
    },
    {
        id: "api-action",
        title: "action(save)",
        tag: "hui-data.js",
        tagClasses: CORE_TAG,
        borderClasses: CORE_BORDER,
        intro: "Wraps a function that saves something. While it runs, running it again is ignored, so a double click saves once. It never tries again on its own, because the server could store it twice.",
        methodsTitle: "Methods",
        methods: [
            ["`saveUser.run(...values)`", "Runs the function. `await` it to get `true` if it worked, or `false`."],
            ["`saveUser.isRunning()`", "Tells if it is running."],
            ["`saveUser.error()`", "The error of the last run, or `null`."],
            ["`saveUser.result()`", "What the last successful run returned."],
            ["`{ preview: (...values) => ... }`", "Shows the change at once, with `preview()` of a resource. If saving fails, it is undone; if it works, it stays until newer data arrives. To change several resources, return an array."],
            ["`{ refresh: [\"notes\"] }`", "After saving, loads again the cached data with those names, like `refresh()`."],
            ["`{ parallel: true }`", "Lets it run again before the previous run ends, for example to delete several rows quickly."],
            ["`{ timeout: 10000 }`", "Fails if it takes longer, with an error whose `name` is `\"TimeoutError\"`. The server may have saved it anyway."],
            ["`{ cancelable: true }`", "Lets `saveUser.cancel()` stop it. The function receives `{ signal }` after its values, to pass it to `fetch()`. Cancelling is not an error: `run()` returns `false`. The server may have saved it anyway, so load the data again."]
        ],
        example: {
            setup: ["const saveUser = action(() => new Promise(resolve => setTimeout(() => resolve(\"Saved\"), 1000)));"],
            view: () =>
                div(
                    button({
                        class: "px-3 py-1.5 rounded-lg bg-indigo-600 text-white disabled:opacity-50",
                        disabled: saveUser.isRunning
                    }, () => saveUser.isRunning() ? "Saving..." : "Save")
                        .$onClick(() => saveUser.run()),
                    p({ class: "mt-2" }, () => saveUser.error()?.message ?? saveUser.result())
                )
        }
    },
    {
        id: "api-when-loaded",
        title: "whenLoaded(resource, view, states)",
        tag: "hui-data.js",
        tagClasses: CORE_TAG,
        borderClasses: CORE_BORDER,
        intro: "Shows something once its data is loaded, and meanwhile the state of the request. The view receives the data, which is always there and works like the item of `each()`: `whenLoaded(user, user => p(user.name))`. It runs once: when the data is loaded again, only what reads it changes.",
        methodsTitle: "States",
        methods: [
            ["`loading: () => ...`", "While the first data is on its way."],
            ["`error: (error, retry) => ...`", "When a request fails. If there was data, it stays below. `retry` repeats only what failed."],
            ["`empty: () => ...`", "Instead of the view, if the data is an empty list. Only when waiting for one resource."],
            ["`retrying: () => ...`", "While a failed request is tried again on its own, with the `retries` of the resource."],
            ["`delay: 200`", "Milliseconds to wait before showing `loading`, so that fast answers do not make it flicker. By default, 0."],
            ["`whenLoaded([user, notes], (user, notes) => ...)`", "Waits for several at the same time."],
            ["What you leave out", "It is not shown: hui has no texts of its own. Write a function in your app that calls `whenLoaded()` with your texts and use it everywhere."]
        ],
        example: {
            setup: ["// Stands in for a server that you can break", "const isServerBroken = signal(false);", loadTeam, "const team = resource(() => \"all\", loadTeam);"],
            view: () =>
                div(
                    label({ class: "flex items-center gap-2 mb-2" },
                        input({ type: "checkbox" }).$bind(isServerBroken),
                        "The server is broken"
                    ),
                    button({ class: "mb-2 px-3 py-1.5 rounded-lg bg-indigo-600 text-white" }, "Load again").$onClick(team.reload),
                    whenLoaded(team, names => ul(each(names, name => name, name => li(name))), {
                        loading: () => p("Loading..."),
                        empty: () => p("Nobody yet"),
                        error: (error, retry) => p(error.message, " ", button({ class: "underline" }, "Try again").$onClick(retry))
                    })
                )
        }
    },
    {
        id: "api-request-error",
        title: "onRequestError(handler)",
        tag: "hui-data.js",
        tagClasses: CORE_TAG,
        borderClasses: CORE_BORDER,
        intro: "Runs a function each time that a request of the app fails, for example to ask the user to log in again. The page still shows each error where it belongs.",
        methodsTitle: "Details",
        methods: [
            ["What it includes", "`resource()`, `pagedResource()`, `action()`, and the `save` of `createForm()`. If several parts share a request, it runs once."],
            ["What it leaves out", "What was cancelled, attempts that will be repeated, and forms whose fields were rejected. Mistakes in your code go to the console: use `window.onerror` to report them."],
            ["`const stop = onRequestError(...)`", "Call `stop()` to stop listening. In most apps it is called once, in the main file, and never stops."]
        ],
        example: {
            setup: ["const failures = signal([]);\nonRequestError(error => failures.update(list => [error.message, ...list].slice(0, 3)));", "const failingSave = action(async () => { throw new Error(\"Your session has ended\"); });"],
            view: () =>
                div(
                    button({ class: "px-3 py-1.5 rounded-lg bg-indigo-600 text-white" }, "Save").$onClick(() => failingSave.run()),
                    p({ class: "mt-2" }, () => failingSave.error() && "This part shows its own error"),
                    p(() => `Last failures of the app: ${failures().join(", ") || "none"}`)
                )
        }
    },
    {
        id: "api-paged",
        title: "pagedResource(getSource, loadPage, options)",
        tag: "hui-data.js",
        tagClasses: CORE_TAG,
        borderClasses: CORE_BORDER,
        intro: "Loads a long list in parts. It works like `resource()` and accepts the same options, except `keepFresh` and `refreshEvery`: they would take the user back to the first page. When the source changes, or the list is reloaded, it goes back to the first page.",
        methodsTitle: "Methods",
        methods: [
            ["`loadPage(source, { cursor, signal })`", "Returns `{ items, next }`. `cursor` is `undefined` for the first page, and then the `next` of the previous one. In the last page, `next` is `null`."],
            ["`results()`", "All the items loaded until now, or `undefined`."],
            ["`results.loadMore()`", "Adds the next page. It is ignored if there is none, or while something is loading."],
            ["`results.hasMore()`, `results.isLoadingMore()`", "Tell if there are more pages, and if one is on its way."],
            ["`results.isLoading()`, `results.isRetrying()`, `results.error()`, `results.reload()`", "As in `resource()`. If a page fails, the previous ones stay: `loadMore()` tries again."],
            ["Which cursor to use", "The ID of the last item is better than a page number: if somebody adds an item meanwhile, none is repeated or skipped."]
        ],
        example: {
            setup: [loadPage, "const results = pagedResource(() => \"all\", loadPage);"],
            view: () =>
                div(
                    virtualList(() => results() ?? [], "id", item => p("Result ", item.id), {
                        rowHeight: 28,
                        height: "140px",
                        onEnd: results.loadMore // near the last row
                    }).$attr("aria-label", "Results"),
                    p({ class: "mt-2" }, () => results.isLoadingMore() ? "Loading more..." : `${results()?.length ?? 0} loaded`)
                )
        }
    },
    {
        id: "api-stored",
        title: "storedSignal(key, initialValue, options)",
        tag: "hui-data.js",
        tagClasses: CORE_TAG,
        borderClasses: CORE_BORDER,
        intro: "A signal that is kept in the browser when the page is closed. The other tabs of the site follow its changes.",
        methodsTitle: "Parameters",
        methods: [
            ["`key`", "Its name in the storage. Using it again returns the same signal."],
            ["`initialValue`", "Used while there is nothing stored. Values must be valid as JSON: texts, numbers, booleans, arrays, and plain objects."],
            ["`{ storage: sessionStorage }`", "Keeps it only until the tab is closed."],
            ["What not to store", "Passwords or other secrets, because any script of the site can read them."]
        ],
        example: {
            setup: ["const visits = storedSignal(\"hui_docs_visits\", 0);"],
            view: () =>
                div(
                    button({ class: "px-3 py-1.5 rounded-lg bg-indigo-600 text-white" }, "Add a visit")
                        .$onClick(() => visits.update(n => n + 1)),
                    p({ class: "mt-2" }, "Visits: ", visits, ". Reload the page to check that they are kept.")
                )
        }
    },
    {
        id: "api-preview",
        title: "Changes shown at once",
        tag: "hui-data.js",
        tagClasses: CORE_TAG,
        borderClasses: CORE_BORDER,
        intro: "With `preview`, the page does not wait for the server. In this example the server always fails after a second, so the like is undone.",
        methodsTitle: "How to use it",
        methods: [
            ["Return a new value", "`preview(list => list.filter(...))`. Changing the array in place goes unnoticed."],
            ["Afterwards, reload", "`action(deleteNote, { preview, refresh: [\"notes\"] })`, so that the data of the server replaces the preview."],
            ["When not to use it", "For payments, or anything that the user must be sure about before going on."]
        ],
        example: {
            setup: ["const likes = resource(() => \"likes\", async () => 10);\nconst like = action(\n    () => new Promise((resolve, reject) => setTimeout(() => reject(new Error(\"The server failed\")), 1000)),\n    { preview: () => likes.preview(total => total + 1) }\n);"],
            view: () =>
                div(
                    button({ class: "px-3 py-1.5 rounded-lg bg-indigo-600 text-white" }, "♥ ", likes)
                        .$onClick(() => like.run()),
                    p({ class: "mt-2" }, () => like.error()?.message)
                )
        }
    },
    {
        id: "api-live",
        title: "liveSignal(initialValue, connect)",
        tag: "hui-data.js",
        tagClasses: CORE_TAG,
        borderClasses: CORE_BORDER,
        intro: "A signal with what the server sends on its own. It works with any connection: `WebSocket`, `EventSource`, or the one of a library.",
        methodsTitle: "Parameters",
        methods: [
            ["`initialValue`", "Shown until the first value arrives."],
            ["`connect(set, update)`", "Opens the connection and returns the function that closes it. Call `set(value)` with what arrives, or `update(list => [...list, message])` to add to what there was."],
            ["When it closes", "With the component that creates it. If `connect` reads a signal, such as the ID of a chat room, it closes and connects again when the signal changes."],
            ["With `EventSource`", "`liveSignal(null, set => { const source = new EventSource(\"/api/price\"); source.onmessage = e => set(JSON.parse(e.data)); return () => source.close(); })`"],
            ["If the connection is lost", "`EventSource` connects again on its own, but `WebSocket` does not: your `connect` must do it."]
        ],
        example: {
            setup: ["const isConnected = signal(false);", connect],
            view: () =>
                div(
                    button({ class: "px-3 py-1.5 rounded-lg bg-indigo-600 text-white" }, () => isConnected() ? "Disconnect" : "Connect")
                        .$onClick(() => isConnected.update(value => !value)),
                    when(isConnected, () => p({ class: "mt-2" }, "Temperature: ", liveSignal("...", connect), " °C"))
                )
        }
    },
    {
        id: "api-forms",
        title: "createForm({ initial, validate, save })",
        tag: "hui-forms.js",
        tagClasses: CORE_TAG,
        borderClasses: CORE_BORDER,
        intro: "Keeps the values and errors of a form. The error of a field appears when the user leaves it, or when saving, and disappears once it is corrected. hui has no validation rules: `validate` is yours. Load `hui-forms.js` after `hui.js` to use it.",
        methodsTitle: "Methods",
        methods: [
            ["`input().$field(contact, \"mail\")`", "Connects an `input()`, `textarea()`, or `select()` with a field. A field that starts with a boolean is a checkbox, and one that starts with a number stays a number, or `null` if it is empty. If it starts with `null`, `type: \"number\"` decides. For lists of rows, radios, and files, see the next section."],
            ["`input().$field(contact, \"address.city\")`", "A field inside an object of `initial`: `{ address: { city: \"\" } }`. Every method that receives a name accepts it. Its message goes in the same place: `{ address: { city: \"Write a city\" } }`."],
            ["`validate(values)`", "Returns the message of each wrong field."],
            ["`p().$error(contact, \"mail\")`", "Shows the error of the field, and hides the element with the attribute `hidden` while there is none. Screen readers read the error with its field. A class that changes `display`, such as `flex`, would show the element even without an error: put it in an element inside or around it."],
            ["`contact.error(\"mail\")`", "A function that returns the error to show, or `null`, for anything else: `input({ class: () => contact.error(\"mail\")() && \"border-rose-500\" })`."],
            ["`form(...).$form(contact)`", "Sending the form saves it: with its button, or with Enter in a field. The messages of the browser are not shown, because the form has its own."],
            ["`{ onSaved: saved => goTo(\"/users\") }`", "Runs after saving, with what `save` returned."],
            ["`{ refresh: [\"users\"] }`", "After saving, loads again the cached data with those names. It needs `hui-data.js`."],
            ["`contact.submit()`", "What `$form()` runs. Saves, or shows the errors and focuses the first wrong field. `await` it to get `true` if it was saved. While it saves, calling it again is ignored."],
            ["`contact.isDirty()`", "Tells if something is not saved: `router.confirmLeave(contact.isDirty)`."],
            ["`contact.isSaving()`, `contact.result()`", "Tells if it is saving, and what the last save returned."],
            ["`contact.saveError()`", "The error of the last save, if it does not belong to a field."],
            ["`contact.values()`, `contact.set(name, value)`, `contact.reset(values)`", "Read and change the values from the code."],
            ["`contact.value(name)`, `contact.onInput(name)`, `contact.onBlur(name)`", "What `$field()` connects, to use it with other controls: `customInput.$value(contact.value(\"mail\")).$onInput(contact.onInput(\"mail\"))`."],
            ["`throw Object.assign(new Error(\"Rejected\"), { fields: { mail: \"Already used\" } })`", "Inside `save`, shows the fields that the server rejected."]
        ],
        example: {
            setup: ["const contact = createForm({\n    initial: { name: \"\", mail: \"\" },\n    validate: ({ name, mail }) => ({\n        name: !name && \"Write your name\",\n        mail: !mail.includes(\"@\") && \"Write a valid email\"\n    }),\n    save: values => new Promise(resolve => setTimeout(() => resolve(`Hello, ${values.name}`), 600))\n});", field],
            view: () =>
                form(
                    field("Name", "name", input()),
                    field("Email", "mail", input()),
                    button({
                        class: "px-3 py-1.5 rounded-lg bg-indigo-600 text-white disabled:opacity-50",
                        disabled: contact.isSaving
                    }, () => contact.isSaving() ? "Saving..." : "Save"),
                    p({ class: "mt-2" }, contact.result)
                ).$form(contact)
        }
    },
    {
        id: "api-form-rows",
        title: "Rows, radios, files and checks",
        tag: "hui-forms.js",
        tagClasses: CORE_TAG,
        borderClasses: CORE_BORDER,
        intro: "A form can also contain lists of rows, such as the lines of an order. They are saved, validated, and compared with the rest.",
        methodsTitle: "Methods",
        methods: [
            ["`const lines = order.list(\"lines\")`", "A field whose value is an array of objects. A list cannot contain other lists."],
            ["`lines.each(view)`", "Shows an element for each row, which keeps it when others are added or removed. The view receives the row and connects its fields: `input().$field(line, \"product\")`."],
            ["`lines.add(row, index)`, `lines.count()`", "Adds a row with all its fields, at the end or in that place, and tells how many there are."],
            ["`line.moveTo(index)`", "Moves the row to another place, with what was written in it, its errors, and the focus: `line.moveTo(line.index() - 1)` moves it up. In the first place, that does nothing. To drag rows, call it from your own code."],
            ["`line.remove()`, `line.index()`, `line.values()`", "Removes the row, and tells its position, from 0, and its values. It also has `error(name)` and `set(name, value)`, like the form, and shows its errors in the same way: `p().$error(line, \"product\")`."],
            ["Errors of the rows", "`validate`, and the `fields` that the server rejects, use an array with the messages of each row, or a text for the whole list, which `p().$error(order, \"lines\")` shows."],
            ["`check: { mail: async (mail, { signal }) => ... }`", "Asks the server when the user leaves the field, and returns the message or nothing. Saving waits for the answer. If it cannot be asked, saving is not blocked, so the server must check it again."],
            ["`order.isChecking(\"mail\")`", "Tells if the server is being asked."],
            ["`input({ type: \"radio\", value: \"m\" }).$field(order, \"size\")`", "One radio for each value."],
            ["`input({ type: \"file\" }).$field(order, \"photo\")`", "Keeps the `File`, or `null`. If its first value is `[]`, it keeps an array: add the attribute `multiple: true`. Upload it in `save`, for example with `FormData`."]
        ],
        example: {
            setup: ["const order = createForm({\n    initial: { size: \"m\", mail: \"\", lines: [{ product: \"\", amount: 1 }] },\n    validate: ({ lines }) => ({\n        lines: lines.length === 0 ? \"Add a line\" : lines.map(({ product }) => ({ product: !product && \"Write a product\" }))\n    }),\n    // Stands in for a server that knows which emails are taken\n    check: { mail: mail => new Promise(resolve => setTimeout(() => resolve(mail === \"ana@example.com\" && \"Already used\"), 600)) },\n    save: values => values\n});\nconst orderLines = order.list(\"lines\");", orderLine, sizeOption],
            view: () =>
                form(
                    sizeOption("s", "Small"), sizeOption("m", "Medium"),
                    label({ class: "block my-2" }, "Email (try ana@example.com) ", input({ class: "block w-full px-2 py-1 border rounded-lg bg-transparent" }).$field(order, "mail")),
                    p({ class: "mb-2" }, () => order.isChecking("mail") && "Checking..."),
                    p({ class: "mb-2" }).$error(order, "mail"),
                    orderLines.each(orderLine),
                    p().$error(order, "lines"),
                    button({ type: "button", class: "mr-4 underline" }, "Add a line").$onClick(() => orderLines.add({ product: "", amount: 1 })),
                    button({ class: "px-3 py-1.5 rounded-lg bg-indigo-600 text-white" }, "Save"),
                    p({ class: "mt-2" }, () => order.result() && `Saved ${order.result().lines.length} lines`)
                ).$form(order)
        }
    },
    {
        id: "api-list",
        title: "virtualList(items, key, view, options)",
        tag: "hui-list.js",
        tagClasses: CORE_TAG,
        borderClasses: CORE_BORDER,
        intro: "Like `each()`, for lists of thousands of rows: it shows a box with its own scroll, where only the rows near the visible part exist. Load `hui-list.js` after `hui.js` to use it. With a few hundred rows, `each()` is enough.",
        methodsTitle: "Options",
        methods: [
            ["`rowHeight`", "The height of every row, in pixels. What does not fit is hidden."],
            ["`height`", "The height of the box, with its unit: `\"400px\"`, `\"60vh\"`."],
            ["`onEnd`", "Runs when the last rows are near. With `pagedResource()`, `onEnd: results.loadMore` loads more while the user scrolls."],
            ["`resetOn`", "Goes back to the first row when its value changes, for example the text of a search: `resetOn: search`."],
            ["Limits", "A row that moves far away is removed, along with what was written in it: keep that in a signal. The search of the browser (Ctrl+F) only finds the rows that exist, so offer your own."]
        ],
        example: {
            setup: ["const rows = Array.from({ length: 20000 }, (_, index) => ({ id: index + 1 }));"],
            view: () =>
                virtualList(rows, "id", row => p("Row ", row.id), { rowHeight: 28, height: "140px" })
                    .$attr("aria-label", "Rows")
        }
    },
    {
        id: "api-open-dialog",
        title: "openDialog(view)",
        tag: "hui-dialog.js",
        tagClasses: CORE_TAG,
        borderClasses: CORE_BORDER,
        intro: "Opens a dialog from the code and waits for its answer, without looking for it by its ID. hui adds no texts or styles: they are yours. Load `hui-dialog.js` after `hui.js` to use it.",
        methodsTitle: "How to use it",
        methods: [
            ["`view(close)`", "Returns the content, or a `dialog()` with its classes. Call `close(answer)` in its buttons."],
            ["`await openDialog(view)`", "The answer. It is `undefined` if the dialog was closed with Escape, or because the screen of the router changed. In TypeScript, write its type to read what is inside: `openDialog<User>(...)`."],
            ["The focus", "It goes into the dialog and, when it closes, back to where it was. To choose where it starts: `button({ autofocus: true }, \"Cancel\")`."],
            ["Its name", "Screen readers announce it: `dialog({ \"aria-label\": \"Delete the report\" }, ...)`."],
            ["Before leaving a screen", "`router.confirmLeave(isDirty, () => openDialog(...))` replaces the question of the browser."]
        ],
        example: {
            setup: ["const lastAnswer = signal(\"none\");", askToDelete],
            view: () =>
                div(
                    button({ class: "px-3 py-1.5 rounded-lg bg-rose-600 text-white" }, "Delete").$onClick(askToDelete),
                    p({ class: "mt-2" }, "Last answer: ", lastAnswer)
                )
        }
    },
    {
        id: "api-popover",
        title: "menu(button, view, options), popover(button, view, options)",
        tag: "hui-popover.js",
        tagClasses: CORE_TAG,
        borderClasses: CORE_BORDER,
        intro: "They make a button open something next to it, over the page, and return the same button. `menu()` is for a list of actions, and `popover()` for any other content, such as filters. hui adds no texts or styles: they are yours. Load `hui-popover.js` after `hui.js` to use them.",
        methodsTitle: "How to use them",
        methods: [
            ["`menu(button, view)`", "Its buttons and links are the actions. It closes when one is chosen. The arrows, Home, and End move through them, and the arrow down opens it. An action with `\"aria-disabled\": \"true\"` does not close it."],
            ["`popover(button, close => ...)`", "It stays open while it is used, and Tab moves through it. Call `close()` to close it from the inside. To choose where the focus starts: `input({ autofocus: true })`."],
            ["`view`", "Returns the content, or a `div()` with its classes. It runs each time that it opens: what must last goes in a signal outside."],
            ["What closes them", "Their button, Escape, a click outside, removing the component of the button, and going to another screen of the router. If the focus was inside, it goes back to the button."],
            ["Their place", "Below the button, or above if there is more room, and always inside the window. `{ align: \"end\" }` aligns them with the end of the button. Their margin is the distance to it: `class: \"m-1\"`."],
            ["Their name", "Screen readers use the text of the button. To give another one: `div({ \"aria-label\": \"Filters\" }, ...)`."],
            ["Inside a dialog", "They work, and the dialog stays open."],
            ["Styles of the browser", "It gives them a border, some padding, and a background, which your classes replace. They do not need a `z-index`."],
            ["Browsers", "They need Chrome or Edge 114, Safari 17, or Firefox 125. The rest of hui also works in older ones."]
        ],
        example: {
            setup: ["const lastAction = signal(\"none\");\nconst sizes = signal({ small: true, large: false });", actionButton, sizeFilter],
            view: () =>
                div(
                    div({ class: "flex gap-2" },
                        menu(button({ class: "px-3 py-1.5 rounded-lg bg-indigo-600 text-white" }, "Actions"), () =>
                            div({ class: "m-1 p-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 shadow-lg" },
                                div({ role: "none", class: "flex flex-col w-36" }, actionButton("Edit"), actionButton("Duplicate"), actionButton("Delete"))
                            )
                        ),
                        popover(button({ class: "px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600" }, "Sizes"), close =>
                            div({ class: "m-1 p-3 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 shadow-lg" },
                                sizeFilter("small"),
                                sizeFilter("large"),
                                button({ class: "mt-2 text-indigo-600 dark:text-indigo-400 underline" }, "Done").$onClick(close)
                            )
                        )
                    ),
                    p({ class: "mt-2" }, "Last action: ", lastAction, ". Sizes: ", () => Object.keys(sizes()).filter(name => sizes()[name]).join(", ") || "none")
                )
        }
    },
    {
        id: "api-define-element",
        title: "defineElement(name, properties, view, options)",
        tag: "hui-element.js",
        tagClasses: CORE_TAG,
        borderClasses: CORE_BORDER,
        intro: "Turns a component into an HTML tag, which works in any page: one written by hand, a WordPress site, or an app made with React. It does not need `newApp()`. Load `hui-element.js` after `hui.js` to use it.",
        methodsTitle: "How to use it",
        methods: [
            ["`name`", "With a hyphen, as the browser asks: `\"like-button\"`."],
            ["`properties`", "What the tag receives, with its first values. Texts, numbers, and booleans are also attributes: `userName` is written `user-name=\"Ana\"`. Objects and lists are only properties: `element.user = ana`, or `.$prop(\"user\", ana)` with hui."],
            ["`view(properties, host)`", "The component. Each property is a signal, which changes when the page changes the tag. `host` is the tag itself."],
            ["Its events", "`host.dispatchEvent(new CustomEvent(\"choose\", { detail: user }))`. The page listens to them with `addEventListener()`, or `.$on()` with hui."],
            ["`value` and `\"change\"`", "If it has the property `value` and sends the event `change`, it also works with `.$bind()` and `.$field()`."],
            ["Its styles", "The ones of the page, such as Tailwind, work inside. Its content replaces what was between its tags, and browsers show new tags as text in a line: change it with `like-button { display: block; }`."],
            ["`{ shadow: true }`", "Isolates it: the styles of the page do not affect it, so it brings its own with `tag(\"style\", ...)`. What is between its tags appears in `tag(\"slot\")`."],
            ["Moving and removing it", "Moving the tag keeps its state. Removing it runs its `onCleanup()`, and it starts again if it comes back."]
        ],
        example: {
            setup: [`defineElement("like-button", { likes: 0, label: "Like" }, ({ likes, label }, host) =>
    button({ class: "px-3 py-1.5 rounded-lg bg-rose-600 text-white" }, label, " · ", likes).$onClick(() => {
        likes.update(n => n + 1);
        host.dispatchEvent(new Event("change"));
    })
);

// In any page: <like-button likes="12" label="I like it"></like-button>`],
            view: () =>
                tag("like-button", { likes: 12, label: "I like it" })
        }
    },
    {
        id: "api-lazy",
        title: "lazy(load, name)",
        tag: "hui-router.js",
        tagClasses: CORE_TAG,
        borderClasses: CORE_BORDER,
        intro: "A component whose file is downloaded the first time it is used, and only once. In the routes, the previous screen stays until the new one is ready, so the app starts quickly no matter how many screens it has.",
        methodsTitle: "Parameters",
        methods: [
            ["`load`", "Imports the module: `() => import(\"./pages/users.js\")`."],
            ["`name`", "The component that the module exports: `\"usersPage\"`. By default, its default export."],
            ["If the download fails", "The error appears where the component is used: in `onError` of the router, or in `guard()`. Its `retry()` downloads the file again."]
        ],
        example: {
            setup: ["// The same as the function p(), but downloaded from a module when the button is clicked\nconst message = lazy(() => import(\"./hui.module.js\"), \"p\");\nconst isOpen = signal(false);"],
            view: () =>
                div(
                    button({ class: "px-3 py-1.5 rounded-lg bg-indigo-600 text-white" }, "Show").$onClick(() => isOpen.set(true)),
                    when(isOpen, () => div({ class: "mt-2" }, message("Downloaded")))
                )
        }
    },
    {
        id: "api-test",
        title: "mountTest(component)",
        tag: "hui-test.js",
        tagClasses: CORE_TAG,
        borderClasses: CORE_BORDER,
        intro: "Shows a component and lets a test use it like a person. Load `hui-test.js` only in the page of your tests. See the guide \"Testing Your App\" for an example.",
        methodsTitle: "Methods",
        methods: [
            ["`screen.find(selector, text)`, `screen.findAll(selector, text)`", "The first element, or all of them, with that selector and text. `find()` fails if there is none, and tells what the page shows."],
            ["`screen.field(label)`", "The field with that label or `aria-label`."],
            ["`screen.text()`", "All the text, with single spaces."],
            ["`await screen.click(target)`", "Clicks an element or a selector. It fails if it is disabled."],
            ["`await screen.type(target, value)`", "Replaces the value of a field. In a `select()`, chooses the option with that value or text."],
            ["`await screen.press(key)`", "Presses a key where the focus is, such as `\"Escape\"`. `\"Enter\"` in a field sends its form."],
            ["`await screen.leave()`", "Leaves the current field, so that its error appears."],
            ["`await screen.waitFor(check, { timeout })`", "Waits until the function returns something true, up to 2 seconds."],
            ["`screen.root`, `screen.remove()`", "The element that contains the component, and how to remove it at the end."]
        ]
    },
    {
        id: "api-core",
        title: "newApp(component, selector)",
        tag: "Core Registry",
        tagClasses: CORE_TAG,
        borderClasses: CORE_BORDER,
        intro: "Mounts a component in the page. The component runs only once.",
        methodsTitle: "Functions",
        methods: [
            ["`newApp(component, selector = \"#app\")`", "Mounts an application, replacing the one that was there. Returns a function that removes it."]
        ],
        example: {
            setup: [
                "const clicks = signal(0);",
                clicker,
                "// Mount root component on DOM selector\nnewApp(clicker, \"#clicker\");"
            ],
            // Mounted by its own newApp() call at the end of this file
            result: () => div({ id: "clicker" })
        }
    },
    {
        id: "api-attributes",
        title: "div({ class, ...attributes }, ...children)",
        tag: "All builders",
        intro: "Every builder accepts its classes and attributes in an object before its children, as in HTML. It is optional, and always goes before them. In `tag()`, it goes after the name.",
        methodsTitle: "What it accepts",
        methods: [
            ["`class`", "The classes, separated by spaces, or a list with several parts: `[\"p-4\", () => isOpen() && \"shadow\"]`. What is `false` or `null` is skipped."],
            ["Any attribute", "With its HTML name: `id`, `href`, `for`, `\"aria-label\"`. `true` leaves it empty, and `false`, `null`, and `undefined` remove it."],
            ["Values that change", "A signal or a function: `{ disabled: isSaving, hidden: () => !isOpen() }`."],
            ["Everything else", "Events, the value of a field, styles, and animations are methods, such as `.$onClick()`, `.$value()`, `.$style()`, and `.$animate()`. Writing them in the object throws an error that names the method to use."],
            ["Several objects", "They are combined if they go together at the start: the classes are added up, and in the rest the last one wins, also `null` to remove an attribute. If two classes contradict each other, such as `p-2` and `p-4`, the CSS decides, not their order."],
            ["Your own components", "Receive `...content` and pass it on, as `primaryButton` does below: the component accepts the same as the builder, attributes included. In TypeScript, it is `...content: Parameters<typeof button>`."],
            ["Later", "To add something to the element that a component returns, use `.$class()` and `.$attr()`: `userCard(user).$class(\"mt-4\")`."]
        ],
        example: {
            setup: ["const isUrgent = signal(false);", primaryButton],
            view: () =>
                section({
                    "aria-label": "Report",
                    class: ["p-4 rounded-xl border", () => isUrgent() ? "border-rose-500" : "border-slate-300"]
                },
                    p({ class: "mb-2 font-bold" }, "Monthly report"),
                    primaryButton({ "aria-pressed": () => String(isUrgent()), class: "font-bold" }, "Urgent")
                        .$onClick(() => isUrgent.update(value => !value))
                )
        }
    },
    {
        id: "api-shared",
        title: "Shared methods",
        tag: "All builders",
        intro: "Every builder has these methods. Their values can be fixed, a signal, or a function.",
        methods: [
            ["`.$class(classes)`", "Adds classes to an element already created, for example by a component. Otherwise, write them in the object."],
            ["`.$attr(name, value)`", "Sets any attribute of an element already created. `false`, `null`, and `undefined` remove it."],
            ["`.$style(property, value)`", "Sets an inline CSS property, including variables such as `--gap`."],
            ["`.$prop(name, value)`", "Sets a property, for what is not text: `tag(\"video\").$prop(\"srcObject\", stream)`. Most of all, it gives objects and lists to web components."],
            ["`.$onClick(handler)`, `.$onInput(handler)`, `.$onChange(handler)`, `.$onKeyDown(handler)`", "Listen to the usual events. Repeating one, such as two `$onClick()`, runs all of them in order."],
            ["`.$on(event, handler)`", "Listens to any other event, such as `\"blur\"`."]
        ],
        example: {
            setup: ["const isLocked = signal(false);"],
            view: () =>
                div(
                    button("Hover me to lock Save")
                        .$on("mouseenter", () => isLocked.set(true))
                        .$on("mouseleave", () => isLocked.set(false)),
                    button({ disabled: isLocked, class: "ml-3 px-3 py-1.5 rounded-lg bg-indigo-600 text-white" }, "Save")
                        .$style("opacity", () => isLocked() ? "0.4" : "1")
                )
        }
    },
    {
        id: "api-animate",
        title: ".$animate({ enter, move, leave })",
        tag: "All builders",
        intro: "Animates an element when it appears, when it moves, and when it leaves. The animations are classes of your CSS: hui adds them at the right moment, and waits before removing the element.",
        methodsTitle: "How it works",
        methods: [
            ["`enter`", "Added when the element appears, also the first time that the page is shown. It must use `animation`, and it is removed when it ends."],
            ["`move`", "Added to a row of `each()` while it slides to its new place, for example after sorting the list or removing another row. It must use `transition` on `transform`."],
            ["`leave`", "Added when `each()`, `when()`, or a function stop showing the element. It can use `animation` or `transition`."],
            ["While it leaves", "It no longer follows its signals, and ignores clicks, the keyboard, and screen readers. If its animation is paused, it is removed anyway."],
            ["Which element", "The one that appears or leaves, not the ones inside it: `each(tasks, \"id\", task => li(...).$animate(...))`."],
            ["Less motion", "If the user asked the system for less motion, nothing is animated and nothing waits."]
        ],
        example: {
            setup: [
                "/* In your CSS\n@keyframes appear { from { opacity: 0; translate: 0 -0.5rem; } }\n.appear { animation: appear .2s ease-out; }\n.disappear { animation: appear .2s ease-in reverse forwards; }\n.slide { transition: transform .25s ease-out; }\n*/\nconst tasks = signal([{ id: 1 }, { id: 2 }, { id: 3 }]);",
                addTask,
                removeTask
            ],
            view: () =>
                div(
                    button({ class: "mb-2 mr-2 px-3 py-1.5 rounded-lg bg-indigo-600 text-white" }, "Add").$onClick(addTask),
                    button({ class: "mb-2 px-3 py-1.5 rounded-lg bg-indigo-600 text-white" }, "Reverse").$onClick(() => tasks.change(list => list.reverse())),
                    ul(each(tasks, "id", task =>
                        li("Task ", task.id, " ", button({ class: "underline" }, "Remove").$onClick(() => removeTask(task().id)))
                            .$animate({ enter: "appear", move: "slide", leave: "disappear" })
                    ))
                )
        }
    },
    {
        id: "api-tag",
        title: "tag(name, ...children)",
        tag: "Any element",
        intro: "Creates any element without a builder of its own, including SVG and web components. It has the shared methods and `.$append()`.",
        methods: [
            ["`tag(\"video\", ...children)`", "Creates a `<video>`. Its attributes go after the name: `tag(\"video\", { controls: true }, ...children)`."],
            ["`tag(\"svg:a\", ...children)`", "Four elements exist in both HTML and SVG: `a`, `title`, `style`, and `script`. Inside an `<svg>`, write them with `svg:`."]
        ],
        example: {
            setup: ["const radius = signal(20);"],
            view: () =>
                div(
                    input({ type: "range", "aria-label": "Size", max: 40 }).$bind(radius),
                    tag("svg", { viewBox: "0 0 80 80", class: "w-20 h-20 fill-indigo-600" }, tag("circle", { cx: 40, cy: 40, r: radius }))
                )
        }
    },
    {
        id: "api-web-components",
        title: "tag(\"my-element\").$prop(name, value)",
        tag: "Web components",
        intro: "Web components are elements made by others, such as a date picker, that work in any page. Load the file of a library and use them with `tag()`: hui waits if it has not arrived yet. To make your own, see `defineElement()`.",
        methodsTitle: "How to use them",
        methods: [
            ["Texts, numbers, and yes or no", "They are attributes, as in any element: `tag(\"wa-rating\", { max: 5, readonly: isSaved })`."],
            ["`.$prop(name, value)`", "Objects and lists are properties. With a signal, the component always has its value. If the property is a function, write a function that returns it: `.$prop(\"format\", () => formatPrice)`."],
            ["`.$on(event, handler)`", "Listens to its events: `.$on(\"day-chosen\", event => day.set(event.detail))`."],
            ["`.$bind(signal)`, `.$field(form, name)`", "Connect it as an `input()`. They use its property `value`, or `checked` if the signal is true or false, and its events `input` and `change`."],
            ["If it uses other names", "Say which ones: `.$bind(isOn, { property: \"selected\", event: \"my-change\" })`. `.$field(form, name, { ... })` too."],
            ["Types", "If the library declares its elements in `HTMLElementTagNameMap`, the editor knows their properties. Otherwise, any name is accepted."]
        ],
        example: {
            setup: ["// Web Awesome, from a CDN. Its styles are a <link> to dist-cdn/styles/themes/default.css\nconst LIBRARY = \"https://cdn.jsdelivr.net/npm/@awesome.me/webawesome@3.16.0/dist-cdn/components\";\nimport(`${LIBRARY}/rating/rating.js`);\nimport(`${LIBRARY}/color-picker/color-picker.js`);\n\nconst stars = signal(3);\nconst color = signal(\"#4f46e5\");"],
            view: () =>
                div({ class: "space-y-3" },
                    tag("wa-rating", { label: "Your opinion" }).$bind(stars),
                    tag("wa-color-picker", { label: "Color" })
                        .$prop("swatches", ["#4f46e5", "#059669", "#e11d48"])
                        .$bind(color),
                    p({ class: "font-bold" }, stars, " of 5").$style("color", color),
                    button({ class: "px-3 py-1.5 rounded-lg bg-indigo-600 text-white" }, "Reset").$onClick(() => { stars.set(0); color.set("#4f46e5"); })
                )
        }
    },
    {
        id: "api-div",
        title: "div(...children)",
        tag: "Container",
        intro: "Creates an `<div>` element with optional child elements passed as parameters.",
        methods: [
            ["`.$class(classes)`", "Appends space-separated CSS classes."],
            ["`.$append(...children)`", "Appends additional child elements or arrays."],
            ["`.$style(property, value)`", "Sets inline CSS style properties."]
        ],
        example: {
            view: () =>
                div({ class: "p-6 bg-white dark:bg-slate-800 rounded-xl shadow-sm" },
                    h1("Card Title"),
                    p("Card content goes here...")
                )
                    .$style("minHeight", "120px")
        }
    },
    {
        id: "api-containers",
        title: "section, article, header, nav, main, aside, footer, figure, figcaption",
        tag: "Container",
        intro: "Semantic containers. They work like `div()`.",
        methods: [
            ["`.$class(classes)`", "Appends space-separated CSS classes."],
            ["`.$append(...children)`", "Appends additional children."]
        ],
        example: {
            view: () =>
                article({ id: "release-notes", class: "space-y-2" },
                    header(h2({ class: "font-bold" }, "Release notes")),
                    p("Semantic elements help screen readers and search engines."),
                    figure(
                        pre({ class: "font-mono text-xs" }, "count.set(1);"),
                        figcaption({ class: "text-xs" }, "A figure is an image, or code, with its text")
                    ),
                    footer({ class: "text-xs text-slate-500 dark:text-slate-400" }, "Updated today")
                )
        }
    },
    {
        id: "api-span",
        title: "span(content)",
        tag: "Inline",
        intro: "Creates an inline `<span>` element accepting text or elements.",
        methods: [
            ["`.$class(classes)`", "Appends space-separated CSS classes."],
            ["`.$append(...children)`", "Appends nested child elements."]
        ],
        example: {
            view: () =>
                span({ class: "px-2.5 py-1 text-xs font-semibold bg-emerald-50 text-emerald-700 rounded-full" }, "Active Status")
        }
    },
    {
        id: "api-typography",
        title: "h1, h2, h3, h4, p, small, em, hr, br",
        tag: "Typography",
        intro: "Creates heading `<h1>` to `<h4>` and paragraph `<p>` text elements.",
        methods: [
            ["`small(...children)`, `em(...children)`", "A small print, and a text with emphasis."],
            ["`hr()`, `br()`", "A line between two topics, and a line break. They have no children."],
            ["`.$class(classes)`", "Appends styling classes."]
        ],
        example: {
            view: () =>
                div(
                    h1({ class: "text-3xl font-bold text-slate-900 dark:text-white" }, "Dashboard Overview"),
                    p({ class: "text-slate-500 dark:text-slate-400 text-sm" }, "Welcome back ", em("again"), " to your workspace."),
                    hr({ class: "my-2 border-slate-200 dark:border-slate-700" }),
                    small("Updated today", br(), "Next update tomorrow")
                )
        }
    },
    {
        id: "api-lists",
        title: "ul(...children), ol(...children), li(...children)",
        tag: "List",
        intro: "Creates unordered `<ul>` and ordered `<ol>` lists with `<li>` items.",
        methods: [
            ["`.$class(classes)`", "Appends styling classes."],
            ["`.$append(...children)`", "Appends additional items or content."]
        ],
        example: {
            view: () =>
                ol({ class: "list-decimal list-inside" },
                    li("Read a signal in the page"),
                    li("Call ", code("set()")),
                    li("Enjoy the updated page")
                )
        }
    },
    {
        id: "api-code",
        title: "code(...children), pre(...children), strong(...children)",
        tag: "Text",
        intro: "Creates code fragments `<code>`, preformatted blocks `<pre>` and strong text `<strong>`.",
        methods: [
            ["`.$class(classes)`", "Appends styling classes."],
            ["`.$append(...children)`", "Appends additional content."]
        ],
        example: {
            view: () =>
                div(
                    p("Text and elements ", strong("can be mixed"), " as children."),
                    pre({ class: "mt-2 font-mono text-xs" }, code("const count = signal(0);\ncount.set(1);"))
                )
        }
    },
    {
        id: "api-a",
        title: "a(text)",
        tag: "Hyperlink",
        intro: "Creates an anchor `<a>` link element.",
        methodsTitle: "Attributes",
        methods: [
            ["`{ href, target }`", "The address, and where it opens, such as `\"_blank\"`."]
        ],
        example: {
            view: () =>
                a({
                    href: "https://github.com/FS-Frost/hui",
                    target: "_blank",
                    class: "text-indigo-600 dark:text-indigo-400 hover:underline font-semibold"
                }, "Read Documentation")
        }
    },
    {
        id: "api-button",
        title: "button(text)",
        tag: "Action",
        intro: "Creates a clickable `<button>` element.",
        methods: [
            ["`.$onClick(handler)`", "Runs when it is clicked. Every element has it."]
        ],
        example: {
            setup: ["const saves = signal(0);"],
            view: () =>
                div(
                    button({ class: "px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-lg shadow-sm" }, "Save Changes")
                        .$onClick(() => saves.update(n => n + 1)),
                    p({ class: "mt-2" }, "Saved ", saves, " times")
                )
        }
    },
    {
        id: "api-input",
        title: "input()",
        tag: "Form Field",
        intro: "Creates an `<input>` element. Its type, placeholder, and other attributes go in the object.",
        methods: [
            ["`.$bind(signal)`", "Connects it with a signal in both directions: the field shows it, and what the user writes changes it. It keeps the type of the signal: a boolean is a checkbox, and a number stays a number, or `null` if the field is empty. It also works with radios: `input({ type: \"radio\", value: \"m\" }).$bind(size)`."],
            ["`.$value(string)`", "Only shows a value, for example one that is changed in another way: `.$value(phone).$onInput(e => phone.set(cleanPhone(e.target.value)))`. With a signal, the field always shows it: if a handler rejects what was typed, the field goes back."],
            ["`.$checked(boolean)`", "The same for a checkbox."],
            ["`{ type: \"radio\", value: \"m\" }`", "The value that the user does not write is an attribute, next to its type: in radios, checkboxes, hidden fields, and buttons."],
            ["`.$onInput(handler)`, `.$onChange(handler)`", "Run while the user writes, and when they finish."]
        ],
        example: {
            setup: ["const memberName = signal(\"\");"],
            view: () =>
                div(
                    input({
                        type: "text",
                        placeholder: "Search members...",
                        class: "px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg"
                    }).$bind(memberName),
                    p({ class: "mt-2" }, "Searching: ", () => memberName() || "nothing yet")
                )
        }
    },
    {
        id: "api-select",
        title: "select(...children), option(...children), textarea()",
        tag: "Form Field",
        intro: "Creates drop-down lists `<select>` with `<option>` children, and multi-line fields `<textarea>`.",
        methods: [
            ["`.$bind(signal)`", "Connects it with a signal in both directions, as in `input()`. It also works if the options are added later."],
            ["`.$value(string)`", "Sets the selected option or the text."],
            ["`option({ value: \"design\" }, \"Design\")`", "The value of each option is an attribute. Without it, the value is its text."]
        ],
        example: {
            setup: ["const role = signal(\"design\");\nconst notes = signal(\"\");"],
            view: () =>
                div(
                    select({
                        "aria-label": "Role",
                        class: "px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg"
                    },
                        option({ value: "engineering" }, "Engineering"),
                        option({ value: "design" }, "Design")
                    ).$bind(role),
                    textarea({
                        placeholder: "Notes...",
                        class: "block mt-2 px-3 py-2 w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg"
                    }).$bind(notes),
                    p({ class: "mt-2" }, "Role: ", role, ". ", () => notes().length, " characters")
                )
        }
    },
    {
        id: "api-form",
        title: "form(...children)",
        tag: "Form",
        intro: "Creates a `<form>`. Pressing Enter in a field submits it.",
        methods: [
            ["`.$onSubmit(handler)`", "Handles the submission without reloading the page."],
            ["`.$form(contact)`", "Connects it with a form of `createForm()`, which validates and saves."]
        ],
        example: {
            setup: ["const sentMessage = signal(\"\");"],
            view: () =>
                form(
                    input({
                        name: "message",
                        required: true,
                        placeholder: "Message",
                        class: "px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg"
                    }),
                    button({ class: "ml-2 px-3 py-2 rounded-lg bg-indigo-600 text-white" }, "Send"),
                    p({ class: "mt-2" }, "Sent: ", sentMessage)
                ).$onSubmit(e => sentMessage.set(new FormData(e.target).get("message")))
        }
    },
    {
        id: "api-fieldset",
        title: "fieldset(...children), legend(...children)",
        tag: "Form Group",
        intro: "Groups the fields that answer the same question, such as some radios. Screen readers read the `legend()` with them.",
        methodsTitle: "Attributes",
        methods: [
            ["`{ disabled }`", "Disables all its fields at once: `fieldset({ disabled: isSaving }, ...children)`."]
        ],
        example: {
            setup: ["const plan = signal(\"free\");", planOption],
            view: () =>
                fieldset(
                    legend({ class: "font-bold" }, "Plan"),
                    planOption("free", "Free"),
                    planOption("team", "Team"),
                    p({ class: "mt-2" }, "Chosen: ", plan)
                )
        }
    },
    {
        id: "api-details",
        title: "details(...children), summary(...children)",
        tag: "Disclosure",
        intro: "A part that the user opens and closes with its `summary()`, without code.",
        methods: [
            ["`{ open: true }`", "An attribute that shows it open."],
            ["`{ name: \"faq\" }`", "An attribute: of those with the same name, only one is open at a time."],
            ["`.$on(\"toggle\", handler)`", "Runs when it opens or closes. `event.target.open` tells which."]
        ],
        example: {
            view: () =>
                details(
                    summary({ class: "cursor-pointer font-bold" }, "Does it need a build step?"),
                    p({ class: "mt-1" }, "No. Load one file and write your app.")
                )
        }
    },
    {
        id: "api-img",
        title: "img()",
        tag: "Media",
        intro: "Creates an `<img>` element.",
        methodsTitle: "Attributes",
        methods: [
            ["`{ src, alt }`", "The address of the image, and its text for people who cannot see it."]
        ],
        example: {
            view: () =>
                img({
                    src: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 2 2'><circle cx='1' cy='1' r='1' fill='tomato'/></svg>",
                    alt: "Red circle",
                    class: "w-12 h-12"
                })
        }
    },
    {
        id: "api-dialog",
        title: "dialog(...children)",
        tag: "HTML5 Modal",
        tagClasses: "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/80",
        intro: "Creates a native HTML5 `<dialog>` element with modal backdrop and native Escape closing.",
        methods: [
            ["`.showModal()`, `.close()`", "The methods of the browser. To open a dialog and wait for its answer, use `openDialog()`."],
            ["`.$class(classes)`", "Appends styling (including `backdrop:bg-black/50`)."],
            ["`.$append(...children)`", "Appends modal content."]
        ],
        example: {
            view: () =>
                div(
                    button("Open").$onClick(() => document.getElementById("my-modal").showModal()),
                    dialog({ id: "my-modal", class: "rounded-2xl p-6 shadow-2xl backdrop:bg-slate-900/40" },
                        h1({ class: "text-lg font-bold mb-2" }, "Modal Title"),
                        p("Are you sure?"),
                        button("Close").$onClick(() => document.getElementById("my-modal").close())
                    )
                )
        }
    },
    {
        id: "api-table",
        title: "table, caption, thead, tbody, tfoot, tr, th, td",
        tag: "Tabular Data",
        intro: "Complete set of builders for semantic HTML tables.",
        methodsTitle: "Functions",
        methods: [
            ["`table(...children)`", "Wraps table structure."],
            ["`caption(...children)`", "The title of the table. It is its first child."],
            ["`thead(...children)`, `tbody(...children)`, `tfoot(...children)`", "Table partitions."],
            ["`tr(...children)`", "Table rows."],
            ["`th(text)`", "Header cell."],
            ["`td(...children)`", "Content cell accepting multiple elements or text. `td({ colspan: 3 }, ...children)` takes several columns."]
        ],
        example: {
            view: () =>
                table({ class: "w-full text-left border-collapse" },
                    caption({ class: "text-left font-bold" }, "Team"),
                    thead(
                        tr(th("ID"), th("Name"), th("Role"))
                    ),
                    tbody(
                        tr(td("1"), td("Alice"), td("Engineering")),
                        tr(td("2"), td("Bob"), td("Design"))
                    ),
                    tfoot(
                        tr(td({ colspan: 3 }, "2 members"))
                    )
                )
        }
    },
    {
        id: "api-label",
        title: "label(text)",
        tag: "Form Label",
        intro: "Creates a semantic form `<label>` element.",
        methodsTitle: "Attributes",
        methods: [
            ["`{ for: inputId }`", "Links the label to the input with that ID. A field inside the label does not need it."]
        ],
        example: {
            view: () =>
                div(
                    label({
                        for: "full-name",
                        class: "block text-xs font-semibold uppercase text-slate-600 dark:text-slate-300"
                    }, "Full Name"),
                    input({
                        id: "full-name",
                        class: "px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg"
                    })
                )
        }
    }
];

const PATTERNS = [
    {
        id: "pattern-lists",
        title: "Rendering Dynamic Collections",
        intro: "Use `each()` with a unique key. Fixed lists can use a plain `map()`:",
        example: {
            setup: [
                "const items = signal([\n    { id: 1, title: \"Write the docs\" },\n    { id: 2, title: \"Build them with hui\" },\n    { id: 3, title: \"Ship it\" }\n]);",
                removeItem
            ],
            view: () =>
                div(
                    each(items, "id", item =>
                        div({ class: "flex items-center justify-between p-3 border-b border-slate-100 dark:border-slate-800" },
                            span({ class: "font-medium text-slate-800 dark:text-slate-100" }, item.title),
                            button({ class: "text-xs text-rose-600 dark:text-rose-400 hover:underline cursor-pointer" }, "Delete")
                                .$onClick(() => removeItem(item().id))
                        )
                    )
                )
        }
    },
    {
        id: "pattern-forms",
        title: "Controlled Forms & Inputs",
        intro: "Connect a field with a signal using `.$bind()`. To validate and save several fields, use `createForm()`:",
        example: {
            setup: ["const members = [\"Alice\", \"Bob\", \"Carol\"];\nconst query = signal(\"\");\nconst matches = computed(() => members.filter(name => name.toLowerCase().includes(query().toLowerCase())));"],
            view: () =>
                div(
                    input({
                        type: "text",
                        placeholder: "Search...",
                        class: "w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100"
                    }).$bind(query), // updates matches
                    each(matches, name => name, name => p({ class: "mt-2" }, name))
                )
        }
    },
    {
        id: "pattern-modals",
        title: "Native HTML5 Dialogs",
        intro: "Leverage `dialog()` and the browser's built-in `.showModal()` and `.close()` methods. To wait for an answer, use `openDialog()`:",
        example: {
            setup: ["const deletions = signal(0);", openModal, closeModal, deleteConfirmed],
            view: () =>
                div(
                    button({ class: "px-3 py-1.5 rounded-lg bg-rose-600 text-white" }, "Delete").$onClick(openModal),
                    p({ class: "mt-2" }, "Confirmed ", deletions, " times"),
                    dialog({
                        id: "confirm-dialog",
                        class: "rounded-xl p-6 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-800 backdrop:bg-slate-900/50 max-w-md w-full"
                    },
                        h1({ class: "text-lg font-bold text-slate-900 dark:text-white mb-2" }, "Confirm Deletion"),
                        p({ class: "text-sm text-slate-500 dark:text-slate-400 mb-4" }, "This action cannot be undone."),
                        div({ class: "flex justify-end gap-2" },
                            button({ class: "px-3 py-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800" }, "Cancel").$onClick(closeModal),
                            button({ class: "px-3 py-1.5 rounded-lg bg-rose-600 text-white" }, "Confirm").$onClick(deleteConfirmed)
                        )
                    )
                )
        }
    },
    {
        id: "pattern-styles",
        title: "Dynamic Styles & Classes",
        intro: "Apply dynamic Tailwind classes or native styles conditionally based on state:",
        example: {
            setup: ["const isActive = signal(false);"],
            view: () =>
                div(
                    button({ class: "mb-3 px-3 py-1.5 rounded-lg bg-indigo-600 text-white" }, "Toggle").$onClick(() => isActive.update(value => !value)),
                    div({ class: ["p-4 rounded-xl transition-all", () => isActive() ? "bg-emerald-500" : "bg-slate-200 dark:bg-slate-800"] })
                        .$style("width", () => isActive() ? "100%" : "40%")
                )
        }
    }
];

// ---------------------------------------------------------------------------
// Page state
// ---------------------------------------------------------------------------

const THEME_KEY = "hui_theme";
const THEMES = {
    light: { icon: "☀️", text: "Light", title: "Theme: Light (Click for Dark)", next: "dark" },
    dark: { icon: "🌙", text: "Dark", title: "Theme: Dark (Click for System)", next: "system" },
    system: { icon: "💻", text: "System", title: "Theme: System (Click for Light)", next: "light" }
};

const apiFilter = signal("");
const activeSectionId = signal("introduction");
const theme = signal(readTheme());
const isSystemDark = mediaSignal("(prefers-color-scheme: dark)");

function readTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    return Object.hasOwn(THEMES, saved) ? saved : "light";
}

function cycleTheme() {
    theme.set(THEMES[theme()].next);
    localStorage.setItem(THEME_KEY, theme());
}

// ---------------------------------------------------------------------------
// Components
// ---------------------------------------------------------------------------

const INLINE_CODE = "text-indigo-600 dark:text-indigo-400";
const CARD = "bg-white dark:bg-slate-900 rounded-xl border shadow-2xs";
const CARD_BORDER = "border-slate-200 dark:border-slate-800";
const PAGE_WIDTH = "max-w-[96%] 2xl:max-w-[1750px] mx-auto";

// Splits a text into strings and code() elements
function withCode(text, codeClasses = "font-mono") {
    return text.split("`").map((part, index) => index % 2 === 0 ? part : code({ class: codeClasses }, part));
}

// Turns the markup of an icon into an element
function icon(svg) {
    const template = document.createElement("template");
    template.innerHTML = svg;
    return template.content.firstElementChild;
}

// On narrow screens the header only has room for icons; the text stays for screen readers
const HEADER_TEXT = "sr-only md:not-sr-only";

function headerLink(text, url, svg, classes) {
    return a({ href: url, class: `inline-flex items-center gap-1.5 py-1.5 text-xs rounded-lg transition ${classes}` }, icon(svg), span({ class: HEADER_TEXT }, text));
}

function builtWithBadge() {
    return a({
        href: "#built-with-hui",
        title: "This page is a hui app",
        class: "px-2 py-0.5 text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/80 rounded-full whitespace-nowrap hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition"
    }, "Built with hui");
}

function themeButton() {
    return button({
        id: "theme-toggle",
        class: "inline-flex items-center gap-1.5 px-2 md:px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition shadow-xs cursor-pointer",
        title: () => THEMES[theme()].title
    },
        span({ class: "theme-icon text-sm" }, () => THEMES[theme()].icon),
        span({ class: `theme-label ${HEADER_TEXT}` }, () => THEMES[theme()].text)
    )
        .$onClick(cycleTheme);
}

function pageHeader() {
    const neutral = "text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700";

    return header({ class: "bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-40 shadow-xs px-4 sm:px-6 lg:px-8 transition-colors duration-200" },
        div({ class: `${PAGE_WIDTH} h-16 flex items-center justify-between gap-4` },
            div({ class: "flex items-center gap-3" },
                a({ href: "docs.html", class: "flex items-center gap-2.5" },
                    span({ class: "px-2.5 py-1 text-xs font-black tracking-widest bg-indigo-600 text-white rounded-md shadow-sm" }, "hui"),
                    span({ class: "text-lg font-extrabold text-slate-900 dark:text-white tracking-tight" }, "Docs")
                ),
                span({ class: "px-2 py-0.5 text-xs font-semibold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800/80 rounded-full hidden sm:inline-block" }, "zero-build"),
                div({ class: "hidden lg:block" }, builtWithBadge())
            ),
            div({ class: "flex items-center gap-1.5 sm:gap-3" },
                headerLink("Interactive Demos", "index.html", PLAY_ICON, `px-2 md:px-3.5 font-semibold shadow-sm ${neutral}`),
                headerLink("Download", "src/hui.js", DOWNLOAD_ICON, `px-2 md:px-3 font-medium shadow-xs ${neutral}`)
                    .$attr("download", "hui.js"),
                headerLink("GitHub", "https://github.com/FS-Frost/hui", GITHUB_ICON, "px-2 md:px-3.5 font-semibold text-white bg-indigo-600 hover:bg-indigo-700 shadow-sm")
                    .$attr("target", "_blank"),
                themeButton()
            )
        )
    );
}

function navLinkClasses(id, isApi) {
    const font = isApi ? "font-mono text-xs" : "text-sm";
    return id === activeSectionId()
        ? `nav-link block font-semibold text-indigo-600 dark:text-indigo-400 bg-indigo-50/80 dark:bg-indigo-950/70 border-l-2 border-indigo-600 dark:border-indigo-400 -ml-[14px] pl-3 py-1 rounded-r-md transition ${font}`
        : `nav-link block text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 pl-0 py-0.5 transition ${font}`;
}

function navGroup({ title, links, isApi = false }) {
    const visibleLinks = computed(() => {
        const term = apiFilter().toLowerCase().trim();
        return isApi ? links.filter(link => link.terms.toLowerCase().includes(term)) : links;
    });

    return div(
        h3({ class: "text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white mb-2.5" }, title),
        ul({ class: "space-y-1.5 border-l-2 border-slate-200 dark:border-slate-800 pl-3" },
            each(visibleLinks, "id", link => li(
                a({ href: () => `#${link.id()}`, class: () => navLinkClasses(link.id(), isApi) }, link.text)
            ))
        )
    );
}

function sidebar() {
    return aside({ class: "w-full lg:w-72 shrink-0" },
        div({ id: "docs-sidebar", class: "lg:sticky lg:top-24 space-y-6 max-h-[calc(100vh-8rem)] overflow-y-auto pr-2" },
            div(
                label({
                    for: "api-search-input",
                    class: "block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2"
                }, "Filter Reference"),
                input({
                    id: "api-search-input",
                    type: "text",
                    placeholder: "Filter API elements...",
                    class: "w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition shadow-2xs"
                }).$bind(apiFilter)
            ),
            nav({ id: "docs-nav", class: "space-y-6 text-sm" }, NAV_GROUPS.map(navGroup))
        )
    );
}

function sectionTitle(overline, title, buildHeading = h2) {
    const size = buildHeading === h1 ? "text-3xl sm:text-4xl" : "text-2xl sm:text-3xl";
    return [
        span({ class: "text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-1 block" }, overline),
        buildHeading({ class: `${size} font-extrabold text-slate-900 dark:text-white tracking-tight` }, title)
    ];
}

function docsSection(id, titleElements, ...children) {
    return section({ id, class: "scroll-mt-24" },
        div({ class: "border-b border-slate-200 dark:border-slate-800 pb-6 mb-6" }, titleElements),
        children
    );
}

function lead(...children) {
    return p({ class: "text-base text-slate-600 dark:text-slate-300 leading-relaxed mb-4" }, ...children);
}

function codeBlock(source, filename = "JavaScript") {
    const highlighted = code();
    highlighted.innerHTML = highlightCode(source);

    const copyText = signal("Copy");

    async function copy() {
        copyText.set(await copyCode(source) ? "Copied!" : "Press Ctrl+C");
        setTimeout(() => copyText.set("Copy"), 2000);
    }

    return div({ class: "bg-slate-900 rounded-xl border border-slate-800 overflow-hidden shadow-md" },
        div({ class: "flex items-center justify-between px-4 py-2 bg-slate-950/70 border-b border-slate-800" },
            span({ class: "font-mono text-xs text-slate-400" }, filename),
            button({ class: "copy-btn text-xs text-slate-400 hover:text-white transition cursor-pointer" }, copyText)
                .$onClick(copy)
        ),
        pre({ class: "p-4 overflow-x-auto text-xs font-mono text-slate-200 leading-relaxed" }, highlighted)
    );
}

function liveResult(result) {
    return div({ class: "live-result mt-3 p-4 text-sm bg-slate-50 dark:bg-slate-950/50 rounded-xl border border-dashed border-slate-300 dark:border-slate-700" },
        p({ class: "text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-3" }, "Live result"),
        result
    );
}

// Shows the source of an example and runs that same source
function liveExample({ setup = [], view, result = view }) {
    const parts = view ? [...setup, view] : setup;
    return [codeBlock(parts.map(sourceOf).join("\n\n")), liveResult(result())];
}

function apiCard({ id, title, tag, tagClasses, borderClasses, intro, methods, methodsTitle = "Chained Methods", example }) {
    return div({ id, class: `api-item scroll-mt-24 p-6 ${CARD} ${borderClasses ?? CARD_BORDER}` },
        div({ class: "flex flex-wrap items-center justify-between gap-x-3 gap-y-2 mb-3" },
            h3({ class: "min-w-0 break-words text-xl font-bold font-mono text-indigo-600 dark:text-indigo-400" }, title),
            span({ class: `px-2.5 py-0.5 text-xs font-semibold rounded-md whitespace-nowrap ${tagClasses ?? "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"}` }, tag)
        ),
        p({ class: "text-sm text-slate-600 dark:text-slate-300 mb-4" }, withCode(intro)),
        h4({ class: "text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2" }, methodsTitle),
        ul({ class: "text-xs font-mono text-slate-700 dark:text-slate-300 break-words space-y-1.5 mb-4 pl-3 border-l-2 border-indigo-200 dark:border-indigo-900/60" },
            methods.map(([name, description]) => li(
                withCode(name, "font-bold"), " — ", withCode(description, INLINE_CODE)
            ))
        ),
        example && liveExample(example)
    );
}

function patternCard({ id, title, intro, example }) {
    return div({ id, class: `scroll-mt-24 p-6 ${CARD} ${CARD_BORDER}` },
        h3({ class: "text-lg font-bold text-slate-900 dark:text-white mb-2" }, title),
        p({ class: "text-xs text-slate-600 dark:text-slate-300 mb-4" }, withCode(intro)),
        liveExample(example)
    );
}

function featureCard(title, text) {
    return div({ class: `p-5 ${CARD} ${CARD_BORDER}` },
        h3({ class: "font-bold text-slate-900 dark:text-white text-base mb-1.5" }, title),
        p({ class: "text-xs text-slate-500 dark:text-slate-400 leading-relaxed" }, withCode(text, INLINE_CODE))
    );
}

function introduction() {
    return docsSection("introduction", sectionTitle("Overview", "Introduction & Philosophy", h1),
        lead(
            strong("hui"),
            " (HTML UI) is an ultra-minimalist, build-free JavaScript library for building reactive web applications without the baggage of complex toolchains, compilers, bundlers, or heavy virtual DOM abstractions."
        ),
        div({ class: "grid grid-cols-1 md:grid-cols-3 gap-4 mb-8" },
            featureCard("⚡ Zero Build Steps", "No Webpack, Vite, Babel, or npm required. Import with a single standard `<script src=\"hui.js\">` tag and start coding instantly."),
            featureCard("🔗 Fluent Builder API", "Pure JavaScript composition instead of JSX or template strings. Classes and attributes go first, then the children, and events are chained: `.$onClick()`."),
            featureCard("🎯 Deterministic Updates", "A crystal-clear reactivity model: keep your state in signals, and hui updates only the parts of the page that read them.")
        )
    );
}

function quickStart() {
    return docsSection("quick-start", sectionTitle("Getting Started", "Quick Start Guide"),
        lead(withCode("Getting started with hui takes less than a minute. Create a basic HTML file, include `hui.js`, and register your first reactive component:", INLINE_CODE)),
        codeBlock(quickStartSource(), "index.html"),
        // This example has no classes, so give it the look of an unstyled page
        div({ class: "[&_h1]:text-2xl [&_h1]:font-bold [&_button]:mt-2 [&_button]:px-2 [&_button]:py-0.5 [&_button]:border [&_button]:border-slate-400 [&_button]:rounded" }, liveResult(counter()))
    );
}

function note(...children) {
    return p({ class: "text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-4" }, ...children);
}

function reactivityModel() {
    const step = (title, ...text) => li(strong(title), ": ", ...text);
    const call = text => code({ class: "font-mono font-bold" }, text);

    return docsSection("reactivity-model", sectionTitle("Architecture", "Reactivity & Signals"),
        lead(
            "Unlike React, ",
            strong("hui"),
            " has no virtual DOM. Components run once and create real elements; signals then update only what reads them:"
        ),
        div({ class: "p-5 bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/50 rounded-xl mb-6" },
            h4({ class: "font-bold text-indigo-900 dark:text-indigo-200 text-sm mb-2" }, "The hui Reactivity Cycle"),
            ol({ class: "list-decimal list-inside space-y-1.5 text-xs text-indigo-800 dark:text-indigo-300" },
                step("Application Registration", call("newApp(component, selector)"), " runs the component once and mounts it to the DOM."),
                step("State Modification", "Event handlers change a signal with ", call("set()"), ", ", call("update()"), " or ", call("change()"), "."),
                step("Precise Update", "The texts, classes, and lists that read that signal change. Everything else keeps its focus, scroll, and content.")
            )
        ),
        h3({ class: "text-lg font-bold text-slate-900 dark:text-white mb-2" }, "Two rules to remember"),
        note(withCode("Pass a signal or a function, not its value. `count()` reads the value once, so the page would never change:")),
        div({ class: "mb-6" }, codeBlock(`p("Count: ", count)                     // updates
p(() => \`Count: \${count()} items\`)      // updates
p(\`Count: \${count()} items\`)            // fixed: read only once`)),
        note(withCode("Modify objects and arrays only inside `change()`, or replace them with `update()`. Signals do not notice other changes:")),
        div({ class: "mb-6" }, codeBlock(`users.change(list => { list.push(ana); });  // updates
users.update(list => [...list, ana]);       // updates
users().push(ana);                          // unnoticed

// Change one item
users.change(list => { list.find(user => user.id === id).name = name; });`)),
        note("State that belongs to one component is a signal declared inside its function.")
    );
}

function modules() {
    return docsSection("modules", sectionTitle("Large Apps", "Scripts & Modules"),
        lead(withCode("With a plain `<script>`, every hui function is global. That suits small pages, but your own scripts cannot declare `let form` or `const main`. In larger apps, split the code into native modules, which need no build step either:", INLINE_CODE)),
        codeBlock(`// main.js, loaded with <script type="module" src="./main.js"></script>
import { newApp } from "./hui.module.js";
import { usersPage } from "./pages/users.js";

newApp(usersPage, "#app");`, "main.js"),
        div({ class: "mt-4 mb-4" }, codeBlock(`import { div, each, h1, p, signal } from "../hui.module.js";

const users = signal([{ id: 1, name: "Ana" }]);

export function usersPage() {
    return div(
        h1("Users"),
        each(users, "id", user => p(user.name))
    );
}`, "pages/users.js")),
        note(withCode("The editor suggests names and values without any setup. To see mistakes underlined in VS Code too, write `// @ts-check` in the first line of a file. If the file uses the global functions instead of importing them, tell the editor where they are:")),
        div({ class: "mb-4" }, codeBlock(`// @ts-check
/// <reference path="./hui.js" />

button("Save").$onClik(save); // Property '$onClik' does not exist. Did you mean '$onClick'?`)),
        note(withCode("Keep `hui.js` next to `hui.module.js`. Browsers only load modules over HTTP, so use a local server instead of opening the file directly.")),
        note(withCode("For a smaller download, the published site has compressed files: `dist/hui.min.js` for a plain `<script>`, and `dist/hui.module.min.js` to import everything from one file. Both include the optional files, except `hui-test.js` and `hui-dev.js`. `dist/hui-core.min.js` only has `hui.js`. They are optional: the normal files work without any build."))
    );
}

function asynchronous() {
    const title = text => h3({ class: "mt-6 text-lg font-bold text-slate-900 dark:text-white mb-2" }, text);

    return docsSection("async", sectionTitle("Large Apps", "Waits, Failures & Loading"),
        lead(withCode("Asking a server for something can take long, fail, or never end. `hui-data.js` keeps each of those states in signals, so the page only has to say what to show in each one.", INLINE_CODE)),
        ul({ class: "mb-4 list-disc list-inside space-y-1.5 text-sm text-slate-600 dark:text-slate-300" },
            li(withCode("To read: `resource()`, or `pagedResource()` for long lists. They can try again, because reading twice changes nothing.")),
            li(withCode("To save: `action()`, or `createForm()`. They never try again on their own, because it could be saved twice.")),
            li(withCode("To download a screen: `lazy()`. For mistakes while showing a component: `guard()`."))
        ),

        title("Loading, error, or data"),
        note(withCode("`whenLoaded()` chooses what to show. The texts are yours, so write them once in a function of your app:")),
        codeBlock(`function loaded(resource, view) {
    return whenLoaded(resource, view, {
        delay: 200, // fast answers do not flicker
        loading: () => p("Loading…"),
        error: (error, retry) => div(p(error.message), button("Try again").$onClick(retry))
    });
}

// In any screen
loaded(users, users => ul(each(users, "id", userRow)))

// Several at the same time
loaded([user, notes], (user, notes) => profile(user, notes))`),
        div({ class: "mt-4" }, note(withCode("If the data was already on the page and loading it again fails, the error appears above and the data stays. Try it in "), a({ href: "#api-when-loaded", class: "font-semibold text-indigo-600 dark:text-indigo-400 hover:underline" }, "its example"), ".")),

        title("When there is no answer"),
        note(withCode("Without a limit, a request that is never answered waits forever. With `timeout`, it is cancelled and becomes an error. To use the same limit in every request, call `setRequestDefaults({ timeout: 10000 })` in the main file. This one gives up after 3 seconds:")),
        liveExample({
            setup: ["const slowReport = resource(() => \"report\", (id, { signal }) => new Promise(() => {}), { timeout: 3000 });"],
            view: () =>
                whenLoaded(slowReport, report => p(report), {
                    loading: () => p("Waiting for an answer..."),
                    error: (error, retry) => p(
                        error.name === "TimeoutError" ? "It is taking too long. " : error.message,
                        button({ class: "underline" }, "Try again").$onClick(retry)
                    )
                })
        }),

        title("Cancelling what is being saved"),
        note(withCode("For something long, such as an upload, let the user stop it with `cancelable: true`:")),
        liveExample({
            setup: ["const upload = action((file, { signal }) => new Promise(resolve => setTimeout(() => resolve(`${file} uploaded`), 4000)), { cancelable: true });"],
            view: () =>
                div(
                    button({ class: "mr-2 px-3 py-1.5 rounded-lg bg-indigo-600 text-white disabled:opacity-50", disabled: upload.isRunning }, "Upload")
                        .$onClick(() => upload.run("report.pdf")),
                    when(upload.isRunning, () => button({ class: "underline" }, "Cancel").$onClick(upload.cancel)),
                    p({ class: "mt-2" }, () => upload.isRunning() ? "Uploading..." : upload.result())
                )
        }),
        div({ class: "mt-4" }, note(strong("The server may have saved it anyway. "), withCode("When something is cancelled or runs out of time, the page stops waiting, but nobody can tell what the server did. Load the data again with `refresh()` before letting the user repeat it."))),

        title("Failures of the whole app"),
        note(withCode("Some failures are not of one screen. Handle them once, in the main file:")),
        codeBlock(`onRequestError((error) => {
    if (error.status === 401) logOut(); // canEnter() of the router asks to log in, and comes back
});`, "main.js"),
        div({ class: "mt-4" }, note("Try it in the ", a({ href: "demos/backoffice/", class: "font-semibold text-indigo-600 dark:text-indigo-400 hover:underline" }, "backoffice"), ", with the button “End the session” of its first screen."))
    );
}

function routing() {
    return docsSection("routing", sectionTitle("Large Apps", "Apps with Several Screens"),
        lead(withCode("`hui-router.js` gives each screen its own address, such as `/users/5`. Links change the screen without loading the page again; reloading, sharing an address, Back, and Forward work as in any website. Load it after `hui.js`, or import it as a module:", INLINE_CODE)),
        codeBlock(`import { a, button, div, main, nav, newApp, p, signal } from "./hui.module.js";
import { createRouter, lazy } from "./hui-router.module.js";

const session = signal(null);

const router = createRouter({
    routes: {
        "/": () => p("Home"),
        "/login": lazy(() => import("./pages/login.js"), "loginPage"), // downloaded when it is opened
        "/users": lazy(() => import("./pages/users.js"), "usersPage"),
        "/users/:id": ({ id }) => p("User ", id)
    },
    notFound: ({ path }) => p("There is nothing at ", path),
    onError: (error, retry) => button("This screen failed. Try again").$onClick(retry),
    preload: true, // Downloads a screen when the user points at its link, before the click

    // Returns true, or the address to go to instead. It runs again when the session changes
    canEnter: to => to.route === "/login" || session() ? true : \`/login?next=\${encodeURIComponent(to.url)}\`
});

newApp(() => div(
    nav(a({ href: router.href("/users") }, "Users")),
    main(router.view())
));`, "main.js"),
        ul({ class: "mt-4 mb-4 list-disc list-inside space-y-1.5 text-sm text-slate-600 dark:text-slate-300" },
            li(withCode("`router.view()` — The place where the screens are shown.")),
            li(withCode("`router.href(address)` — The address for a link. Use it instead of relative links, which depend on the current address.")),
            li(withCode("`router.navigate(address, { replace })` — Goes to an address from the code. Returns a promise: `false` if the user decided to stay.")),
            li(withCode("`router.navigateFromHere()` — Inside a component, returns a `navigate()` that does nothing once the user leaves the screen. Use it after saving: `const goTo = router.navigateFromHere()`.")),
            li(withCode("`router.path()`, `router.query()`, `router.isActive(address)` — Read the current address, and update what reads them. `/users` is also active in `/users/5`, except with `{ exact: true }`.")),
            li(withCode("`router.isLoading()` — True while a screen made with `lazy()` is downloading, for example to show a bar.")),
            li(withCode("`router.querySignal(\"q\", \"\")` — A signal connected with `?q=ana`, for searches, filters, and pages that can be shared: `input().$bind(router.querySignal(\"q\", \"\"))`. It keeps the type of its initial value: a text, a number, true or false, or a list of texts. The initial value is not written in the address, and it is used if the address has something invalid. An empty number field is `null`, as in `$bind()`.")),
            li(withCode("`{ replace: false }` — An option of `querySignal()` and `setQuery()`: each change is a step that Back undoes, useful for the number of a page. By default, Back returns to the previous screen.")),
            li(withCode("`router.setQuery({ q: \"ana\", page: null })` — Changes several values of the query at once, and keeps the screen.")),
            li(withCode("`router.confirmLeave(isDirty)` — Inside a component, asks before leaving it while `isDirty()` is true. To ask with your own dialog, pass a second function that returns `true` to leave: see `openDialog()`.")),
            li(withCode("`router.setTitle(title)` — Inside a component, sets the title of the page. With a function, it follows its data: `() => user()?.name ?? \"User\"`.")),
            li(withCode("`router.stop()` — Stops following the address."))
        ),
        h3({ class: "mt-6 text-lg font-bold text-slate-900 dark:text-white mb-2" }, "Sections with a shared part"),
        note(withCode("When several screens share a part, such as the tabs of a user, group them. The `layout` receives the params and the place of its screens, and it is not created again while the user moves between them, so it keeps its data and what was written in it. A group can contain other groups.")),
        div({ class: "mb-4" }, codeBlock(`function userLayout({ id }, view) {
    return div(
        a({ href: router.href(\`/users/\${id}\`) }, "Details"),
        a({ href: router.href(\`/users/\${id}/notes\`) }, "Notes"),
        view
    );
}

// In the routes
"/users/:id": {
    layout: userLayout,
    routes: { "/": userDetails, "/notes": userNotes }
}`)),
        note(withCode("With `preload: true`, pointing at a link or focusing it downloads the file of its screen, but not its data. It does nothing if `canEnter()` does not allow the screen, or if the user asked the browser to save data.")),
        note(withCode("The editor knows the params of each route: in `\"/users/:id\"`, writing `params.idd` is an error, also in the components of `lazy()` that declare their params. In groups inside other groups, only the first two levels are checked. The addresses of `router.href()` are plain text, so a wrong one shows `notFound`.")),
        note("Back and Forward return to the position where each screen was, even if its data arrives later."),
        note(withCode("When the screen changes, the keyboard focus moves to its `h1`, and screen readers announce the title of the page.")),
        note(withCode("`canEnter()` only decides what to show. Anyone can change the code that runs in their browser, so the API must check every permission again.")),
        note("The ", a({
            href: "demos/backoffice/",
            class: "font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
        }, "backoffice demo"), " puts it all together: login, search, tabs, forms, a long list, and errors.")
    );
}

function hosting() {
    const title = text => h3({ class: "mt-6 text-lg font-bold text-slate-900 dark:text-white mb-2" }, text);

    return docsSection("hosting", sectionTitle("Large Apps", "Publishing Clean Addresses"),
        lead(withCode("When someone reloads `/users/5`, the server looks for a file with that name, and there is none. It must answer with your app, which then reads the address and shows the user. How to do it depends on where you publish:", INLINE_CODE)),

        title("Your own server"),
        note(withCode("Answer with `index.html` to every address that is not a file or part of the API. With Express:")),
        codeBlock(`app.use("/api", api);                                          // 1. the API
app.use("/api", (request, response) => response.sendStatus(404));
app.use("/static", express.static("static"));                  // 2. files: JavaScript, CSS, images
app.use("/static", (request, response) => response.sendStatus(404));
app.use((request, response) => response.sendFile(INDEX_HTML)); // 3. everything else: the app`, "server.js"),
        div({ class: "mt-4 mb-4" }, codeBlock(`<!-- index.html: relative addresses start here, whatever the current address is -->
<base href="/">
<script type="module" src="static/main.js"></script>`, "index.html")),
        note(withCode("Pages made by the server, such as `/admin`, can live in the same site: declare them before the last line.")),

        title("GitHub Pages, with one app"),
        note(withCode("GitHub Pages answers with `404.html` when there is no file. Make it a copy of `index.html`, with the folder of the site in both: `<base href=\"/my-repo/\">`.")),

        title("GitHub Pages, with several apps"),
        note(withCode("There is only one `404.html` per site, so it sends each address to its app: `/backoffice/users/5` goes to `/backoffice/?hui-route=/users/5`, and the router restores the original address. Copy the `404.html` of hui and write your folders in `APPS`. This is how the backoffice demo works.")),

        title("On your computer"),
        note(withCode("In the repository of hui, `bun dev` serves the folder like GitHub Pages, with its `404.html`, and reloads the open pages when you save a file. It needs Bun, and it is optional: other simple servers work too, but reloading an inner address may show their error page.")),
        note(withCode("On GitHub Pages, inner addresses answer with status 404 before opening the app. People do not notice, but search engines may not index them."))
    );
}

function testing() {
    return docsSection("testing", sectionTitle("Large Apps", "Testing Your App"),
        lead(withCode("`hui-test.js` uses your components like a person would: it writes, clicks, and waits for the data. The tests run in a normal page, with nothing to install:", INLINE_CODE)),
        codeBlock(`<!-- tests.html -->
<script type="module">
    import { mountTest } from "./hui-test.module.js";
    import { userForm } from "./pages/userForm.js";

    const saved = [];
    const screen = mountTest(() => userForm({ save: user => saved.push(user) }));

    await screen.type(screen.field("Email"), "ana");
    await screen.click(screen.find("button", "Save"));
    console.assert(screen.text().includes("Invalid email"), "It must reject a wrong email");

    await screen.type(screen.field("Email"), "ana@example.com");
    await screen.click(screen.find("button", "Save"));
    await screen.waitFor(() => saved.length === 1);
    screen.remove();
</script>`, "tests.html"),
        div({ class: "mt-4" },
            note(withCode("Find things by what people see, such as the text of a button or the label of a field. The test then keeps working when the classes or the structure change.")),
            note(withCode("If a component fails, the next action of the test fails with the same error.")),
            note(withCode("Pass to the component what it needs from outside, such as `save`, so that the test can use its own instead of the server.")),
            note(withCode("To run them on their own, for example before publishing, open that page with a hidden browser. hui does it with Bun, in `tests/browser.test.js`, which you can adapt: `bun test`."))
        )
    );
}

function debugging() {
    return docsSection("debugging", sectionTitle("Large Apps", "Finding Mistakes"),
        lead(withCode("`hui-dev.js` adds a panel that answers four questions: what has changed, why the page shows something, what is being requested, and what hui warns about.", INLINE_CODE)),
        codeBlock(`<script src="./hui.js"></script>
<script src="./hui-dev.js"></script> <!-- only while you develop -->
<script src="./app.js"></script>`, "index.html"),
        div({ class: "mt-4" }, codeBlock(`// With modules, in the first line
import "./hui-dev.module.js";
import { newApp } from "./hui.module.js";`, "main.js")),
        ul({ class: "mt-4 mb-4 list-disc list-inside space-y-1.5 text-sm text-slate-600 dark:text-slate-300" },
            li(strong("Changes"), withCode(" — Only what is different in each signal, such as `[0].completed: true → false`, how long hui took to update the page, and which components were updated. Point at one to see it in the page, or open a change to see the whole values.")),
            li(strong("Inspect"), withCode(" — Press it and choose something in the page. The panel tells which component created it, which signals it reads with their values, and how many times it was updated. That click does not reach your app, and Escape cancels it. For something that never changes, it explains the closest part that contains it and can change.")),
            li(strong("Requests"), withCode(" — The last 50 loads, saves and connections, with their state, time, retries and error, and if they were shared or data of the cache was shown meanwhile.")),
            li(strong("Warnings"), withCode(" — What hui also writes in the console."))
        ),
        div({ class: "mt-4" },
            note("The panel can be moved by its header, resized from its top left corner, filtered and paused. The changes of the signals that hui uses to work are hidden: check \"Internal\" to see them."),
            note("It only shows what happens, and never changes how your app behaves. While a modal dialog is open, the browser blocks the rest of the page, including the panel."),
            note(withCode("The names come from your code: `const search = signal(\"\")` appears as `search (users.js:22)`, and the state of a resource as `users.isLoading`. If your code is compressed, the names can be wrong.")),
            note(withCode("When something fails, it tells the component and the ones that contain it, such as `userRow (users.js:9) in usersPage (users.js:41)`.")),
            note("If too many parts are updated, a signal is probably read too far out: move the function that reads it closer to the text or class that needs it."),
            note("Do not publish it: it slows the page down and shows your data."),
            note("Try it in the ", a({
                href: "index.html?tab=app-todo&dev",
                class: "font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
            }, "demos"), " or the ", a({
                href: "demos/backoffice/?dev",
                class: "font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
            }, "backoffice"), " with the panel. They also have a button to show it.")
        ),
        h3({ class: "mt-6 text-lg font-bold text-slate-900 dark:text-white mb-2" }, "Warnings in the console"),
        note(withCode("Without the panel, hui already warns about the usual mistakes:")),
        ul({ class: "list-disc list-inside space-y-1.5 text-sm text-slate-600 dark:text-slate-300" },
            li(withCode("A signal used as text, as in `\"Hi \" + name`: that text would never change.")),
            li(withCode("An object or array changed outside `change()`, with `push()` for example: signals only notice a new value.")),
            li(withCode("A field of an item used as text, as in `\"Hi \" + user.name` in the view of `each()`.")),
            li(withCode("Repeated keys in `each()`, and an effect that sets a signal that it also reads."))
        )
    );
}

const SOURCE_FILES = ["hui.js", "hui-data.js", "hui-router.js", "hui-forms.js", "hui-list.js", "hui-dialog.js", "hui-popover.js", "hui-element.js", "hui-test.js", "hui-dev.js"];

// The comment above each function of a file, without its @param and similar lines
async function readFunctions(file) {
    const response = await fetch(`src/${file}`);
    if (!response.ok) throw new Error(`src/${file} is not available`);
    const source = await response.text();

    const functions = source.matchAll(/\/\*\*((?:(?!\*\/)[\s\S])*)\*\/\s*(?:async )?function (\w+)\(/g);
    return [...functions].map(([, comment, name]) => {
        const lines = comment.split("\n").map(line => line.replace(/^\s*\*? ?/, "").trimEnd());
        const end = lines.findIndex(line => line.startsWith("@"));
        return { name, text: lines.slice(0, end === -1 ? undefined : end).join("\n").trim() };
    }).filter(({ text }) => text !== "");
}

// Read from the source when it is opened, so it is never out of date
function functionList(file) {
    const isOpen = signal(false);
    const functions = resource(() => isOpen() && file, readFunctions);

    return details({ class: `p-4 ${CARD} ${CARD_BORDER}` },
        summary({ class: "cursor-pointer font-mono text-sm font-bold text-slate-700 dark:text-slate-200" }, file),
        p({ class: "mt-2 text-sm text-slate-500 dark:text-slate-400" }, () => functions.error() ? `It could not be read: ${functions.error().message}` : functions.isLoading() && "Loading..."),
        ul({ class: "mt-2 text-xs text-slate-700 dark:text-slate-300 break-words space-y-1.5 pl-3 border-l-2 border-indigo-200 dark:border-indigo-900/60" }, each(() => functions() ?? [], "name", item => li(
            code({ class: "font-bold" }, item.name, "()"), " — ", span({ class: "whitespace-pre-line" }, item.text)
        )))
    ).$on("toggle", event => isOpen.set(event.target.open));
}

function internals() {
    const title = text => h3({ class: "mt-6 text-lg font-bold text-slate-900 dark:text-white mb-2" }, text);
    const list = (build, items) => build({
        class: `${build === ol ? "list-decimal" : "list-disc"} list-inside space-y-1.5 text-sm text-slate-600 dark:text-slate-300 mb-4`
    }, items.map(item => li(withCode(item))));

    return docsSection("internals", sectionTitle("Architecture", "How hui Works Inside"),
        lead(withCode("You do not need this to use hui, but it helps to read its code or to change it. Functions such as `createObserver()` are internal: they live inside `createHui()`, and apps cannot call them.", INLINE_CODE)),

        title("Three pieces"),
        list(ul, [
            "Signal: `{ value, observers }`: a value, and who reads it.",
            "Observer: what `createObserver()` creates for each `computed()` and `effect()`: a function, the signals that it read in its last run, and whether it is up to date.",
            "Scope: what `createScope()` creates for each app, row, and effect: it owns whatever is created inside it. When a part of the page disappears, its scope is disposed, with the effects and `onCleanup()` functions inside it. An observer is also a scope."
        ]),

        title("From a change to the page"),
        note(withCode("With `p(\"Count: \", count)`, this is what happens after `count.set(1)`:")),
        list(ol, [
            "When the paragraph was created, `createContent()` left two invisible marks in it, and an effect that shows `count` between them.",
            "That effect ran through `runAs()`, which made it the current observer. When it read `count()`, `track()` subscribed it.",
            "`count.set(1)` stores the value and calls `markOutdated()` for each observer. An effect goes to a queue; a computed only warns those that read it.",
            "`flushUpdates()` empties the queue right after the current code, so several changes update the page once. The outer effects go first, because they may remove the inner ones.",
            "`refresh()` checks each effect. If it depends on a computed, it recalculates it first: if the result is the same, the effect does not run.",
            "`runObserver()` disposes what the previous run created, forgets its signals, and runs the function again. The text between the marks changes, and nothing else."
        ]),

        title("The states of an observer"),
        list(ul, [
            "`CLEAN`: up to date.",
            "`CHECK`: a computed that it reads may have changed. It must be asked before running anything.",
            "`DIRTY`: something that it reads has changed, so it must run."
        ]),

        title("The other files"),
        note(withCode("They use the public functions of `hui.js`, as your app could do, and a few internal ones that they share with it, such as `createItem()` and `connectField()`. `hui-dev.js` receives what happens through `setInspector()`. The files with requests also tell it when each one starts and ends, only if it is loaded.")),

        title("Every function"),
        note("This list comes from the comments of the source code. Open a file to see its functions:"),
        div({ class: "space-y-3" }, SOURCE_FILES.map(functionList))
    );
}

function builtWithHui() {
    const link = (text, url) => a({
        href: url,
        class: "text-sm font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
    }, text);

    return docsSection("built-with-hui", sectionTitle("Proof", "This Page Is Built with hui"),
        lead(withCode("The header, the sidebar, its filter, and every section you are reading are hui components. `docs.html` only has an empty root element, and `docs/docsApp.js` mounts the page on it:", INLINE_CODE)),
        codeBlock("newApp(docsApp, \"#app\");", "docs/docsApp.js"),
        p({ class: "mt-4 mb-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed" }, "The live results below run the same code shown above them, and each interaction updates only what changes."),
        div({ class: "flex flex-wrap gap-x-6 gap-y-2" },
            link("Browse the source of this page", "index.html?tab=app-docs"),
            link("Try the demos, also built with hui", "index.html")
        )
    );
}

function apiReference() {
    return section({ id: "api-reference", class: "scroll-mt-24 space-y-12" },
        div({ class: "border-b border-slate-200 dark:border-slate-800 pb-6" },
            sectionTitle("API Reference", "Element Builders & Methods"),
            p({ class: "text-sm text-slate-500 dark:text-slate-400 mt-2" }, "Every builder returns a real DOM element with methods that return the element itself. It receives its classes and attributes first, which are optional, and then its children. Your own components can do the same."),
            p({ class: "text-sm text-slate-500 dark:text-slate-400 mt-2" }, withCode("All builders have the shared methods below. All except `input()`, `textarea()`, and `img()` have `.$append()`. Children can be elements, text, numbers, arrays, signals, or functions; `null`, `undefined`, and booleans are skipped."))
        ),
        API_ITEMS.map(apiCard)
    );
}

function cookbook() {
    return section({ id: "cookbook", class: "scroll-mt-24 space-y-8" },
        div({ class: "border-b border-slate-200 dark:border-slate-800 pb-6" }, sectionTitle("Guides", "Cookbook & Common Patterns")),
        PATTERNS.map(patternCard)
    );
}

function pageFooter() {
    return footer({ class: "bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 py-6 text-center text-xs text-slate-500 dark:text-slate-400 transition-colors duration-200" },
        div({ class: `${PAGE_WIDTH} px-4 flex flex-col sm:flex-row items-center justify-between gap-2` },
            p(strong("hui"), " — Reactive HTML UI framework for simple web applications."),
            p("Zero external runtime dependencies • Build-free Vanilla JS • ", a({
                href: "#built-with-hui",
                class: "font-semibold hover:underline"
            }, "Built with hui"))
        )
    );
}

function docsApp() {
    effect(() => {
        const isDark = theme() === "dark" || (theme() === "system" && isSystemDark());
        document.documentElement.classList.toggle("dark", isDark);
    });

    return div({ class: "min-h-screen flex flex-col justify-between" },
        div(
            pageHeader(),
            div({ class: `${PAGE_WIDTH} px-4 sm:px-6 lg:px-8 py-8 flex flex-col lg:flex-row gap-8` },
                sidebar(),
                main({ class: "flex-1 min-w-0 space-y-16" },
                    introduction(),
                    quickStart(),
                    reactivityModel(),
                    modules(),
                    asynchronous(),
                    routing(),
                    hosting(),
                    testing(),
                    debugging(),
                    internals(),
                    builtWithHui(),
                    apiReference(),
                    cookbook()
                )
            )
        ),
        pageFooter()
    );
}

// ---------------------------------------------------------------------------
// Navigation
// ---------------------------------------------------------------------------

// Highlights the link of the section being read
function updateActiveSection() {
    // Reading line: 50% of viewport height (captures elements once they reach the upper half/center)
    const readingLine = Math.max(250, window.innerHeight * 0.5);
    const isAtBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 60;
    const ids = NAV_GROUPS.flatMap(group => group.links.map(link => link.id));

    activeSectionId.set(isAtBottom
        ? ids.at(-1)
        : ids.findLast(id => document.getElementById(id).getBoundingClientRect().top <= readingLine) ?? ids[0]);
}

function scrollToAnchor(event) {
    const link = event.target.closest("a[href^='#']");
    const target = link && document.getElementById(link.getAttribute("href").slice(1));
    if (!target || event.ctrlKey || event.metaKey || event.shiftKey) return;

    event.preventDefault();
    target.scrollIntoView({ behavior: "smooth", block: "start" });
    history.pushState(null, "", link.getAttribute("href"));
}

// The browser jumps to the linked section before Tailwind styles the page, which moves it
function scrollToLinkedSection() {
    document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "instant", block: "start" });
}

// ---------------------------------------------------------------------------
// Source code: extraction, copy and highlighting
// ---------------------------------------------------------------------------

// Source of a function, or of what an arrow function returns. Texts are used as they are.
function sourceOf(part) {
    if (typeof part === "string") return part;

    const source = part.toString().replaceAll("\r\n", "\n");
    if (!source.startsWith("() =>")) return source;

    const lines = source.replace("() =>", "").split("\n").filter(line => line.trim() !== "");
    const indentation = lines[0].search(/\S/);
    return lines.map(line => line.slice(indentation)).join("\n");
}

function quickStartSource() {
    const component = sourceOf(counter).split("\n").map(line => line && `        ${line}`).join("\n");

    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>My First hui App</title>
    <script src="./hui.js"></script>
</head>
<body>
    <div id="app"></div>

    <script>
        const count = signal(0);

${component}

        newApp(counter, "#app");
    </script>
</body>
</html>`;
}

async function copyCode(source) {
    try {
        await navigator.clipboard.writeText(source);
        return true;
    } catch {
        return copyWithTextarea(source);
    }
}

// For pages without access to the clipboard API, such as http:// ones
function copyWithTextarea(source) {
    const textarea = document.createElement("textarea");
    textarea.value = source;
    textarea.style.position = "fixed";
    textarea.style.left = "-9999px";
    document.body.append(textarea);
    textarea.select();
    const isCopied = document.execCommand("copy");
    textarea.remove();
    return isCopied;
}

const PLAY_ICON = `<svg class="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>`;
const DOWNLOAD_ICON = `<svg class="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/></svg>`;
const GITHUB_ICON = `<svg class="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24"><path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z"/></svg>`;

function escapeHtml(text) {
    return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// Syntax highlighter for HTML, JS and hui
function highlightCode(raw) {
    const tokens = [
        { type: 'comm', regex: /\/\/[^\n]*/ },
        { type: 'str',  regex: /(?:'[^'\\]*(?:\\.[^'\\]*)*'|"[^"\\]*(?:\\.[^"\\]*)*"|`[\s\S]*?`)/ },
        { type: 'tag',  regex: /<!DOCTYPE\s+\w+>|<\/?[a-zA-Z][\w-]*(?:\s+[^>]*?)?\/?>/ },
        { type: 'kw',   regex: /\b(?:function|return|let|const|var|if|else|for|typeof|new|async|await|import|export|from)\b/ },
        { type: 'num',  regex: /\b\d+\b/ },
        { type: 'hui',  regex: /\b(?:div|h1|p|header|nav|main|section|aside|footer|ul|ol|li|h2|h3|h4|pre|code|strong|a|button|input|table|thead|tbody|tr|th|td|label|span|dialog|img|fieldset|legend|details|summary|article|figure|figcaption|small|em|hr|br|caption|tfoot|form|textarea|select|option|newApp|signal|computed|effect|each|when|onCleanup|tag|resource|action|createRouter|guard|refresh|clearCache|createForm|virtualList|openDialog|menu|popover|listen|mediaSignal|lazy|pagedResource|storedSignal|liveSignal|whenLoaded|onRequestError|setRequestDefaults|mountTest)\b|\$(?:class|append|style|attr|on|animate|onClick|onSubmit|onInput|onChange|onKeyDown|bind|field|form|error|prop|value|checked)\b/ }
    ];

    const masterRegex = new RegExp(tokens.map(t => "(" + t.regex.source + ")").join("|"), "g");
    let lastIndex = 0;
    let result = "";

    for (const match of raw.matchAll(masterRegex)) {
        const text = match[0];
        const { type } = tokens[tokens.findIndex((t, i) => match[i + 1] !== undefined)];

        result += escapeHtml(raw.slice(lastIndex, match.index));
        result += type === "tag" ? highlightTag(text) : `<span class="tok-${type}">${escapeHtml(text)}</span>`;
        lastIndex = match.index + text.length;
    }

    result += escapeHtml(raw.slice(lastIndex));
    return result;
}

function highlightTag(text) {
    const parts = text.match(/^(<\/?)([\w-]+)([\s\S]*?)(\/?>)$/);
    if (!parts) return `<span class="tok-tag">${escapeHtml(text)}</span>`;

    const [, open, name, attributes, close] = parts;
    const highlightedAttributes = attributes.replace(/\s*\b([\w-]+)=("[^"]*"|'[^']*')/g, ' <span class="tok-attr">$1</span>=<span class="tok-str">$2</span>');
    return `<span class="tok-comm">${escapeHtml(open)}</span><span class="tok-tag">${name}</span>${highlightedAttributes}<span class="tok-comm">${escapeHtml(close)}</span>`;
}

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------

// Start clean at the top, or at the linked section
if ("scrollRestoration" in history) history.scrollRestoration = "manual";

listen(window, "scroll", updateActiveSection, { passive: true });
listen(document, "click", scrollToAnchor);
listen(window, "load", scrollToLinkedSection);

newApp(docsApp, "#app");
newApp(clicker, "#clicker"); // Example of the newApp() section, mounted inside the page
updateActiveSection();
