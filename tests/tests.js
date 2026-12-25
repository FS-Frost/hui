// Tests of the files of src/. Run "bun test", or open tests/index.html in a browser. With ?min, it uses the compressed file.

const tests = [];
const test = (name, run) => tests.push({ name, run });

const sandbox = document.getElementById("sandbox");
let loggedErrors = [];
let loggedWarnings = [];

function mount(component) {
    return newApp(component, "#sandbox");
}

function find(selector) {
    return sandbox.querySelector(selector);
}

function equal(actual, expected) {
    const [actualText, expectedText] = [actual, expected].map(value => JSON.stringify(value));
    if (actualText !== expectedText) throw new Error(`expected ${expectedText}, got ${actualText}`);
}

function throws(run, text) {
    try {
        run();
    } catch (error) {
        if (!error.message.includes(text)) throw new Error(`unexpected error: ${error.message}`, { cause: error });
        return;
    }
    throw new Error(`expected an error with "${text}"`);
}

// --- Signals ---

test("signal: reads, sets and updates", () => {
    const count = signal(1);
    count.set(2);
    count.update(value => value + 1);
    equal([count(), count.peek()], [3, 3]);
});

test("signal: warns once when an object was changed in place", () => {
    const list = signal([1]);
    list.update(items => { items.push(2); return items; });
    list.update(items => items);
    equal([loggedWarnings.length, loggedWarnings[0][0].includes("use change() instead")], [1, true]);
    list.update(items => [...items, 3]);
    signal(1).set(1);
    equal(loggedWarnings.length, 1);
});

test("change: modifies a draft at any depth, and copies only what changes", () => {
    const original = { list: [{ id: 1, tags: ["a"] }, { id: 2, tags: ["b"] }], other: { x: 1 } };
    const state = signal(original);
    state.change((draft) => {
        draft.list.find(({ id }) => id === 2).tags.push("c");
        delete draft.other.y;
    });
    equal(state(), { list: [{ id: 1, tags: ["a"] }, { id: 2, tags: ["b", "c"] }], other: { x: 1 } });
    equal(original.list[1].tags, ["b"]);
    equal([state().list[0] === original.list[0], state().other === original.other, state().list === original.list], [true, true, false]);
});

test("change: the methods of lists work, and what is moved is kept", () => {
    const original = [{ id: 3 }, { id: 1 }, { id: 2 }];
    const list = signal(original);
    list.change((items) => {
        items.sort((a, b) => a.id - b.id);
        items.splice(1, 1);
        items.unshift({ id: 0, last: items.at(-1) });
        items[0].last.name = "three";
        items.length = 2;
    });
    equal(list(), [{ id: 0, last: { id: 3, name: "three" } }, { id: 1 }]);
    equal([original, list()[1] === original[1]], [[{ id: 3 }, { id: 1 }, { id: 2 }], true]);
    list.change((items) => { items[0] = { ...items[0], id: 5 }; });
    equal(list()[0], { id: 5, last: { id: 3, name: "three" } });
    list()[0].last.name = "a normal object"; // And not a draft that is over

    list.change((items) => {
        items.push({ inner: { first: items[0] } });
        items.at(-1).id = 9;
    });
    equal(list().at(-1).inner.first.id, 5);
});

test("change: updates only the rows that changed, and stores a storedSignal()", () => {
    localStorage.removeItem("test-change");
    const list = storedSignal("test-change", [{ id: 1, name: "a" }, { id: 2, name: "b" }]);
    const runs = [];
    mount(() => ul(each(list, "id", item => li(() => { runs.push(item().id); return item().name; }))));
    list.change((items) => { items[1].name = "c"; });
    flushUpdates();
    equal([runs, find("ul").textContent, JSON.parse(localStorage.getItem("test-change"))[1].name], [[1, 2, 2], "ac", "c"]);
    localStorage.removeItem("test-change");
});

test("change: without changes, or with an error, the value stays the same", () => {
    const original = { name: "Ana", list: [1] };
    const state = signal(original);
    state.change((draft) => { draft.name = "Ana"; draft.list.map(n => n); });
    throws(() => state.change((draft) => { draft.name = "Eva"; throw new Error("boom"); }), "boom");
    equal([state() === original, original.name, loggedWarnings.length], [true, "Ana", 0]);
    state.change(draft => ({ ...draft, name: "Eva" }));
    equal([state() === original, loggedWarnings[0][0].includes("use update()")], [true, true]);
});

test("change: explains what it cannot modify", async () => {
    const state = signal({ tags: new Set(["a"]), day: new Date(0) });
    throws(() => state.change((draft) => { draft.tags.add("b"); }), "cannot modify a Set");
    state.change((draft) => { draft.tags = new Set([...draft.tags, "b"]); draft.same = draft.tags; });
    equal([[...state().tags], state().same === state().tags, state().day.getTime()], [["a", "b"], true, 0]);
    throws(() => signal(1).change(() => {}), "use set() or update()");
    throws(() => state.change(async () => {}), "cannot be async");
    let late;
    state.change((draft) => { late = draft; });
    throws(() => { late.x = 1; }, "only works until it ends");
});

test("effect: runs now and after each change", () => {
    const count = signal(0);
    const seen = [];
    effect(() => { seen.push(count()); });
    count.set(1);
    flushUpdates();
    count.set(1);
    flushUpdates();
    equal(seen, [0, 1]);
});

test("effect: several changes cause one update", async () => {
    const first = signal(0);
    const second = signal(0);
    let runs = 0;
    effect(() => { first(); second(); runs++; });
    first.set(1);
    first.set(2);
    second.set(1);
    equal(runs, 1);
    await Promise.resolve();
    equal(runs, 2);
});

test("effect: stops, and forgets signals it no longer reads", () => {
    const isOn = signal(true);
    const value = signal(0);
    let runs = 0;
    const stop = effect(() => { runs++; if (isOn()) value(); });
    isOn.set(false);
    flushUpdates();
    value.set(1);
    flushUpdates();
    equal(runs, 2);
    stop();
    isOn.set(true);
    flushUpdates();
    equal(runs, 2);
});

test("effect: cleans up before running again and when stopped", () => {
    const count = signal(0);
    const log = [];
    const stop = effect(() => {
        const value = count();
        onCleanup(() => log.push(value));
    });
    count.set(1);
    flushUpdates();
    stop();
    equal(log, [0, 1]);
});

test("effect: an error does not stop the others, and it can recover", () => {
    const count = signal(0);
    const seen = [];
    effect(() => { if (count() === 1) throw new Error("boom"); seen.push(`a${count()}`); });
    effect(() => { seen.push(`b${count()}`); });
    count.set(1);
    flushUpdates();
    count.set(2);
    flushUpdates();
    equal(seen, ["a0", "b0", "b1", "a2", "b2"]);
    equal(loggedErrors.length, 1);
});

test("effect: an endless update is reported", () => {
    const count = signal(0);
    effect(() => count.set(count() + 1));
    throws(flushUpdates, "endless update");
});

test("untracked: reads without subscribing", () => {
    const count = signal(0);
    let runs = 0;
    effect(() => { untracked(count); runs++; });
    count.set(1);
    flushUpdates();
    equal(runs, 1);
});

test("computed: is lazy and recalculated only when needed", () => {
    const count = signal(1);
    let runs = 0;
    const double = computed(() => { runs++; return count() * 2; });
    equal(runs, 0);
    equal([double(), double(), runs], [2, 2, 1]);
    count.set(2);
    equal([double(), runs], [4, 2]);
});

test("computed: an equal result does not update its readers", () => {
    const count = signal(1);
    const isPositive = computed(() => count() > 0);
    const seen = [];
    effect(() => { seen.push(isPositive()); });
    count.set(2);
    flushUpdates();
    count.set(-1);
    flushUpdates();
    count.set(5);
    flushUpdates();
    equal(seen, [true, false, true]);
});

test("computed: its readers never see half-updated values", () => {
    const count = signal(1);
    const double = computed(() => count() * 2);
    const triple = computed(() => count() * 3);
    const seen = [];
    effect(() => { seen.push(`${count()} ${double()} ${triple()}`); });
    count.set(2);
    flushUpdates();
    equal(seen, ["1 2 3", "2 4 6"]);
});

test("computed: throws its error to the reader, and recovers", () => {
    const count = signal(0);
    const safe = computed(() => { if (count() === 1) throw new Error("boom"); return count(); });
    const seen = [];
    effect(() => { seen.push(safe()); });
    count.set(1);
    flushUpdates();
    throws(safe, "boom");
    count.set(2);
    flushUpdates();
    equal(seen, [0, 2]);
});

test("computed: cannot read itself", () => {
    const loop = computed(() => loop());
    throws(loop, "cannot read itself");
});

test("computed: created in a removed component, it can still be read", () => {
    const count = signal(1);
    let double;
    const unmount = mount(() => { double = computed(() => count() * 2); return p(double); });
    unmount();
    count.set(2);
    const seen = [];
    effect(() => { seen.push(double()); });
    count.set(3);
    flushUpdates();
    equal(seen, [4, 6]);
});

// --- Builders ---

test("children: text, numbers, elements and arrays; empty values are skipped", () => {
    mount(() => div("a", 1, [strong("b"), ["c"]], null, undefined, true, false));
    equal(sandbox.innerHTML, "<div>a1<strong>b</strong>c</div>");
});

test("children: text is never read as HTML", () => {
    const name = signal("<img src=x>");
    mount(() => p(name, "<b>"));
    equal([find("img"), find("p").textContent], [null, "<img src=x><b>"]);
});

test("children: a signal or function updates only its text", () => {
    const count = signal(0);
    mount(() => p("Count: ", count, () => ` (${count() * 2})`));
    const element = find("p");
    count.set(2);
    flushUpdates();
    equal([find("p") === element, element.textContent], [true, "Count: 2 (4)"]);
});

test("children: a function can return elements, arrays or nothing", () => {
    const step = signal(0);
    mount(() => div(() => [null, strong("x"), [span("y"), "z"]][step()], "!"));
    const seen = [find("div").textContent];
    for (const next of [1, 2, 0]) {
        step.set(next);
        flushUpdates();
        seen.push(find("div").textContent);
    }
    equal(seen, ["!", "x!", "yz!", "!"]);
});

test("$class: keeps fixed classes and swaps the reactive ones", () => {
    const isOn = signal(true);
    mount(() => div().$class("a b").$class(() => isOn() ? "on" : "off x"));
    const seen = [find("div").className];
    isOn.set(false);
    flushUpdates();
    seen.push(find("div").className);
    equal(seen, ["a b on", "a b off x"]);
});

test("$attr and $style: fixed and reactive", () => {
    const isBusy = signal(true);
    mount(() => button("x").$attr("id", "save").$attr("disabled", isBusy).$attr("aria-label", "Save")
        .$style("width", () => isBusy() ? "10px" : "20px").$style("--gap", "1px"));
    const element = find("#save");
    equal([element.disabled, element.style.width, element.style.getPropertyValue("--gap")], [true, "10px", "1px"]);
    isBusy.set(false);
    flushUpdates();
    equal([element.disabled, element.style.width, element.getAttribute("aria-label")], [false, "20px", "Save"]);
});

test("$on and $onSubmit: handle events; submitting does not reload", () => {
    const seen = [];
    mount(() => form(button("Send")).$onSubmit(() => seen.push("submit")).$on("custom", () => seen.push("custom")));
    find("form").dispatchEvent(new Event("custom"));
    find("button").click();
    equal(seen, ["custom", "submit"]);
});

test("input: writing keeps the cursor", () => {
    const text = signal("abcd");
    mount(() => input().$value(text).$onInput(e => text.set(e.target.value)));
    const element = find("input");
    element.focus();
    element.value = "abXcd";
    element.setSelectionRange(3, 3);
    element.dispatchEvent(new Event("input"));
    flushUpdates();
    equal([text(), element.selectionStart, document.activeElement === element], ["abXcd", 3, true]);
    text.set("");
    flushUpdates();
    equal(element.value, "");
});

test("select: keeps its value when the options arrive later", async () => {
    const roles = signal([]);
    const role = signal("b");
    mount(() => select(each(roles, x => x, x => option({ value: x }, x))).$value(role).$onChange(e => role.set(e.target.value)));
    roles.set(["a", "b", "c"]);
    await new Promise(resolve => setTimeout(resolve));
    equal(find("select").value, "b");
    role.set("c");
    flushUpdates();
    equal(find("select").value, "c");
});

test("textarea and checkbox: follow their signals", () => {
    const notes = signal("x");
    const isOn = signal(false);
    mount(() => div(textarea().$value(notes), input({ type: "checkbox" }).$checked(isOn)));
    notes.set("y");
    isOn.set(true);
    flushUpdates();
    equal([find("textarea").value, find("input").checked], ["y", true]);
});

test("input: a rejected value does not stay in the field", () => {
    const age = signal("1");
    const isOn = signal(false);
    mount(() => div(
        input().$value(age).$onInput(e => { if (/^\d*$/.test(e.target.value)) age.set(e.target.value); }),
        input({ type: "checkbox" }).$checked(isOn).$onChange(() => {})
    ));
    const [field, checkbox] = sandbox.querySelectorAll("input");
    const write = (value) => {
        field.focus();
        field.value = value;
        field.setSelectionRange(value.length, value.length);
        field.dispatchEvent(new Event("input"));
        flushUpdates();
    };
    write("1a");
    equal([age(), field.value, field.selectionStart], ["1", "1", 1]);
    write("12");
    equal([age(), field.value], ["12", "12"]);
    checkbox.click();
    equal([isOn(), checkbox.checked], [false, false]);
});

test("input: a number can be written step by step", () => {
    const price = signal(1);
    mount(() => input({ type: "number" }).$attr("step", "any").$value(price).$onInput(e => price.set(Number(e.target.value))));
    const field = find("input");
    field.focus();
    field.value = "1.0";
    field.dispatchEvent(new Event("input"));
    flushUpdates();
    equal([price(), field.value], [1, "1.0"]);
    price.set(7);
    flushUpdates();
    equal(field.value, "7");
});

test("tag: creates any HTML, SVG or custom element", () => {
    const radius = signal(5);
    mount(() => div(
        tag("fieldset", tag("legend", "Contact"), input()).$class("box"),
        tag("svg", tag("linearGradient"), tag("circle").$attr("r", radius)).$attr("viewBox", "0 0 10 10").$class("icon"),
        tag("my-element", "x").$attr("id", "custom")
    ));
    radius.set(3);
    flushUpdates();
    equal(
        [find("fieldset.box legend").textContent, find("svg.icon") instanceof SVGSVGElement, find("circle").r.baseVal.value, find("linearGradient") instanceof SVGLinearGradientElement, find("#custom").textContent],
        ["Contact", true, 3, true, "x"]
    );
});

// --- Web components ---

/** A web component that remembers what it received. Its events are up to each test. */
const createTestElement = () => class extends HTMLElement {
    #data = null;
    get data() { return this.#data; }
    set data(value) { this.#data = value; }
};

customElements.define("test-field", class extends createTestElement() {
    value = "";
    checked = false;
    choose(name, value, event) {
        this[name] = value;
        this.dispatchEvent(new Event(event, { bubbles: true }));
    }
});

test("$prop: gives objects to a web component, and follows the signals", () => {
    const points = signal([1, 2]);
    mount(() => tag("test-field", { id: "chart" }).$prop("data", points));
    const chart = find("#chart");
    equal([chart.data, chart.hasAttribute("data")], [[1, 2], false]);
    points.set([3]);
    flushUpdates();
    equal(chart.data, [3]);
});

test("$prop: waits for the web components whose code arrives later", async () => {
    const points = signal([1]);
    let detached;
    mount(() => {
        detached = tag("test-late").$prop("data", points);
        return tag("test-late").$prop("data", points);
    });
    points.set([2]);
    flushUpdates();
    customElements.define("test-late", createTestElement());
    await settle();
    equal([find("test-late").data, Object.hasOwn(find("test-late"), "data"), detached.data], [[2], false, [2]]);
    points.set([3]);
    flushUpdates();
    equal(find("test-late").data, [3]);
});

test("$prop: explains what to use for the value of a field", () => {
    throws(() => input().$prop("value", "a"), "input().$value(value)");
});

test("attributes: an object or a list is an error that names $prop()", () => {
    throws(() => tag("test-field", { data: [1] }), '.$prop("data", value)');
    throws(() => tag("test-field").$attr("data", { a: 1 }), '.$prop("data", value)');
});

test("$bind: connects a web component in both directions", () => {
    const text = signal("a");
    const isOn = signal(true);
    const amount = signal(1);
    const day = signal(null);
    mount(() => div(
        tag("test-field", { id: "text" }).$bind(text),
        tag("test-field", { id: "switch" }).$bind(isOn),
        tag("test-field", { id: "amount" }).$bind(amount),
        tag("test-field", { id: "day" }).$bind(day, { property: "data", event: "day-chosen" })
    ));
    equal([find("#text").value, find("#switch").checked, find("#amount").value, find("#day").data], ["a", true, 1, null]);
    find("#text").choose("value", "b", "input");
    find("#switch").choose("checked", false, "change");
    find("#amount").choose("value", "25", "input");
    find("#day").choose("data", { day: 1 }, "change");
    equal([text(), isOn(), amount(), day()], ["b", false, 25, null]);
    find("#day").choose("data", { day: 2 }, "day-chosen");
    equal(day(), { day: 2 });
    text.set("c");
    flushUpdates();
    equal(find("#text").value, "c");
});

test("$bind: a list that a web component sends twice is saved once, without warnings", () => {
    const chosen = signal([]);
    mount(() => tag("test-field").$bind(chosen));
    const list = [1];
    find("test-field").choose("value", list, "input");
    find("test-field").choose("value", list, "change");
    equal([chosen(), loggedWarnings.length], [[1], 0]);
});

test("$field: connects a web component with a form, with its errors", () => {
    const contact = createForm({ initial: { name: "" }, validate: ({ name }) => name ? {} : { name: "Required" }, save: () => {} });
    mount(() => div(tag("test-field", input({ id: "inside" })).$field(contact, "name"), input({ id: "other" })));
    const field = find("test-field");
    find("#inside").dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: field }));
    flushUpdates();
    equal(field.hasAttribute("aria-invalid"), false);
    find("#inside").dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: find("#other") }));
    flushUpdates();
    equal([field.getAttribute("aria-invalid"), contact.error("name")()], ["true", "Required"]);
    field.choose("value", "Ana", "input");
    flushUpdates();
    equal([contact.values(), field.hasAttribute("aria-invalid")], [{ name: "Ana" }, false]);
});

test("tag: creates the SVG version of the elements that are also HTML", () => {
    mount(() => tag("svg", tag("svg:title", "Home"), tag("svg:a", { href: "/x" }, tag("circle"))));
    equal([find("title") instanceof SVGTitleElement, find("a") instanceof SVGAElement, find("a").getAttribute("href")], [true, true, "/x"]);
});

// --- each and when ---

const rowTexts = () => [...sandbox.querySelectorAll("li")].map(row => row.textContent).join("");
const toItems = text => [...text].map(id => ({ id }));

test("each: adds, removes and sorts keeping the elements", () => {
    let items = Object.fromEntries(toItems("abcdef").map(item => [item.id, item]));
    const pick = text => [...text].map(id => items[id]);
    const list = signal(pick("abc"));
    mount(() => ul(li("<"), each(list, item => item.id, item => li(item().id)), li(">")));
    const original = Object.fromEntries([...sandbox.querySelectorAll("li")].map(row => [row.textContent, row]));

    for (const next of ["cab", "bdac", "", "fedcba", "acf", "abcdef"]) {
        list.set(pick(next));
        flushUpdates();
        equal(rowTexts(), `<${next}>`);
        if (next === "cab") equal([...sandbox.querySelectorAll("li")].every(row => original[row.textContent] === row), true);
    }
});

test("each: replacing an item keeps its element and updates its content", () => {
    const list = signal([{ id: 1, name: "a" }, { id: 2, name: "b" }]);
    mount(() => ul(each(list, item => item.id, item => li(() => item().name))));
    const [first, second] = sandbox.querySelectorAll("li");
    list.update(items => items.map(item => item.id === 2 ? { ...item, name: "c" } : item));
    flushUpdates();
    const rows = sandbox.querySelectorAll("li");
    equal([rows[0] === first, rows[1] === second, rowTexts()], [true, true, "ac"]);
});

test("each: cleans up the elements it removes", () => {
    const list = signal(toItems("ab"));
    const removed = [];
    const unmount = mount(() => ul(each(list, item => item.id, item => {
        const { id } = item();
        onCleanup(() => removed.push(id));
        return li(id);
    })));
    list.update(items => items.slice(1));
    flushUpdates();
    equal(removed, ["a"]);
    unmount();
    equal(removed, ["a", "b"]);
});

test("each: reading a signal in a view does not rebuild the list", () => {
    const list = signal(toItems("ab"));
    const mark = signal("!");
    let views = 0;
    mount(() => ul(each(list, item => item.id, item => { views++; mark(); return li(item().id, mark); })));
    mark.set("?");
    flushUpdates();
    equal([views, rowTexts()], [2, "a?b?"]);
});

test("each: a wrong element or repeated key is reported and the rest is shown", () => {
    const list = signal([{ id: 1 }, { id: 1 }, { id: 2 }, { id: 3 }]);
    mount(() => ul(each(list, item => item.id, item => {
        if (item().id === 2) throw new Error("boom");
        return li(String(item().id));
    })));
    equal([rowTexts(), loggedErrors.length], ["13", 2]);
});

test("each: nested lists", () => {
    const groups = signal([{ id: 1, items: ["a", "b"] }, { id: 2, items: ["c"] }]);
    mount(() => div(each(groups, group => group.id, group => ul(each(() => group().items, x => x, x => li(x))))));
    equal(rowTexts(), "abc");
    groups.update(list => [...list].reverse());
    flushUpdates();
    equal(rowTexts(), "cab");
});

test("each: a row keeps its own state when its item changes", () => {
    const list = signal([{ id: 1, name: "a" }, { id: 2, name: "b" }]);
    mount(() => ul(each(list, item => item.id, item => {
        const isOpen = signal(false);
        return li(button("Open").$onClick(() => isOpen.set(true)), input(), when(isOpen, () => strong(() => item().name)));
    })));
    find("button").click();
    find("input").value = "draft";
    list.update(items => items.map(item => ({ ...item, name: item.name.toUpperCase() })).reverse());
    flushUpdates();
    equal([find("strong").textContent, sandbox.querySelectorAll("input")[1].value], ["A", "draft"]);
});

test("each: item.name follows its field, and the key can be the name of a field", () => {
    const users = signal([{ id: 1, name: "Ana", isActive: false }, { id: 2, name: "Bea" }]);
    let views = 0;
    mount(() => ul(each(users, "id", (user) => {
        views++;
        return li({ title: user.name, class: () => user.isActive() ? "active" : "" }, user.name, " ", user.nick);
    })));
    const [first] = sandbox.querySelectorAll("li");
    users.update(list => list.map(user => user.id === 1 ? { ...user, name: "Eva", isActive: true, nick: "E" } : user));
    flushUpdates();
    equal([first.textContent, first.title, first.className, views], ["Eva E", "Eva", "active", 2]);
    equal(find("li") === first, true);
});

test("each: the fields of an item can have the names that functions use, and it still works as a function", () => {
    let item;
    mount(() => each([{ id: 1, name: "Ana", length: 3, call: "yes", peek: "field" }], "id", (current) => { item = current; return p("x"); }));
    equal([item.name(), item.length(), item.call(), item.peek().peek, item().id, item.name.peek()], ["Ana", 3, "yes", "field", 1, "Ana"]);
    mount(() => each([{ id: 1 }], "id", (current) => { item = current; return p("x"); }));
    equal([item.name(), item.call(null).id, item.then], [undefined, 1, undefined]);
    mount(() => each(["ab"], text => text, (current) => { item = current; return p(current); }));
    equal([find("p").textContent, item()], ["ab", "ab"]);
});

test("each: a field used as text warns that it will not change", () => {
    mount(() => each([{ id: 1, name: "Ana" }], "id", user => p(`Hi ${user.name}`)));
    equal([find("p").textContent, loggedWarnings.length, loggedWarnings[0][0].includes("used as text")], ["Hi Ana", 1, true]);
});

test("when: gives the value to its view, which runs once while it is met", () => {
    const user = signal(null);
    let views = 0;
    mount(() => when(user, (current) => { views++; return p(current.name); }, () => p("nobody")));
    equal(find("p").textContent, "nobody");
    user.set({ name: "Ana" });
    flushUpdates();
    const element = find("p");
    user.set({ name: "Bea" });
    flushUpdates();
    equal([element.textContent, find("p") === element, views], ["Bea", true, 1]);
});

test("when: its view never sees a value that does not meet the condition", () => {
    const user = signal({ name: "Ana" });
    const seen = [];
    mount(() => when(user, (current) => {
        effect(() => { seen.push(current().name); });
        onCleanup(() => seen.push(`end ${current().name}`));
        return p(current.name);
    }));
    user.set(null);
    flushUpdates();
    equal([seen, loggedErrors.length, sandbox.textContent], [["Ana", "end Ana"], 0, ""]);
});

test("$bind: connects texts, checkboxes, numbers, lists and radios with a signal, keeping its type", () => {
    const [text, isOn, price, age, role, size] = [signal("a"), signal(false), signal(5), signal(null), signal(2), signal("s")];
    const radio = value => input({ type: "radio", value }).$bind(size);
    mount(() => div(
        input({ id: "text" }).$bind(text), input({ id: "on", type: "checkbox" }).$bind(isOn),
        input({ id: "price", type: "number" }).$bind(price), input({ id: "age", type: "number" }).$bind(age),
        select(option({ value: 1 }, "One"), option({ value: 2 }, "Two")).$bind(role), textarea().$bind(text), radio("s"), radio("m")
    ));
    const [small, medium] = sandbox.querySelectorAll("[type=radio]");
    equal([find("#text").value, find("textarea").value, find("#price").value, find("#age").value, find("select").value, small.checked], ["a", "a", "5", "", "2", true]);

    write("#text", "b");
    write("#price", "7");
    write("#age", "30");
    find("#on").click();
    medium.click();
    find("select").value = "1";
    find("select").dispatchEvent(new Event("change"));
    flushUpdates();
    equal([text(), isOn(), price(), age(), role(), size()], ["b", true, 7, 30, 1, "m"]);
    equal([find("textarea").value, small.checked, small.name !== "" && small.name === medium.name], ["b", false, true]);

    write("#price", "");
    text.set("c");
    isOn.set(false);
    flushUpdates();
    equal([price(), find("#text").value, find("#on").checked], [null, "c", false]);
});

test("$bind: explains what it needs", () => {
    throws(() => input().$bind(computed(() => 1)), "needs a signal that can be changed");
    throws(() => input({ type: "radio" }).$bind(signal("a")), "give a value to the radio");
});

test("$bind: another handler can correct the value", () => {
    const code = signal("");
    mount(() => input().$bind(code).$onInput(() => code.update(text => text.toUpperCase().slice(0, 3))));
    write("input", "abcd");
    equal([code(), find("input").value], ["ABC", "ABC"]);
});

test("$onClick: does not undo the change of a checkbox", () => {
    const isOn = signal(false);
    mount(() => input({ type: "checkbox" }).$bind(isOn).$onClick(() => {}));
    find("input").click();
    flushUpdates();
    equal([isOn(), find("input").checked], [true, true]);
});

test("events: every element has the common ones, and the attributes no longer have methods", () => {
    const events = [];
    const listen = element => element.$onClick(() => events.push("click")).$onInput(() => events.push("input")).$onChange(() => events.push("change")).$onKeyDown(() => events.push("keydown"));
    mount(() => [listen(div(input())), listen(tag("svg"))]);
    for (const name of ["click", "input", "change", "keydown"]) find("input").dispatchEvent(new Event(name, { bubbles: true }));
    find("svg").dispatchEvent(new Event("click"));
    equal(events, ["click", "input", "change", "keydown", "click"]);

    const removed = ["$id", "$type", "$placeholder", "$href", "$target", "$src", "$alt", "$for", "$colSpan"];
    equal([a(), img(), label(), input(), textarea(), td()].flatMap(element => removed.filter(name => name in element)), []);
});

test("class: a list joins its parts, and only updates the ones that change", () => {
    const isActive = signal(true);
    mount(() => div({ class: ["px-3 py-1", isActive() && "rounded", ["a", null, false], () => isActive() ? ["on", "bold"] : "px-3 off"] }));
    equal(find("div").className, "px-3 py-1 rounded a on bold");
    isActive.set(false);
    flushUpdates();
    equal([...find("div").classList].sort(), ["a", "off", "px-3", "py-1", "rounded"]);
    isActive.set(true);
    flushUpdates();
    equal([find("div").classList.contains("px-3"), find("div").classList.contains("off")], [true, false]);
});


test("builders: the methods are shared, and the elements are still the ones of the browser", () => {
    const first = div();
    const second = div();
    equal([first.$class === second.$class, Object.keys(first), first instanceof HTMLDivElement, first.constructor === HTMLDivElement], [true, [], true, true]);
    equal(["$bind" in input(), "$append" in input(), "$bind" in first, "$checked" in textarea(), "$onSubmit" in form(), "$class" in document.createElement("div")], [true, false, false, false, true, false]);
});

test("each: new rows go in their place, among the ones that stay and the ones that move", () => {
    const list = signal([1, 2, 3].map(id => ({ id })));
    mount(() => div(p("before"), each(list, "id", item => li(item.id)), p("after")));
    const [one, two, three] = sandbox.querySelectorAll("li");
    list.set([8, 9, 3, 7, 1, 6, 5].map(id => ({ id })));
    flushUpdates();
    equal(find("div").textContent, "before8937165after");
    equal([sandbox.querySelectorAll("li")[2] === three, sandbox.querySelectorAll("li")[4] === one, two.isConnected], [true, true, false]);
});

test("each: moves only the rows that are needed, whatever the new order is", async () => {
    const list = signal([]);
    mount(() => ul(each(list, "id", item => li(item.id))));
    let moves = new Set();
    const observer = new MutationObserver(records => records.forEach(({ addedNodes }) => addedNodes.forEach(node => moves.add(node))));
    observer.observe(find("ul"), { childList: true });
    const show = async (ids) => {
        moves = new Set();
        list.set(ids.map(id => ({ id })));
        flushUpdates();
        await settle();
        equal([...sandbox.querySelectorAll("li")].map(row => Number(row.textContent)), ids);
        return moves.size;
    };
    const ids = Array.from({ length: 1000 }, (_, id) => id);
    await show(ids);
    equal(await show([...ids.slice(1), 0]), 1);
    equal(await show(ids), 1);
    equal(await show([0, 998, ...ids.slice(2, 998), 1, 999]), 2);
    equal(await show([]), 0);
    for (let round = 0; round < 60; round++) {
        await show(ids.slice(0, 12).filter(() => Math.random() < 0.7).sort(() => Math.random() - 0.5));
    }
    observer.disconnect();
});

test("each: a row that failed is shown when its item is fixed", () => {
    const list = signal([{ id: 1, tags: null }, { id: 2, tags: ["y"] }]);
    mount(() => ul(each(list, item => item.id, item => li(item().tags.join()))));
    equal([rowTexts(), loggedErrors.length], ["y", 1]);
    list.update(items => items.map(item => ({ ...item, tags: item.tags ?? ["x"] })));
    flushUpdates();
    equal(rowTexts(), "xy");
});

test("when: keeps its view while the condition is met", () => {
    const count = signal(0);
    const log = [];
    mount(() => div(when(
        () => count() > 0,
        () => { onCleanup(() => log.push("removed")); return p("Total: ", count); },
        () => "empty"
    )));
    equal(find("div").textContent, "empty");
    count.set(1);
    flushUpdates();
    const element = find("p");
    count.set(2);
    flushUpdates();
    equal([find("p") === element, element.textContent, log], [true, "Total: 2", []]);
    count.set(0);
    flushUpdates();
    equal([find("div").textContent, log], ["empty", ["removed"]]);
});

test("when: removed content no longer reads its signals", () => {
    const user = signal({ name: "Ana" });
    mount(() => div(when(user, () => p(() => user().name))));
    user.set(null);
    flushUpdates();
    equal([sandbox.textContent, loggedErrors.length], ["", 0]);
});

// --- What the page must not lose ---

test("focus, scroll, text and open dialogs survive an update", () => {
    const count = signal(0);
    mount(() => div(
        p(count),
        div(div().$style("height", "900px")).$attr("id", "scroller").$style("height", "50px").$style("overflow", "auto"),
        textarea(),
        dialog(button("ok"), p(count)).$attr("id", "modal")
    ));
    find("#scroller").scrollTop = 200;
    find("textarea").value = "draft";
    find("#modal").showModal();
    find("#modal button").focus();
    count.set(1);
    flushUpdates();
    equal(
        [find("#scroller").scrollTop, find("textarea").value, find("#modal").open, document.activeElement.textContent, find("#modal p").textContent],
        [200, "draft", true, "ok", "1"]
    );
});

test("focus: kept when its row changes or moves", () => {
    const list = signal([{ id: 1, isOn: false }, { id: 2, isOn: false }]);
    mount(() => ul(each(list, item => item.id, item => li(input({ type: "checkbox" }).$checked(() => item().isOn), button("Delete")))));
    sandbox.querySelectorAll("input")[1].focus();
    list.update(items => items.map(item => item.id === 2 ? { ...item, isOn: true } : item));
    flushUpdates();
    equal(document.activeElement === sandbox.querySelectorAll("input")[1], true);
    list.update(items => [...items].reverse());
    flushUpdates();
    equal(document.activeElement === sandbox.querySelectorAll("input")[0], true);
});

test("focus: not moved to a different action", () => {
    const isEditing = signal(false);
    mount(() => div(() => isEditing() ? button("Save") : button("Edit")));
    find("button").focus();
    isEditing.set(true);
    flushUpdates();
    equal(document.activeElement === document.body, true);
});

// --- Apps ---

test("newApp: replaces and removes apps, cleaning up", () => {
    const log = [];
    const component = name => () => { onCleanup(() => log.push(name)); return p(name); };
    mount(component("a"));
    const unmount = mount(component("b"));
    equal([sandbox.textContent, log], ["b", ["a"]]);
    unmount();
    equal([sandbox.textContent, log], ["", ["a", "b"]]);
});

test("newApp: an error is reported without stopping the page", () => {
    mount(() => { throw new Error("boom"); });
    equal([sandbox.textContent, loggedErrors.length], ["", 1]);
});

test("errors: a failing part leaves the rest working", () => {
    const user = signal({ name: "Ana" });
    mount(() => div(p(() => user().name), p("rest")));
    user.set(null);
    flushUpdates();
    equal([sandbox.textContent, loggedErrors.length], ["rest", 1]);
    user.set({ name: "Bea" });
    flushUpdates();
    equal(sandbox.textContent, "Bearest");
});

test("onCleanup: explains where it can be used", () => {
    throws(() => onCleanup(() => {}), "inside a component or an effect");
});

test("listen: stops with its component, or when it is asked to", () => {
    const keys = [];
    const unmount = mount(() => {
        listen(window, "keydown", event => keys.push(event.key));
        return p("Page");
    });
    const send = (key) => window.dispatchEvent(new KeyboardEvent("keydown", { key }));
    send("a");
    unmount();
    send("b");
    const stop = listen(window, "keydown", event => keys.push(event.key)); // Outside a component
    send("c");
    stop();
    send("d");
    equal(keys, ["a", "c"]);
});

test("mediaSignal: follows a media query, and explains a wrong one", () => {
    const { matchMedia } = window;
    const media = Object.assign(new EventTarget(), { matches: false, media: "(max-width: 600px)" });
    let listenerCount = 0;
    media.addEventListener = (...args) => { listenerCount++; EventTarget.prototype.addEventListener.apply(media, args); };
    media.removeEventListener = (...args) => { listenerCount--; EventTarget.prototype.removeEventListener.apply(media, args); };
    window.matchMedia = () => media;
    try {
        const unmount = mount(() => {
            const isNarrow = mediaSignal("(max-width: 600px)");
            return p(() => isNarrow() ? "narrow" : "wide");
        });
        equal(sandbox.textContent, "wide");
        media.matches = true;
        media.dispatchEvent(new Event("change"));
        flushUpdates();
        equal([sandbox.textContent, listenerCount], ["narrow", 1]);
        unmount();
        equal(listenerCount, 0);
    } finally {
        window.matchMedia = matchMedia;
    }

    const { warn } = console;
    const messages = [];
    console.warn = (message) => messages.push(message);
    try {
        equal([mediaSignal("(min-width: 1px)")(), mediaSignal("max-width: 600px")()], [true, false]);
    } finally {
        console.warn = warn;
    }
    equal([messages.length, messages[0].includes("needs parentheses")], [1, true]);
});

test("module: shares its signals with the script", async () => {
    const files = ["../src/hui.module.js", "../src/hui-data.module.js", "../src/hui-router.module.js", "../src/hui-forms.module.js", "../src/hui-list.module.js", "../src/hui-dialog.module.js", "../src/hui-popover.module.js", "../src/hui-element.module.js", "../src/hui-test.module.js"];
    const modules = Object.assign({}, ...await Promise.all(files.map(file => import(file))));
    const missing = Object.keys(hui).filter(name => modules[name] !== hui[name]);
    equal(missing, []);
});

// --- hui-data ---

const settle = (time = 0) => new Promise(resolve => setTimeout(resolve, time));

// Answers each request when the test decides
function createFakeApi() {
    const requests = [];
    const load = (id, { signal }) => new Promise((resolve, reject) => requests.push({ id, signal, resolve, reject }));
    return { requests, load };
}

test("resource: loads, and loads again when its source changes", async () => {
    const id = signal(1);
    const { requests, load } = createFakeApi();
    const user = resource(id, load);
    equal([user() ?? null, user.isLoading(), requests.length], [null, true, 1]);
    requests[0].resolve("user 1");
    await settle();
    equal([user(), user.isLoading()], ["user 1", false]);
    id.set(2);
    flushUpdates();
    equal([user() ?? null, user.isLoading(), requests[1].id], [null, true, 2]);
});

test("resource: an old answer never replaces a newer one", async () => {
    const id = signal(1);
    const { requests, load } = createFakeApi();
    const user = resource(id, load);
    id.set(2);
    flushUpdates();
    requests[1].resolve("user 2");
    await settle();
    requests[0].resolve("user 1");
    await settle();
    equal([user(), requests[0].signal.aborted, requests[1].signal.aborted], ["user 2", true, false]);
});

test("resource: shows its error, and reload() tries again keeping the data", async () => {
    const { requests, load } = createFakeApi();
    const user = resource(() => 1, load);
    equal(user.error(), null);
    requests[0].reject(new Error("offline"));
    await settle();
    equal([user.error().message, user.isLoading(), loggedErrors.length], ["offline", false, 0]);
    user.reload();
    flushUpdates();
    equal([user.error(), user.isLoading()], [null, true]);
    requests[1].resolve("ok");
    await settle();
    user.reload();
    flushUpdates();
    equal([user(), user.isLoading()], ["ok", true]);
});

test("resource: an error that nobody shows goes to the console", async () => {
    resource(() => 1, () => { throw new Error("boom"); });
    await settle();
    equal(loggedErrors.length, 1);
});

test("resource: waits without a source, and keepPrevious keeps the data", async () => {
    const text = signal(null);
    const { requests, load } = createFakeApi();
    const list = resource(text, load, { keepPrevious: true });
    equal([requests.length, list.isLoading()], [0, false]);
    text.set("a");
    flushUpdates();
    requests[0].resolve(["ana"]);
    await settle();
    text.set("b");
    flushUpdates();
    equal([list(), list.isLoading()], [["ana"], true]);
});

test("resource: cancels its request when the component is removed", () => {
    const { requests, load } = createFakeApi();
    const unmount = mount(() => { resource(() => 1, load); return p("x"); });
    unmount();
    equal(requests[0].signal.aborted, true);
});

test("action: a double click saves once, and it can run again later", async () => {
    let saves = 0;
    const save = action(async (name) => { saves++; await settle(); return name; });
    mount(() => button("Save").$attr("disabled", save.isRunning).$onClick(() => save.run("ana")));
    const isSaved = save.run("ana");
    equal([await save.run("bea"), save.isRunning()], [false, true]);
    flushUpdates();
    find("button").click();
    equal([await isSaved, saves, save.result(), save.isRunning()], [true, 1, "ana", false]);
    equal([await save.run("bea"), save.result()], [true, "bea"]);
});

test("action: keeps its error until it runs again", async () => {
    let isOffline = true;
    const save = action(() => { if (isOffline) throw new Error("offline"); });
    save.error();
    equal([await save.run(), save.error().message, save.isRunning()], [false, "offline", false]);
    isOffline = false;
    equal([await save.run(), save.error(), loggedErrors.length], [true, null, 0]);
});

// --- hui-router ---

const APP_ROOT = new URL("router-tests", document.baseURI).pathname;

// Opens an address in a small app, and restores the address of this page at the end
async function withRouter(start, options, run) {
    const testsUrl = window.location.href;
    history.replaceState(null, "", APP_ROOT + start);
    const router = createRouter({ base: `${APP_ROOT}/`, ...options });
    mount(() => div(router.view()));
    flushUpdates();
    try {
        await run(router);
    } finally {
        router.stop();
        history.pushState(null, "", testsUrl);
    }
}

const address = () => window.location.href.slice(window.location.origin.length + APP_ROOT.length);

async function goBack(steps = -1) {
    const isDone = new Promise(resolve => window.addEventListener("popstate", resolve, { once: true }));
    history.go(steps);
    await isDone;
    await settle();
    flushUpdates();
}

const screens = {
    "/": () => p("home"),
    "/users": () => p("list"),
    "/users/:id": ({ id }) => p(`user ${id}`),
    "/users/new": () => p("new")
};

test("router: shows the route of the address, with its params", async () => {
    for (const [start, text] of [["/", "home"], ["", "home"], ["/users/", "list"], ["/users/5", "user 5"], ["/users/new", "new"],
        ["/users/a%20b", "user a b"], ["/users/%E0%A4%A", "nothing"], ["/other", "nothing"]]) {
        await withRouter(start, { routes: screens, notFound: () => p("nothing") }, () => equal([start, sandbox.textContent], [start, text]));
    }
});

test("router: navigates, and Back and Forward work", async () => {
    await withRouter("/", { routes: screens }, async (router) => {
        await router.navigate("/users/5?tab=notes#x");
        equal([sandbox.textContent, address(), router.path(), router.query()], ["user 5", "/users/5?tab=notes#x", "/users/5", { tab: "notes" }]);
        await router.navigate("/users");
        await goBack();
        equal(sandbox.textContent, "user 5");
        await goBack(1);
        equal([sandbox.textContent, router.isActive("/users"), router.isActive("/")], ["list", true, false]);
    });
});

test("router: opens the links of the app, and leaves the others to the browser", async () => {
    await withRouter("/", { routes: screens }, async (router) => {
        const links = [router.href("/users/5"), `${APP_ROOT}/files/report.pdf`, "https://example.com/users/5"];
        const isHandled = links.map(url => {
            const link = a({ href: url }, "x");
            sandbox.append(link);
            const event = new MouseEvent("click", { bubbles: true, cancelable: true });
            window.addEventListener("click", e => { link.wasHandled = e.defaultPrevented; e.preventDefault(); }, { once: true });
            link.dispatchEvent(event);
            return link.wasHandled;
        });
        await settle();
        equal([isHandled, sandbox.firstChild.textContent, address()], [[true, false, false], "user 5", "/users/5"]);
    });
});

test("router: opens the links inside an isolated web component and an SVG", async () => {
    await withRouter("/", { routes: screens }, async (router) => {
        defineElement("test-link", { to: "" }, ({ to }) => a({ href: to }, span("x")), { shadow: true });
        sandbox.append(tag("test-link", { to: router.href("/users/5") }), tag("svg", tag("svg:a", { href: router.href("/users") }, tag("circle"))));
        find("svg a circle").dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
        await settle();
        equal(address(), "/users");
        find("test-link").shadowRoot.querySelector("span").click();
        await settle();
        equal(address(), "/users/5");
    });
});

test("router: a new query keeps the screen, and a new path replaces it", async () => {
    let created = 0;
    const routes = { "/users": () => { created++; return p("list"); }, "/users/:id": ({ id }) => { created++; return p(id); } };
    await withRouter("/users?page=2", { routes }, async (router) => {
        router.setQuery({ q: "ana maría", page: "" });
        flushUpdates();
        equal([created, address(), router.query()], [1, "/users?q=ana+mar%C3%ADa", { q: "ana maría" }]);
        await router.navigate("/users/1");
        await router.navigate("/users/2");
        equal([created, sandbox.textContent], [3, "2"]);
    });
});

test("router: querySignal() connects a signal with the query, and keeps its type", async () => {
    let created = 0;
    await withRouter("/users?q=ana&page=abc&role=a&role=b", { routes: { "/users": () => { created++; return p("list"); } } }, async (router) => {
        const search = router.querySignal("q", "");
        const page = router.querySignal("page", 1);
        const roles = router.querySignal("role", []);
        const isActive = router.querySignal("active", false);
        const sort = router.querySignal("sort", "name");
        equal([search(), page(), roles(), isActive(), sort()], ["ana", 1, ["a", "b"], false, "name"]);

        let roleChanges = 0;
        effect(() => { roles(); roleChanges++; });
        const steps = history.length;
        page.set(2);
        isActive.set(true);
        roles.change(list => { list.push("c d"); });
        flushUpdates();
        equal([address(), roles.peek(), roleChanges], ["/users?q=ana&page=2&active=true&role=a&role=b&role=c+d", ["a", "b", "c d"], 2]);

        // The initial values are not written, and an empty value that is not the initial one is
        for (const reset of [() => search.set(""), () => page.update(n => n - 1), () => isActive.set(false), () => roles.set([])]) reset();
        sort.set("");
        equal([address(), sort(), history.length - steps, created], ["/users?sort=", "", 0, 1]);
        sort.set("name");
        equal(address(), "/users");

        const step = router.querySignal("page", 1, { replace: false });
        step.set(3);
        equal([address(), page(), history.length - steps], ["/users?page=3", 3, 1]);
        const mounted = input({ type: "number" }).$bind(page);
        mounted.value = "";
        mounted.dispatchEvent(new Event("input"));
        equal([page(), address()], [null, "/users?page="]);
        throws(() => router.querySignal("user", { id: 1 }), "needs an initial value");
    });
});

test("router: canEnter redirects, also when the session ends", async () => {
    const session = signal(null);
    const log = [];
    await withRouter("/users/5?tab=notes", {
        routes: {
            "/login": () => p("login"),
            "/users/:id": () => p(() => session().name) // Fails without a session
        },
        canEnter: (to) => {
            log.push(to.route);
            return to.route === "/login" || session() ? true : `/login?next=${encodeURIComponent(to.url)}`;
        }
    }, async (router) => {
        equal([sandbox.textContent, router.query().next], ["login", "/users/5?tab=notes"]);
        session.set({ name: "Ana" });
        await router.navigate(router.query().next, { replace: true });
        equal([sandbox.textContent, address()], ["Ana", "/users/5?tab=notes"]);
        session.set(null);
        flushUpdates();
        equal([sandbox.textContent, loggedErrors.length], ["login", 0]);
    });
});

test("router: asks before leaving with unsaved changes", async () => {
    const isDirty = signal(true);
    const answers = [];
    let questions = 0;
    const routes = {
        ...screens,
        "/edit": () => {
            router.confirmLeave(isDirty, async () => { questions++; await settle(); return answers.shift(); });
            return input();
        }
    };
    let router;
    await withRouter("/", { routes }, async (current) => {
        router = current;
        await router.navigate("/users");
        await router.navigate("/edit");
        find("input").value = "draft";

        answers.push(false, false);
        equal([await router.navigate("/"), address(), find("input").value], [false, "/edit", "draft"]);
        await goBack();
        for (let i = 0; i < 200 && address() !== "/edit"; i++) await settle(10); // The browser goes forward again when it can
        await settle(20);
        equal([address(), find("input").value, questions], ["/edit", "draft", 2]);

        router.setQuery({ tab: 1 });
        equal(questions, 2);

        answers.push(true);
        await goBack();
        await settle(50);
        equal([address(), sandbox.textContent, questions], ["/users", "list", 3]);
        equal([await router.navigate("/"), questions], [true, 3]);
    });
});

test("router: opens the address that 404.html passes", async () => {
    await withRouter(`/?hui-route=${encodeURIComponent("/users/5?tab=notes")}#x`, { routes: screens }, () => {
        equal([sandbox.textContent, address()], ["user 5", "/users/5?tab=notes#x"]);
    });
});

test("router: an address never leaves the app", async () => {
    await withRouter("/", { routes: screens }, async (router) => {
        for (const to of ["//example.com", "/\\example.com", "/../../secret", "/users//5/"]) {
            const link = a({ href: router.href(to) });
            equal([to, link.origin === window.location.origin, link.pathname.startsWith(`${APP_ROOT}/`)], [to, true, true]);
        }
        throws(() => router.href("https://example.com"), "must start with");
    });
});

// --- Usual mistakes, retries and cache ---

test("signal: used as text, shows its value and warns once", () => {
    const n = signal(1);
    const double = computed(() => n() * 2);
    mount(() => p("Hi " + n, ` ${n} ${double}`));
    equal([sandbox.textContent, loggedWarnings.length], ["Hi 1 1 2", 2]);
    mount(() => ul(each(["a"], x => x, x => li("Row " + x))));
    equal([sandbox.textContent, loggedWarnings.length], ["Row a", 3]);
});

test("each: warns once when an item was changed in place", () => {
    const list = signal([{ id: 1, name: "a" }, { id: 2, name: "b" }]);
    mount(() => ul(each(list, item => item.id, item => li(() => item().name))));
    list.update(items => [...items].reverse());
    flushUpdates();
    equal(loggedWarnings.length, 0);
    for (const name of ["x", "y"]) {
        list.update(items => { items[0].name = name; return [...items]; });
        flushUpdates();
    }
    equal([loggedWarnings.length, loggedWarnings[0][0].includes('"name"')], [1, true]);
});

test("guard: shows the fallback when its view fails, now or later", () => {
    const user = signal({ name: "Ana" });
    mount(() => div(
        p("menu"),
        guard(() => { throw new Error("now"); }, error => p(error.message)),
        guard(() => div(div(when(user, () => p("ok")), () => user().name)), () => p("later"))
    ));
    flushUpdates();
    equal(sandbox.textContent, "menunowokAna");
    user.set(null);
    flushUpdates();
    equal([sandbox.textContent, loggedErrors.length], ["menunowlater", 2]);
});

test("guard: can try again, and an error of the fallback goes to the outer one", () => {
    let isBroken = true;
    const log = [];
    const view = () => {
        onCleanup(() => log.push("cleaned"));
        if (isBroken) throw new Error("boom");
        return p("fixed");
    };
    mount(() => div(
        guard(view, (error, retry) => button("Retry").$onClick(retry)),
        guard(() => guard(view, () => { throw new Error("worse"); }), error => p(error.message))
    ));
    flushUpdates();
    equal([sandbox.textContent, log.length], ["Retryworse", 2]);
    isBroken = false;
    find("button").click();
    flushUpdates();
    equal(sandbox.textContent, "fixedworse");
});

test("guard: includes the rows of a list", () => {
    mount(() => guard(() => ul(each([1, 2], x => x, x => { if (x() === 2) throw new Error("row"); return li("ok"); })), error => p(error.message)));
    flushUpdates();
    equal(sandbox.textContent, "row");
});

test("scripts can declare names such as guard or refresh for themselves", async () => {
    const frame = document.createElement("iframe");
    const isLoaded = new Promise(resolve => frame.addEventListener("load", resolve));
    frame.srcdoc = `<script src="../src/hui.js"></script><script src="../src/hui-data.js"></script>
        <script>const guard = 1; let refresh = 2; function clearCache() { return 3; } window.total = guard + refresh + clearCache();</script>`;
    sandbox.append(frame);
    await isLoaded;
    equal(frame.contentWindow.total, 6);
});

test("resource: tries again, except for the errors that shouldRetry() excludes", async () => {
    let calls = 0;
    const flaky = resource(() => 1, () => { if (++calls === 1) throw new Error("offline"); return "ok"; }, { retries: 2 });
    let finalCalls = 0;
    const final = resource(() => 1, () => { finalCalls++; throw new Error("not found"); }, { retries: 2, shouldRetry: error => error.message !== "not found" });
    final.error();
    await settle(50);
    equal([flaky.isRetrying(), flaky.isLoading(), final.isRetrying(), final.error().message], [true, true, false, "not found"]);
    await settle(600);
    equal([flaky(), calls, flaky.isRetrying(), finalCalls, loggedErrors.length], ["ok", 2, false, 1, 0]);
});

test("resource: gives up after its retries, and stops them when it is removed", async () => {
    let calls = 0;
    const load = () => { calls++; throw new Error("offline"); };
    const failed = resource(() => 1, load, { retries: 1 });
    failed.error();
    let removedCalls = 0;
    const unmount = mount(() => { resource(() => 1, () => { removedCalls++; throw new Error("offline"); }, { retries: 5 }); return p("x"); });
    await settle(20);
    unmount();
    await settle(620);
    equal([calls, failed.error().message, failed.isRetrying(), removedCalls, loggedErrors.length], [2, "offline", false, 1, 0]);
});

test("cache: shows the known data at once and updates it", async () => {
    let version = 1;
    const id = signal("a");
    const load = async (id) => `${id}${version}`;
    const open = () => { let data; const unmount = mount(() => { data = resource(id, load, { cache: "tests" }); return p(data); }); return { data, unmount }; };

    const first = open();
    await settle();
    first.unmount();
    version = 2;
    const second = open();
    equal([second.data(), second.data.isLoading()], ["a1", true]);
    await settle();
    equal(second.data(), "a2");
    id.set("b");
    flushUpdates();
    equal(second.data() ?? null, null);
    await settle();
    id.set("a");
    flushUpdates();
    equal(second.data(), "a2");
});

test("action: refresh loads again what it changes, only if it was saved", async () => {
    let [loads, mustFail] = [0, true];
    const save = action(async () => { if (mustFail) throw new Error("no"); }, { refresh: ["action-notes"] });
    mount(() => p(resource(() => 1, () => ++loads, { cache: "action-notes" })));
    await settle(10);
    await save.run();
    await settle(10);
    equal(loads, 1);
    mustFail = false;
    await save.run();
    await settle(10);
    equal([loads, find("p").textContent], [2, "2"]);
});

test("setRequestDefaults: changes the reads without their own options, also the ones already created, and never what is saved", async () => {
    const counts = { shared: 0, own: 0, paged: 0, save: 0 };
    const fail = name => async () => { counts[name]++; throw new Error("no"); };
    const id = signal(null);
    mount(() => {
        resource(id, fail("shared"));
        resource(id, fail("own"), { retries: 0 });
        pagedResource(id, fail("paged"));
        return p("x");
    });
    const save = action(fail("save"));
    setRequestDefaults({ retries: 1, shouldRetry: error => error.message === "no" });
    try {
        id.set(1);
        await save.run();
        await settle(900);
    } finally {
        setRequestDefaults({});
    }
    equal(counts, { shared: 2, own: 1, paged: 2, save: 1 });
    throws(() => setRequestDefaults({ keepFresh: true }), 'does not accept "keepFresh"');
});

test("cache: refresh() reloads what is shown, and clearCache() forgets everything", async () => {
    let version = 1;
    const load = async () => version;
    const shown = resource(() => 1, load, { cache: "tests-shown" });
    const other = resource(() => 1, load, { cache: "tests-other" });
    await settle();
    version = 2;
    refresh("tests-shown");
    flushUpdates();
    equal(shown(), 1);
    await settle();
    equal([shown(), other()], [2, 1]);

    shown.reload();
    flushUpdates();
    clearCache(); // The answer on its way must not be remembered
    await settle();
    equal(resource(() => 1, load, { cache: "tests-shown" })() ?? null, null);
});

test("router: moves the focus to the new screen, but not at the start nor for a new query", async () => {
    const routes = {
        "/": () => div(h1("Home"), a("x")),
        "/users": () => div(h1("Users"), input()),
        "/plain": () => p("plain"),
        "/own": () => { const field = input(); setTimeout(() => field.focus()); return div(h1("Own"), field); }
    };
    await withRouter("/", { routes }, async (router) => {
        await settle();
        equal(document.activeElement === document.body, true);
        await router.navigate("/users");
        equal([document.activeElement.textContent, document.activeElement.tagName], ["Users", "H1"]);
        find("input").focus();
        if (document.hasFocus()) equal(find("h1").hasAttribute("tabindex"), false);
        router.setQuery({ q: "a" });
        flushUpdates();
        await settle();
        equal(document.activeElement.tagName, "INPUT");
        await router.navigate("/plain");
        equal(document.activeElement === find("p").parentElement, true);
        await goBack();
        equal(document.activeElement.textContent, "Users");
        await router.navigate("/own");
        await settle(10);
        equal(document.activeElement.tagName, "INPUT");
    });
});

test("router: setTitle() follows its data, is announced, and is restored", async () => {
    const title = document.title;
    const name = signal("User 5");
    let router;
    const routes = { "/": () => p("home"), "/users/:id": () => { router.setTitle(name); return h1("Details"); } };
    await withRouter("/", { routes }, async (current) => {
        router = current;
        await router.navigate("/users/5");
        equal([document.title, document.querySelector("body > [role=status]").textContent], ["User 5", "User 5"]);
        name.set("Ana");
        flushUpdates();
        equal(document.title, "Ana");
        await router.navigate("/");
        equal(document.title, title);
    });
    equal(document.querySelector("body > [role=status]"), null);
});

test("router: onError shows a failed screen, and the others still work", async () => {
    const routes = { "/": () => p("home"), "/broken": () => { throw new Error("boom"); } };
    await withRouter("/broken", { routes, onError: error => p(`failed: ${error.message}`) }, async (router) => {
        flushUpdates();
        equal(sandbox.textContent, "failed: boom");
        await router.navigate("/");
        equal(sandbox.textContent, "home");
    });
});

// --- Shared requests, repeated handlers and late saves ---

test("handlers: several of the same kind run in order, even if one fails", () => {
    const log = [];
    const text = signal("");
    let failures = 0;
    const countFailure = (event) => { failures++; event.preventDefault(); };
    window.addEventListener("error", countFailure);
    mount(() => div(
        button("x").$onClick(() => { log.push(1); throw new Error("boom"); }).$onClick(() => log.push(2)),
        form().$onSubmit(() => log.push(3)).$onSubmit(() => log.push(4)),
        input().$value(text).$onInput(e => log.push(e.target.value)).$onInput(e => text.set(e.target.value))
    ));
    find("button").click();
    find("form").requestSubmit();
    find("input").value = "a";
    find("input").dispatchEvent(new Event("input"));
    window.removeEventListener("error", countFailure);
    equal([log, failures, text()], [[1, 2, 3, 4, "a"], 1, "a"]);
});

test("resource: the ones with the same cache and source share a request", async () => {
    const { requests, load } = createFakeApi();
    const open = () => { let data; const unmount = effect(() => { data = untracked(() => resource(() => 1, load, { cache: "shared" })); }); return { data, unmount }; };
    const [first, second, third] = [open(), open(), open()];
    const other = resource(() => 2, load, { cache: "shared" });
    equal(requests.map(({ id }) => id), [1, 2]);

    first.unmount();
    second.unmount();
    equal(requests[0].signal.aborted, false);
    requests[0].resolve("one");
    await settle();
    equal([third.data(), other() ?? null], ["one", null]);

    refresh("shared");
    flushUpdates();
    equal([requests.length, requests[1].signal.aborted], [4, true]);
    third.unmount();
    equal(requests[2].signal.aborted, true);
});

test("resource: a shared request shares its error and its retries", async () => {
    let calls = 0;
    const load = () => { calls++; throw new Error("offline"); };
    const open = () => resource(() => 1, load, { cache: "shared-error", retries: 1 });
    const [first, second] = [open(), open()];
    first.error();
    second.error();
    await settle(20);
    const late = open();
    equal([first.isRetrying(), second.isRetrying(), late.isRetrying(), late.error()], [true, true, true, null]);
    await settle(600);
    equal([calls, first.error().message, second.error().message, late.error().message, first.isRetrying()], [2, "offline", "offline", "offline", false]);
});

test("resource: a shared error goes to the console only if no part shows it", async () => {
    const load = () => { throw new Error("offline"); };
    const open = (cache) => resource(() => 1, load, { cache });
    const messages = [];
    const original = console.error;
    console.error = (error) => messages.push(error.message);
    try {
        open("shown");
        open("shown").error();
        open("not shown");
        await settle(20);
    } finally {
        console.error = original;
    }
    equal(messages, ["offline"]);
});

test("router: navigateFromHere() does nothing once its screen is closed", async () => {
    let router;
    let goTo;
    const routes = { ...screens, "/": () => { goTo = router.navigateFromHere(); return p("home"); } };
    await withRouter("/users", { routes }, async (current) => {
        router = current;
        await router.navigate("/");
        const goToFromOld = goTo;
        equal([await goTo("/users/1"), sandbox.textContent], [true, "user 1"]);
        equal([await goToFromOld("/users"), sandbox.textContent], [false, "user 1"]);
    });
});

// --- hui-router: sections and scroll ---

function sectionRoutes(log = []) {
    return {
        "/": () => p("home"),
        "/users/new": () => p("new"),
        "/users/:id": {
            layout: ({ id }, view) => {
                log.push(`layout ${id}`);
                onCleanup(() => log.push(`closed ${id}`));
                return div(input(), div(view));
            },
            routes: {
                "/": ({ id }) => { log.push("details"); return p(`details ${id}`); },
                "/notes": () => p("notes"),
                "/files": {
                    layout: (params, view) => section("files: ", view),
                    routes: { "/": () => "all", "/:file": ({ id, file }) => `${file} of ${id}` }
                }
            }
        }
    };
}

test("sections: the shared part is kept between its screens", async () => {
    const log = [];
    await withRouter("/users/5", { routes: sectionRoutes(log) }, async (router) => {
        equal(sandbox.textContent, "details 5");
        find("input").value = "draft";
        await router.navigate("/users/5/notes");
        equal([sandbox.textContent, find("input").value, log], ["notes", "draft", ["layout 5", "details"]]);
        await goBack();
        equal([sandbox.textContent, find("input").value], ["details 5", "draft"]);
        await router.navigate("/users/6/notes");
        equal([sandbox.textContent, find("input").value, log.slice(3)], ["notes", "", ["closed 5", "layout 6"]]);
        await router.navigate("/users/new");
        equal([sandbox.textContent, find("input")], ["new", null]);
    });
});

test("sections: can be nested, and receive only their params", async () => {
    await withRouter("/users/5/files", { routes: sectionRoutes() }, async (router) => {
        equal(sandbox.textContent, "files: all");
        const inner = find("section");
        await router.navigate("/users/5/files/a.txt");
        equal([sandbox.textContent, find("section") === inner], ["files: a.txt of 5", true]);
        equal([router.isActive("/users/5"), router.isActive("/users/5", { exact: true }), router.isActive("/users/5/files/a.txt", { exact: true })], [true, false, true]);
        await router.navigate("/users/5/other");
        equal(sandbox.textContent, "Page not found");
    });
});

test("sections: an error of a screen keeps the shared part, and the session still protects it", async () => {
    const session = signal({ name: "Ana" });
    const routes = {
        "/login": () => p("login"),
        "/users": { layout: (params, view) => div(strong("menu "), view), routes: { "/": () => p(() => session().name), "/broken": () => { throw new Error("boom"); } } }
    };
    const canEnter = to => to.route === "/login" || session() ? true : "/login";
    await withRouter("/users/broken", { routes, canEnter, onError: () => p("failed") }, async (router) => {
        flushUpdates();
        equal(sandbox.textContent, "menu failed");
        await router.navigate("/users");
        equal(sandbox.textContent, "menu Ana");
        loggedErrors = [];
        session.set(null);
        flushUpdates();
        equal([sandbox.textContent, loggedErrors.length], ["login", 0]);
    });
});

test("sections: the title of a screen wins over the one of its section", async () => {
    let router;
    const routes = {
        "/": () => p("home"),
        "/a": { layout: (params, view) => { router.setTitle("Section"); return div(view); }, routes: { "/": () => p("x"), "/b": () => { router.setTitle("Screen"); return p("y"); } } }
    };
    await withRouter("/", { routes }, async (current) => {
        router = current;
        const titles = [];
        for (const to of ["/a", "/a/b", "/a"]) {
            await router.navigate(to);
            titles.push(document.title);
        }
        equal(titles, ["Section", "Screen", "Section"]);
    });
});

test("router: Back returns to the same position, even if the data arrives later", async () => {
    const routes = {
        "/": () => {
            const timer = setTimeout(() => { document.body.style.height = "9000px"; }, 60);
            onCleanup(() => {
                clearTimeout(timer);
                document.body.style.height = "";
            });
            return p("long");
        },
        "/short": () => p("short")
    };
    await withRouter("/", { routes }, async (router) => {
        await settle(90);
        window.scrollTo(0, 3000);
        equal(window.scrollY, 3000);
        await router.navigate("/short");
        equal(window.scrollY < 3000, true);
        await goBack();
        await settle(250);
        equal(Math.round(window.scrollY), 3000);

        await router.navigate("/short");
        await goBack();
        window.dispatchEvent(new Event("wheel")); // The user is already moving
        await settle(250);
        equal(window.scrollY < 3000, true);
    });
    window.scrollTo(0, 0);
});

// --- Screens on demand ---

// A file that arrives when the test decides
function createFile(exports) {
    const file = { downloads: 0, finish: null, fail: null };
    file.load = () => {
        file.downloads++;
        return new Promise((resolve, reject) => {
            file.finish = async () => { resolve(exports); await settle(); flushUpdates(); };
            file.fail = async (message) => { reject(new Error(message)); await settle(); flushUpdates(); };
        });
    };
    return file;
}

test("lazy: keeps the previous screen until the new one is ready, and downloads it once", async () => {
    const file = createFile({ usersPage: ({ id }) => p(`user ${id}`) });
    const routes = { "/": () => p("home"), "/users/:id": lazy(file.load, "usersPage") };
    await withRouter("/", { routes }, async (router) => {
        equal([file.downloads, router.isLoading()], [0, false]);
        const isOpen = router.navigate("/users/5");
        await settle();
        equal([sandbox.textContent, address(), router.isLoading(), file.downloads], ["home", "/", true, 1]);
        await file.finish();
        equal([await isOpen, sandbox.textContent, address(), router.isLoading()], [true, "user 5", "/users/5", false]);
        await router.navigate("/");
        await router.navigate("/users/6");
        equal([sandbox.textContent, file.downloads], ["user 6", 1]);
    });
});

test("lazy: the first screen and its layout are downloaded at the same time", async () => {
    const layoutFile = createFile({ default: (params, view) => section("section: ", view) });
    const file = createFile({ default: () => "notes" });
    const routes = { "/users/:id": { layout: lazy(layoutFile.load), routes: { "/notes": lazy(file.load) } } };
    await withRouter("/users/5/notes", { routes }, async (router) => {
        equal([layoutFile.downloads, file.downloads, router.isLoading()], [1, 1, true]);
        await layoutFile.finish();
        equal([sandbox.textContent, router.isLoading()], ["section: ", true]);
        await file.finish();
        equal([sandbox.textContent, router.isLoading()], ["section: notes", false]);
    });
});

test("lazy: only the last navigation opens its screen", async () => {
    const slow = createFile({ default: () => p("slow") });
    let goTo;
    let router;
    const routes = { "/": () => { goTo = router.navigateFromHere(); return p("home"); }, "/list": () => p("list"), "/slow": lazy(slow.load) };
    await withRouter("/list", { routes }, async (current) => {
        router = current;
        await router.navigate("/");
        const isSlowOpen = router.navigate("/slow");
        await settle();
        equal(await goTo("/list"), false); // The user is already going somewhere else
        await router.navigate("/list");
        await slow.finish();
        equal([await isSlowOpen, sandbox.textContent, address(), router.isLoading()], [false, "list", "/list", false]);
    });
});

test("lazy: Back also waits, and can be followed by another navigation", async () => {
    const file = createFile({ default: () => p("lazy") });
    const routes = { "/a": lazy(file.load), "/b": () => p("b"), "/c": () => p("c") };
    let isRedirected = true;
    const canEnter = ({ path }) => path === "/a" && isRedirected ? "/b" : true;
    await withRouter("/c", { routes, canEnter }, async (router) => {
        // A step of the history with a screen that is not downloaded yet
        history.replaceState({ huiIndex: 0 }, "", `${APP_ROOT}/a`);
        history.pushState({ huiIndex: 1 }, "", `${APP_ROOT}/c`);
        isRedirected = false;
        await goBack();
        equal([sandbox.textContent, address(), router.isLoading()], ["c", "/a", true]);
        await router.navigate("/b");
        await file.finish();
        equal([sandbox.textContent, address(), history.state.huiIndex], ["b", "/b", 1]);
        await goBack();
        equal([sandbox.textContent, address()], ["lazy", "/a"]);
    });
});

test("lazy: a failed download shows onError, and can be tried again", async () => {
    const file = createFile({ default: () => p("ready") });
    const routes = { "/": () => p("home"), "/lazy": lazy(file.load) };
    const onError = (error, retry) => button(error.message).$onClick(retry);
    await withRouter("/", { routes, onError }, async (router) => {
        router.navigate("/lazy");
        await settle();
        await file.fail("offline");
        equal([sandbox.textContent, address(), router.isLoading(), file.downloads], ["offline", "/lazy", false, 1]);
        find("button").click();
        flushUpdates();
        equal([router.isLoading(), file.downloads], [true, 2]);
        await file.finish();
        equal([sandbox.textContent, router.isLoading()], ["ready", false]);
    });
});

test("lazy: with preload, pointing at a link downloads its screen, unless it is protected", async () => {
    const file = createFile({ default: () => p("ready") });
    const secret = createFile({ default: () => p("secret") });
    const routes = { "/": () => p("home"), "/lazy": lazy(file.load), "/secret": lazy(secret.load) };
    const canEnter = ({ path }) => path === "/secret" ? "/" : true;
    const pointAt = (router, path, event = "pointerover") => {
        const link = a({ href: router.href(path) }, span("x"));
        sandbox.append(link);
        link.firstChild.dispatchEvent(new Event(event, { bubbles: true }));
    };
    await withRouter("/", { routes, canEnter }, async (router) => {
        pointAt(router, "/lazy");
        equal(file.downloads, 0);
    });
    await withRouter("/", { routes, canEnter, preload: true }, async (router) => {
        pointAt(router, "/secret");
        pointAt(router, "/lazy");
        pointAt(router, "/lazy", "focusin");
        equal([secret.downloads, file.downloads, router.isLoading()], [0, 1, false]);
        await file.fail("offline"); // Nobody was waiting for it
        equal([sandbox.textContent.startsWith("home"), loggedErrors.length], [true, 0]);
        pointAt(router, "/lazy");
        equal(file.downloads, 2);
        const isOpen = router.navigate("/lazy");
        await file.finish();
        equal([await isOpen, file.downloads, find("p").textContent], [true, 2, "ready"]);
    });
});

test("lazy: a protected screen is not downloaded", async () => {
    const secret = createFile({ default: () => p("secret") });
    const login = createFile({ default: () => p("login") });
    const hasSession = signal(false);
    const routes = { "/": () => p("home"), "/secret": lazy(secret.load), "/login": lazy(login.load) };
    const canEnter = ({ path }) => path !== "/secret" || hasSession() ? true : "/login";
    await withRouter("/", { routes, canEnter }, async (router) => {
        const isOpen = router.navigate("/secret");
        await settle();
        equal([sandbox.textContent, secret.downloads, login.downloads], ["home", 0, 1]);
        await login.finish();
        await isOpen;
        equal([sandbox.textContent, address()], ["login", "/login"]);
    });
});

test("lazy: works without a router, and explains a wrong name", async () => {
    const file = createFile({ chart: (text) => p(text) });
    const wrongFile = createFile({ chart: () => null });
    const chart = lazy(file.load, "chart");
    const wrong = lazy(wrongFile.load, /** @type {any} */ ("other"));
    mount(() => div(chart("one"), chart("two"), guard(() => wrong(), error => error.message)));
    equal([sandbox.textContent, file.downloads], ["", 1]);
    await file.finish();
    await wrongFile.finish();
    equal(sandbox.textContent, 'onetwohui: lazy() did not find the component "other" in the file');
});

test("lazy: the real files of the browser", async () => {
    const page = lazy(() => import("../src/hui.module.js"), "p");
    mount(() => div(page("hello")));
    for (let count = 0; count < 50 && sandbox.textContent === ""; count++) await settle(20);
    equal(sandbox.textContent, "hello");
});

// --- Waiting, previews, pages and stored signals ---

// Requests that the test answers one by one
function createServer() {
    const requests = [];
    const load = (source, options) => new Promise((resolve, reject) => {
        requests.push({ source, ...options, resolve: async (value) => { resolve(value); await settle(); }, reject: async (error) => { reject(error); await settle(); } });
    });
    return { requests, load };
}

test("resource: delay waits until the source stops changing, but not in the first load", async () => {
    const search = signal("");
    const { requests, load } = createServer();
    const users = resource(search, load, { delay: 60, keepPrevious: true });
    equal(requests.length, 1);
    await requests[0].resolve(["all"]);
    for (const text of ["a", "an", "ana"]) {
        search.set(text);
        await settle(10);
    }
    equal([requests.length, users(), users.isLoading()], [1, ["all"], true]);
    await settle(90);
    equal(requests.slice(1).map(request => request.source), ["ana"]);
    await requests[1].resolve(["Ana"]);
    equal([users(), users.isLoading()], [["Ana"], false]);
    search.set("x");
    await settle();
    users.reload(); // Reloading does not wait
    await settle();
    equal(requests.length, 3);
});

test("action: a preview is shown at once, and undone if saving fails", async () => {
    const reads = createServer();
    const saves = createServer();
    const notes = resource(() => 1, reads.load);
    await reads.requests[0].resolve(["a", "b", "c"]);
    const remove = (note) => action(saves.load, { preview: note => notes.preview(list => list.filter(other => other !== note)) }).run(note);

    const isFirstDone = remove("a");
    const isSecondDone = remove("b");
    equal(notes(), ["c"]);
    await saves.requests[0].reject(new Error("offline"));
    equal([await isFirstDone, notes()], [false, ["a", "c"]]); // The other change is kept

    notes.reload(); // Started before the change is confirmed: its answer can be old
    await settle();
    await saves.requests[1].resolve();
    equal(await isSecondDone, true);
    await reads.requests[1].resolve(["a", "b", "c"]);
    equal(notes(), ["a", "c"]);

    notes.reload();
    await settle();
    await reads.requests[2].resolve(["a", "b", "d"]); // Newer data wins
    equal(notes(), ["a", "b", "d"]);
});

test("action: runs in parallel only if it is allowed", async () => {
    const { requests, load } = createServer();
    const save = action(load, { parallel: true });
    const runs = [save.run(1), save.run(2)];
    equal([requests.length, save.isRunning()], [2, true]);
    await requests[0].resolve("one");
    equal(save.isRunning(), true);
    await requests[1].resolve("two");
    equal([await Promise.all(runs), save.isRunning(), save.result()], [[true, true], false, "two"]);
});

test("action: the previews of a source are not applied to another", async () => {
    const id = signal(1);
    const { requests, load } = createServer();
    const user = resource(id, load);
    user.preview(({ name }) => ({ name: `${name}!` }));
    equal(user(), undefined);
    await requests[0].resolve({ name: "Ana" });
    equal(user(), { name: "Ana!" });
    id.set(2);
    await settle();
    await requests[1].resolve({ name: "Bruno" });
    equal(user(), { name: "Bruno" });
});

test("pagedResource: adds pages, and starts again when the source changes", async () => {
    const search = signal("a");
    const { requests, load } = createServer();
    const list = pagedResource(search, load);
    equal([list(), list.isLoading(), list.hasMore(), await list.loadMore()], [undefined, true, false, false]);
    await requests[0].resolve({ items: [1, 2], next: "p2" });
    equal([requests[0].cursor, list(), list.hasMore()], [undefined, [1, 2], true]);

    const isAdded = list.loadMore();
    equal([await list.loadMore(), list.isLoadingMore(), requests.length], [false, true, 2]);
    await requests[1].resolve({ items: [3], next: null });
    equal([requests[1].cursor, await isAdded, list(), list.hasMore(), list.isLoadingMore()], ["p2", true, [1, 2, 3], false, false]);

    search.set("b");
    await settle();
    await requests[2].resolve({ items: [7], next: 1 });
    equal(list(), [7]);
    const isLateAdded = list.loadMore();
    search.set("c");
    await settle();
    equal([requests[3].signal.aborted, list.isLoadingMore()], [true, false]);
    await requests[3].resolve({ items: [8] });
    await requests[4].resolve({ items: [9] });
    equal([await isLateAdded, list(), list.hasMore()], [false, [9], false]);
});

test("pagedResource: an error keeps what was loaded, and can be tried again", async () => {
    const { requests, load } = createServer();
    const list = pagedResource(() => 1, load);
    list.error();
    await requests[0].resolve({ items: [1], next: 2 });
    const isAdded = list.loadMore();
    await requests[1].reject(new Error("offline"));
    equal([await isAdded, list(), list.error().message, list.hasMore(), list.isLoadingMore()], [false, [1], "offline", true, false]);
    list.loadMore();
    equal(list.error(), null);
    await requests[2].resolve({ items: [2] });
    equal(list(), [1, 2]);

    const wrong = pagedResource(() => 1, () => /** @type {any} */ ([1, 2]));
    wrong.error();
    await settle();
    equal(wrong.error().message.includes("loadPage() must return"), true);
});

test("pagedResource: fills a virtualList while the user scrolls", async () => {
    const calls = [];
    const load = async (source, { cursor = 0 }) => {
        calls.push(cursor);
        return { items: createItems(1000).slice(cursor, cursor + 100), next: cursor + 100 < 1000 ? cursor + 100 : null };
    };
    let list;
    mount(() => {
        list = pagedResource(() => 1, load);
        return virtualList(() => list() ?? [], item => item.id, showItem, { rowHeight: 40, height: "400px", onEnd: list.loadMore });
    });
    await settle(60);
    equal([calls, list().length], [[0], 100]);
    scrollList(3500);
    await settle(30);
    equal([calls, list().length], [[0, 100], 200]);
    for (let top = 4000; top < 40000; top += 1000) {
        scrollList(top);
        await settle();
    }
    await settle(30);
    equal([calls.length, list().length, list.hasMore(), findGaps()], [10, 1000, false, []]);
});

test("storedSignal: is kept in the browser, and follows the other tabs", async () => {
    localStorage.removeItem("hui-test");
    const tasks = storedSignal("hui-test", ["first"]);
    equal([tasks(), localStorage.getItem("hui-test")], [["first"], null]);
    tasks.update(list => [...list, "second"]);
    equal([localStorage.getItem("hui-test"), storedSignal("hui-test", []) === tasks], ['["first","second"]', true]);

    const seen = [];
    effect(() => { seen.push(tasks().length); });
    const changeOutside = (text) => {
        if (text === null) localStorage.removeItem("hui-test");
        else localStorage.setItem("hui-test", text);
        window.dispatchEvent(new StorageEvent("storage", { key: "hui-test", storageArea: localStorage }));
        flushUpdates();
    };
    changeOutside("[1,2,3]");
    changeOutside(null);
    equal([seen, tasks()], [[2, 3, 1], ["first"]]);
    changeOutside("{broken");
    equal([tasks(), loggedWarnings.length], [["first"], 1]);
    localStorage.removeItem("hui-test");
});

test("storedSignal: still works if the browser cannot store it", () => {
    const storage = /** @type {any} */ ({ getItem: () => null, setItem: () => { throw new Error("full"); } });
    const name = storedSignal("name", "Ana", { storage });
    name.set("Bruno");
    equal([name(), loggedWarnings.length], ["Bruno", 1]);
});

// --- hui-forms ---

function createTestForm(options = {}) {
    return createForm({
        initial: { name: "", mail: "", age: 20, isActive: true, role: "b" },
        validate: ({ name, mail }) => ({ name: !name && "Write a name", mail: !mail.includes("@") && "Invalid email" }),
        save: async values => values,
        ...options
    });
}

function mountForm(member) {
    mount(() => form(
        input().$field(member, "name").$attr("id", "name"),
        input().$field(member, "mail").$attr("id", "mail"),
        p(member.error("mail")).$attr("id", "mail-error"),
        input({ type: "number" }).$field(member, "age").$attr("id", "age"),
        input({ type: "checkbox" }).$field(member, "isActive").$attr("id", "active"),
        select(option({ value: "a" }, "A"), option({ value: "b" }, "B")).$field(member, "role"),
        button("Save")
    ).$onSubmit(member.submit));
}

function write(selector, value) {
    find(selector).value = value;
    find(selector).dispatchEvent(new Event("input"));
    flushUpdates();
}

function leave(selector) {
    find(selector).dispatchEvent(new Event("blur"));
    flushUpdates();
}

test("form: shows an error when the user leaves the field, and removes it when it is corrected", () => {
    const member = createTestForm();
    mountForm(member);
    write("#mail", "ana");
    equal([find("#mail-error").textContent, find("#mail").getAttribute("aria-invalid")], ["", null]);
    leave("#mail");
    equal([find("#mail-error").textContent, find("#mail").getAttribute("aria-invalid"), member.error("name")()], ["Invalid email", "true", null]);
    write("#mail", "ana@example.com");
    equal([find("#mail-error").textContent, find("#mail").getAttribute("aria-invalid")], ["", null]);
});

test("form: connects texts, numbers, checkboxes and lists keeping their types", () => {
    const member = createTestForm();
    mountForm(member);
    equal([find("#age").value, find("#active").checked, find("select").value], ["20", true, "b"]);
    write("#name", "Ana");
    write("#age", "31");
    find("#active").click();
    find("select").value = "a";
    find("select").dispatchEvent(new Event("change"));
    equal(member.values(), { name: "Ana", mail: "", age: 31, isActive: false, role: "a" });
    write("#age", "");
    equal(member.values().age, null);
    member.set("name", "Bea");
    flushUpdates();
    equal([find("#name").value, member.isDirty()], ["Bea", true]);
    member.reset();
    flushUpdates();
    equal([find("#name").value, find("#age").value, member.isDirty()], ["", "20", false]);
});

test("form: with errors, it does not save and focuses the first wrong field", async () => {
    let saves = 0;
    const member = createTestForm({ save: () => { saves++; } });
    mountForm(member);
    write("#name", "Ana");
    find("button").click();
    await settle();
    equal([saves, find("#mail-error").textContent, document.activeElement.id], [0, "Invalid email", "mail"]);
});

test("form: saves once, and what is written meanwhile stays unsaved", async () => {
    let saves = 0;
    const member = createTestForm({ save: async values => { saves++; await settle(10); return values.name; } });
    member.set("name", "Ana");
    member.set("mail", "ana@example.com");
    const isSaved = member.submit();
    equal([await member.submit(), member.isSaving(), member.isDirty()], [false, true, true]);
    member.set("name", "Ana María");
    equal([await isSaved, saves, member.result(), member.isSaving(), member.isDirty()], [true, 1, "Ana", false, true]);
    member.set("name", "Ana");
    equal(member.isDirty(), false);
});

test("form: shows the fields that the server rejects, and other errors apart", async () => {
    let error = Object.assign(new Error("Rejected"), { fields: { mail: "Already used" } });
    const member = createTestForm({ save: () => { throw error; } });
    mountForm(member);
    write("#name", "Ana");
    write("#mail", "ana@example.com");
    equal(await member.submit(), false);
    flushUpdates();
    equal([find("#mail-error").textContent, member.saveError(), document.activeElement.id], ["Already used", null, "mail"]);
    write("#mail", "ana2@example.com");
    equal(find("#mail-error").textContent, "");
    error = new Error("offline");
    await member.submit();
    equal([member.saveError().message, member.values().name], ["offline", "Ana"]);
});

test("form: explains a wrong field name", () => {
    throws(() => createTestForm().value("nmae"), 'no field "nmae"');
});

test("form: the error of a field waits until the click that leaves it ends", async () => {
    const member = createTestForm();
    mountForm(member);
    document.dispatchEvent(new Event("pointerdown"));
    leave("#mail");
    equal(find("#mail-error").textContent, "");
    document.dispatchEvent(new Event("pointerup"));
    await settle(5);
    equal(find("#mail-error").textContent, "Invalid email");
});

test("form: a click on Cancel does not show the error of the field that it leaves", async () => {
    const testForm = createTestForm();
    mount(() => div(input().$field(testForm, "mail"), button("Cancel").$onClick(() => testForm.reset())));
    find("button").dispatchEvent(new Event("pointerdown", { bubbles: true }));
    find("input").dispatchEvent(new Event("blur"));
    find("button").dispatchEvent(new Event("pointerup", { bubbles: true }));
    find("button").click();
    await settle();
    equal(testForm.error("mail")(), null);
});

// --- hui-forms: rows, radios, files and checks with the server ---

const NEW_LINE = { product: "", amount: 1 };

function createOrder(options = {}) {
    return createForm({
        initial: { client: "Ana", lines: [{ product: "Pen", amount: 2 }, { product: "Cup", amount: 3 }] },
        validate: ({ lines }) => ({
            lines: lines.length === 0 ? "Add a line" : lines.map(({ product, amount }) => ({ product: !product && "Choose one", amount: !(amount > 0) && "At least 1" }))
        }),
        save: values => values,
        ...options
    });
}

function orderView(order, log = []) {
    const lines = order.list("lines");
    return div(
        lines.each((line) => {
            log.push(line.values().product);
            return div(
                input().$field(line, "product"),
                input({ type: "number" }).$field(line, "amount"),
                span(() => line.index() + 1, line.error("product"), line.error("amount")),
                button("Remove").$onClick(line.remove)
            ).$class("line");
        }),
        p(order.error("lines")),
        button("Add").$onClick(() => lines.add(NEW_LINE))
    );
}

const getLines = () => [...sandbox.querySelectorAll(".line")];

function changeField(element, value) {
    element.value = value;
    element.dispatchEvent(new Event("input"));
    flushUpdates();
}

test("form list: each row keeps its element and its values", () => {
    const order = createOrder();
    const log = [];
    mount(() => orderView(order, log));
    const [first, second] = getLines();
    changeField(second.children[1], "7");
    equal(order.values().lines, [{ product: "Pen", amount: 2 }, { product: "Cup", amount: 7 }]);
    first.querySelector("button").click();
    flushUpdates();
    equal([getLines()[0] === second, second.children[0].value, second.children[2].textContent], [true, "Cup", "1"]);
    [...sandbox.querySelectorAll("button")].at(-1).click();
    [...sandbox.querySelectorAll("button")].at(-1).click();
    flushUpdates();
    changeField(getLines()[1].children[0], "Bag"); // The rows added with the same object are different
    equal([order.values().lines.map(({ product }) => product), NEW_LINE.product, log], [["Cup", "Bag", ""], "", ["Pen", "Cup", "", ""]]);
});

test("form list: isDirty compares what the rows contain", () => {
    const order = createOrder();
    mount(() => orderView(order));
    changeField(getLines()[0].children[1], "9");
    equal(order.isDirty(), true);
    changeField(getLines()[0].children[1], "2");
    equal(order.isDirty(), false);
    getLines()[0].querySelector("button").click();
    equal(order.isDirty(), true);
    order.reset();
    flushUpdates();
    equal([order.isDirty(), getLines().length, getLines()[0].children[0].value], [false, 2, "Pen"]);
});

test("form list: shows and focuses the errors of the rows, and an emptied number stays a number", async () => {
    const order = createOrder();
    mount(() => orderView(order));
    const field = getLines()[1].children[1];
    changeField(field, "");
    equal([order.values().lines[1].amount, getLines()[1].children[2].textContent], [null, "2"]);
    equal(await order.submit(), false);
    flushUpdates();
    equal([getLines()[1].children[2].textContent, field.getAttribute("aria-invalid"), document.activeElement === field], ["2At least 1", "true", true]);
    changeField(field, "4");
    equal([order.values().lines[1].amount, getLines()[1].children[2].textContent], [4, "2"]);
    equal([await order.submit(), order.result().lines.length], [true, 2]);
    getLines().forEach(line => line.querySelector("button").click());
    await order.submit();
    flushUpdates();
    equal(find("p").textContent, "Add a line");
});

test("form list: the server can reject a row, and its message follows it", async () => {
    const order = createOrder({ save: () => { throw Object.assign(new Error("Rejected"), { fields: { lines: [null, { product: "Sold out" }] } }); } });
    mount(() => orderView(order));
    equal(await order.submit(), false);
    flushUpdates();
    getLines()[0].querySelector("button").click();
    flushUpdates();
    equal([getLines()[0].children[2].textContent, order.saveError()], ["1Sold out", null]);
    changeField(getLines()[0].children[0], "Bag");
    equal(getLines()[0].children[2].textContent, "1");
});

test("form list: explains wrong names", () => {
    const order = createOrder();
    throws(() => order.list("client"), "array of objects");
    throws(() => order.list("other"), 'no field "other"');
    mount(() => order.list("lines").each(line => input().$field(line, "price")));
    equal(loggedErrors[0][0].message.includes('have no field "price"'), true);
});

test("form: $form() saves when it is sent, and onSaved runs after refreshing the data", async () => {
    let loads = 0;
    const events = [];
    const member = createTestForm({
        save: async values => { events.push("save"); return { id: 7, name: values.name }; },
        refresh: ["form-members"],
        onSaved: saved => events.push(saved.id, member.isSaving(), member.isDirty(), member.result().name)
    });
    mount(() => {
        const members = resource(() => 1, () => ++loads, { cache: "form-members" });
        return form(input({ id: "name" }).$field(member, "name"), input({ id: "mail" }).$field(member, "mail"), p(members), button("Save")).$form(member);
    });
    await settle(10);
    equal([find("form").noValidate, loads], [true, 1]);
    find("button").click();
    await settle(10);
    equal([events, member.error("name")()], [[], "Write a name"]);
    write("#name", "Ana");
    write("#mail", "ana@example.com");
    find("button").click();
    await settle(20);
    equal([events, loads], [["save", 7, false, false, "Ana"], 2]);
    throws(() => form().$form({}), "needs a form of createForm()");
});

test("form: onSaved does not run if saving fails", async () => {
    let runs = 0;
    const member = createTestForm({ initial: { name: "Ana", mail: "a@b.c" }, save: async () => { throw new Error("no"); }, onSaved: () => { runs++; } });
    equal([await member.submit(), runs, member.saveError().message], [false, 0, "no"]);
});

test("form: the fields inside an object are named with a dot", async () => {
    const saved = [];
    let answer = () => {};
    const order = createForm({
        initial: { client: "Ana", "a.b": 1, address: { city: "", geo: { lat: 1 } }, lines: [{ size: { width: 1 } }] },
        validate: ({ address, lines }) => ({
            address: { city: !address.city && "Write a city" },
            lines: lines.map(({ size }) => ({ size: { width: size.width > 9 && "Too wide" } }))
        }),
        check: { "address.city": async city => city === "Taken" && "Not there" },
        save: async (values) => { saved.push(values); return answer(); }
    });
    let line;
    mount(() => div(
        input({ id: "name" }).$field(order, "address.city"),
        p({ id: "city-error" }).$error(order, "address.city"),
        input({ id: "lat", type: "number" }).$field(order, "address.geo.lat"),
        order.list("lines").each((row) => { line = row; return div(input({ id: "width" }).$field(row, "size.width"), p({ id: "width-error" }).$error(row, "size.width")); })
    ));
    const first = order.values();
    equal([await order.submit(), document.activeElement.id, order.error("address.city")()], [false, "name", "Write a city"]);
    flushUpdates();
    equal(find("#city-error").textContent, "Write a city");

    write("#name", "Lima");
    write("#lat", "5");
    write("#width", "10");
    equal([order.values().address, first.address, order.isDirty()], [{ city: "Lima", geo: { lat: 5 } }, { city: "", geo: { lat: 1 } }, true]);
    leave("#width");
    equal([find("#width-error").textContent, line.values()], ["Too wide", { size: { width: 10 } }]);
    line.set("size.width", 2);

    order.set("address.city", "Taken");
    equal([await order.submit(), order.error("address.city")(), saved.length], [false, "Not there", 0]);
    order.set("address.city", "Lima");
    answer = () => { throw Object.assign(new Error("no"), { fields: { address: { city: "Rejected" } } }); };
    equal([await order.submit(), order.error("address.city")(), order.saveError()], [false, "Rejected", null]);
    order.set("address", { city: "Cusco", geo: { lat: 2 } });
    equal(order.error("address.city")(), null);
    answer = () => { throw Object.assign(new Error("no"), { fields: { address: { zip: "Unknown" } } }); };
    equal([await order.submit(), order.saveError().message], [false, "no"]);
    answer = () => {};
    equal([await order.submit(), saved.at(-1).address, order.isDirty()], [true, { city: "Cusco", geo: { lat: 2 } }, false]);

    order.set("a.b", 7); // A field with that exact name
    equal([order.values()["a.b"], order.value("a.b")()], [7, 7]);
    throws(() => input().$field(order, "address.cty"), 'the form has no field "address.cty"');
    throws(() => input().$field(line, "size.height"), 'have no field "size.height"');
});

test("form: moveTo() moves a row with its content, its error and the focus, and add() inserts", async () => {
    const order = createForm({
        initial: { lines: [{ name: "a" }, { name: "" }, { name: "c" }] },
        validate: ({ lines }) => ({ lines: lines.map(({ name }) => ({ name: !name && "Empty" })) }),
        save: () => {}
    });
    const lines = order.list("lines");
    const rows = [];
    mount(() => div({ id: "rows" }, lines.each((line) => {
        rows.push(line);
        return div(input().$field(line, "name"), p().$error(line, "name"), button("Up").$onClick(() => line.moveTo(line.index() - 1)));
    })));
    const read = () => [...find("#rows").children].map(row => [row.children[0].value, row.children[1].textContent]);
    await order.submit();
    flushUpdates();
    const moved = find("#rows").children[1];
    moved.lastChild.focus();
    moved.lastChild.click();
    flushUpdates();
    equal([read(), find("#rows").firstElementChild === moved, document.activeElement === moved.lastChild], [[["", "Empty"], ["a", ""], ["c", ""]], true, true]);
    moved.lastChild.click(); // It is already the first
    rows[1].moveTo(99);
    flushUpdates();
    equal([read(), rows[1].index()], [[["a", ""], ["c", ""], ["", "Empty"]], 2]);
    lines.add({ name: "b" }, 1);
    lines.add({ name: "z" });
    flushUpdates();
    equal([read().map(([name]) => name), rows.length], [["a", "b", "c", "", "z"], 5]);
});

test("form: a row that is twice in a list is edited, moved and removed on its own", async () => {
    const ROW = { name: "" };
    const order = createForm({
        initial: { lines: [ROW, ROW] },
        validate: ({ lines }) => ({ lines: lines.map(({ name }) => ({ name: !name && "Empty" })) }),
        save: () => {}
    });
    const rows = [];
    mount(() => div({ id: "rows" }, order.list("lines").each((line) => {
        rows.push(line);
        return div(input().$field(line, "name"), p().$error(line, "name"));
    })));
    const elements = () => [...find("#rows").children];
    const read = () => elements().map(row => [row.children[0].value, row.children[1].textContent]);
    const [first, second] = elements();
    equal(order.isDirty(), false);
    await order.submit();
    flushUpdates();
    equal(read(), [["", "Empty"], ["", "Empty"]]);

    second.firstChild.focus();
    write("#rows > :nth-child(2) input", "b");
    equal([read(), order.values().lines, document.activeElement === second.firstChild], [[["", "Empty"], ["b", ""]], [{ name: "" }, { name: "b" }], true]);
    equal([ROW, elements()[0] === first, elements()[1] === second, rows.length], [{ name: "" }, true, true, 2]);

    order.reset();
    flushUpdates();
    rows.at(-1).moveTo(0);
    flushUpdates();
    rows.at(-1).set("name", "last");
    flushUpdates();
    equal(read().map(([name]) => name), ["last", ""]);
    rows.at(-1).remove();
    flushUpdates();
    equal(read().map(([name]) => name), [""]);

    // An earlier version of a row, next to the current one
    order.set("lines", [ROW]);
    flushUpdates();
    const [before] = order.values().lines;
    write("#rows input", "now");
    order.set("lines", [...order.values().lines, before]);
    flushUpdates();
    write("#rows > :nth-child(2) input", "copy");
    equal([read().map(([name]) => name), order.values().lines], [["now", "copy"], [{ name: "now" }, { name: "copy" }]]);
});

test("form: $error() shows the error of a field, and describes the field with it", async () => {
    const member = createTestForm({ initial: { name: "", mail: "" } });
    const isShown = signal(true);
    mount(() => div(
        input({ id: "name", "aria-describedby": "help" }).$field(member, "name"),
        p({ id: "help" }, "As in the passport"),
        when(isShown, () => p({ id: "name-error", class: "red" }).$error(member, "name")),
        small().$error(member, "mail"), // Before its field, and without an ID
        input({ id: "mail" }).$field(member, "mail")
    ));
    const read = () => [find("#name-error").hidden, find("#name-error").textContent, find("#name").getAttribute("aria-describedby"), find("#mail").getAttribute("aria-describedby")];
    equal([read(), find("small").hidden], [[true, "", "help", null], true]);

    await member.submit();
    flushUpdates();
    equal(read(), [false, "Write a name", "help name-error", find("small").id]);
    equal([find("small").hidden, find("small").textContent, find("small").id !== ""], [false, "Invalid email", true]);

    isShown.set(false);
    flushUpdates();
    equal(find("#name").getAttribute("aria-describedby"), "help");
    isShown.set(true);
    flushUpdates();
    equal(find("#name").getAttribute("aria-describedby"), "help name-error");

    write("#name", "Ana");
    write("#mail", "a@b.c");
    equal(read(), [true, "", "help", null]);
    throws(() => p().$error(member, "phone"), 'the form has no field "phone"');
    throws(() => p().$error({}, "name"), "needs a form of createForm()");
});

test("form: $error() works in rows, and for a whole list", async () => {
    const order = createForm({
        initial: { lines: [{ product: "" }, { product: "Pen" }] },
        validate: ({ lines }) => ({ lines: lines.length === 0 ? "Add a line" : lines.map(({ product }) => ({ product: !product && "Choose" })) }),
        save: () => {}
    });
    const lines = order.list("lines");
    let first;
    mount(() => div(
        lines.each((line) => {
            first ??= line;
            return div({ class: "line" }, input().$field(line, "product"), p().$error(line, "product"));
        }),
        p({ id: "list-error" }).$error(order, "lines")
    ));
    await order.submit();
    flushUpdates();
    const read = () => [...sandbox.querySelectorAll(".line")].map(row => [row.lastChild.textContent, row.lastChild.hidden, row.firstChild.getAttribute("aria-describedby") === row.lastChild.id]);
    equal([read(), find("#list-error").hidden], [[["Choose", false, true], ["", true, false]], true]);
    first.remove();
    flushUpdates();
    equal(read(), [["", true, false]]);
    mount(() => p({ id: "list-error" }).$error(order, "lines"));
    order.set("lines", []);
    flushUpdates();
    await order.submit();
    flushUpdates();
    equal([find("#list-error").textContent, find("#list-error").hidden], ["Add a line", false]);
});

test("form: radios choose one value, and form a group", () => {
    const contact = createForm({ initial: { size: "m", level: 1 }, save: () => {} });
    const radio = (name, value) => input({ type: "radio", value }).$field(contact, name);
    mount(() => div(radio("size", "s"), radio("size", "m"), radio("level", 1), radio("level", 2)));
    const [small, medium, one, two] = sandbox.querySelectorAll("input");
    equal([small.checked, medium.checked, one.checked, small.name === medium.name, small.name === one.name], [false, true, true, true, false]);
    small.click();
    two.click();
    flushUpdates();
    equal([contact.values(), medium.checked], [{ size: "s", level: 2 }, false]);
    contact.reset();
    flushUpdates();
    equal([medium.checked, one.checked], [true, true]);
    throws(() => input({ type: "radio" }).$field(contact, "size"), "give a value to the radio");
});

test("form: a file field keeps the file, and reset() empties it", () => {
    const report = createForm({ initial: { photo: null, files: [] }, save: () => {} });
    mount(() => div(input({ type: "file" }).$field(report, "photo"), input({ type: "file" }).$attr("multiple", true).$field(report, "files")));
    const [photo, files] = sandbox.querySelectorAll("input");
    const choose = (element, ...names) => {
        const transfer = new DataTransfer();
        names.forEach(name => transfer.items.add(new File(["x"], name)));
        element.files = transfer.files;
        element.dispatchEvent(new Event("change"));
        flushUpdates();
    };
    choose(photo, "a.png");
    choose(files, "b.txt", "c.txt");
    equal([report.values().photo.name, report.values().files.map(file => file.name), photo.files.length, report.isDirty()], ["a.png", ["b.txt", "c.txt"], 1, true]);
    report.reset();
    flushUpdates();
    equal([report.values().photo, photo.files.length, files.files.length, report.isDirty()], [null, 0, 0, false]);
});

// A form whose email is checked by a server that answers when the test decides
function createCheckedForm(options = {}) {
    const asked = [];
    const account = createForm({
        initial: { mail: "own@x.cl" },
        validate: ({ mail }) => ({ mail: !mail.includes("@") && "Invalid" }),
        check: { mail: (mail, { signal }) => new Promise((resolve, reject) => asked.push({ mail, signal, resolve, reject })) },
        save: values => values,
        ...options
    });
    mount(() => div(input().$field(account, "mail"), p(account.error("mail")), span(() => account.isChecking("mail") && "Checking")));
    const field = find("input");
    const leave = () => { field.dispatchEvent(new Event("blur")); flushUpdates(); };
    return { account, asked, field, leave };
}

test("form check: asks the server when the user leaves the field, once for each value", async () => {
    const { asked, field, leave } = createCheckedForm();
    leave();
    changeField(field, "wrong");
    leave();
    equal([asked.length, find("p").textContent], [0, "Invalid"]); // The saved value and the wrong ones are not asked
    changeField(field, "used@x.cl");
    leave();
    equal([asked.length, find("span").textContent], [1, "Checking"]);
    asked[0].resolve("Already used");
    await settle();
    leave();
    equal([asked.length, find("span").textContent, find("p").textContent], [1, "", "Already used"]);
    changeField(field, "free@x.cl");
    equal(find("p").textContent, "");
    changeField(field, "used@x.cl");
    equal(find("p").textContent, "Already used");
});

test("form check: an old answer does not affect a newer value", async () => {
    const { account, asked, field, leave } = createCheckedForm();
    changeField(field, "a@x.cl");
    leave();
    changeField(field, "b@x.cl");
    equal(find("span").textContent, "");
    leave();
    asked[1].resolve(null);
    asked[0].resolve("Already used");
    await settle();
    equal([asked[0].signal.aborted, find("p").textContent], [true, ""]);
    changeField(field, "c@x.cl");
    leave();
    account.reset();
    asked[2].resolve("Already used");
    await settle();
    equal([asked[2].signal.aborted, find("p").textContent, field.value], [true, "", "own@x.cl"]);
});

test("form check: saving waits for the answer, and asks what was not asked", async () => {
    const saved = [];
    const { account, asked, field } = createCheckedForm({ save: values => { saved.push(values.mail); } });
    changeField(field, "used@x.cl");
    const first = account.submit();
    equal([asked.length, account.isSaving(), await account.submit()], [1, true, false]);
    asked[0].resolve("Already used");
    equal(await first, false);
    flushUpdates();
    equal([saved, account.isSaving(), find("p").textContent, document.activeElement === field], [[], false, "Already used", true]);
    changeField(field, "free@x.cl");
    const second = account.submit();
    asked[1].resolve(undefined);
    equal([await second, saved, account.isDirty()], [true, ["free@x.cl"], false]);
});

test("form check: if the server cannot be asked, saving is not blocked", async () => {
    const { account, asked, field, leave } = createCheckedForm();
    changeField(field, "new@x.cl");
    leave();
    asked[0].reject(new Error("offline"));
    await settle();
    equal([find("p").textContent, loggedWarnings.length], ["", 1]);
    const isSaved = account.submit();
    equal(asked.length, 2); // It tries once more
    asked[1].reject(new Error("offline"));
    equal(await isSaved, true);
});

// --- hui-data: data that updates on its own ---

// Pretends that time passed, or that the tab is hidden
async function withClock(run) {
    const { now } = Date;
    let extraTime = 0;
    let isHidden = false;
    Date.now = () => now.call(Date) + extraTime;
    Object.defineProperty(document, "hidden", { configurable: true, get: () => isHidden });
    const comeBack = (time) => {
        extraTime += time;
        document.dispatchEvent(new Event("visibilitychange"));
        flushUpdates();
    };
    try {
        await run({ comeBack, hide: (value) => { isHidden = value; } });
    } finally {
        Date.now = now;
        delete document.hidden;
    }
}

test("resource: keepFresh loads again when the user comes back, without the page noticing", async () => {
    await withClock(async ({ comeBack, hide }) => {
        const { requests, load } = createFakeApi();
        let user;
        mount(() => { user = resource(() => 1, load, { keepFresh: true }); return p(user); });
        comeBack(60000);
        equal(requests.length, 1); // The first answer has not arrived
        requests[0].resolve("old");
        await settle();
        comeBack(1000);
        equal(requests.length, 1); // Too soon
        hide(true);
        comeBack(60000);
        equal(requests.length, 1);
        hide(false);
        comeBack(0);
        equal([requests.length, user(), user.isLoading()], [2, "old", false]);
        comeBack(60000);
        equal(requests.length, 2); // One is on its way
        requests[1].resolve("new");
        await settle();
        equal(sandbox.textContent, "new");
        mount(() => null);
        comeBack(60000);
        equal(requests.length, 2);
    });
});

test("resource: keepFresh keeps the data if it fails, and tries when the connection comes back", async () => {
    await withClock(async ({ comeBack }) => {
        const { requests, load } = createFakeApi();
        let user;
        mount(() => { user = resource(() => 1, load, { keepFresh: true }); return [p(user), p(() => user.error())]; });
        requests[0].resolve("data");
        await settle();
        comeBack(60000);
        requests[1].reject("offline");
        await settle();
        equal([user(), user.error(), user.isLoading()], ["data", "offline", false]);
        window.dispatchEvent(new Event("online"));
        flushUpdates();
        equal([requests.length, user.error()], [3, "offline"]); // The message stays until there is an answer
        requests[2].resolve("fresh");
        await settle();
        equal([user(), user.error()], ["fresh", null]);
    });
});

test("resource: a manual reload during an automatic one shows that it is loading", async () => {
    await withClock(async ({ comeBack }) => {
        const { requests, load } = createFakeApi();
        let user;
        mount(() => { user = resource(() => 1, load, { keepFresh: true, cache: "fresh-manual" }); return p(user); });
        requests[0].resolve("a");
        await settle();
        comeBack(60000);
        user.reload();
        flushUpdates();
        equal([requests.length, requests[1].signal.aborted, user.isLoading()], [3, true, true]);
        requests[2].resolve("b");
        await settle();
        equal([user(), user.isLoading()], ["b", false]);
    });
});

test("resource: those that share a cache are refreshed with one request", async () => {
    await withClock(async ({ comeBack }) => {
        const { requests, load } = createFakeApi();
        const options = { keepFresh: true, cache: "fresh-shared" };
        mount(() => [p(resource(() => 1, load, options)), p(resource(() => 1, load, options))]);
        requests[0].resolve("a");
        await settle();
        comeBack(60000);
        equal(requests.length, 2);
        requests[1].resolve("b");
        await settle();
        equal(sandbox.textContent, "bb");
    });
});

test("resource: refreshEvery repeats, waits for each answer, and stops with the component", async () => {
    const { requests, load } = createFakeApi();
    let user;
    mount(() => { user = resource(() => 1, load, { refreshEvery: 20 }); return p(user); });
    await settle(60);
    equal(requests.length, 1);
    requests[0].resolve("a");
    await settle(60);
    equal([requests.length, user.isLoading()], [2, false]);
    requests[1].resolve("b");
    await settle();
    equal(user(), "b");
    mount(() => null);
    const { length } = requests;
    await settle(60);
    equal(requests.length, length);
});

test("resource: without the options, coming back does not load anything", async () => {
    await withClock(async ({ comeBack }) => {
        const { requests, load } = createFakeApi();
        mount(() => p(resource(() => 1, load)));
        requests[0].resolve("a");
        await settle();
        comeBack(60000);
        equal(requests.length, 1);
    });
});

test("liveSignal: shows what arrives, and closes with the component", () => {
    const log = [];
    let send;
    mount(() => p(liveSignal("waiting", (set, update) => {
        send = { set, update };
        return () => log.push("closed");
    })));
    equal(sandbox.textContent, "waiting");
    send.set("a");
    send.update(text => `${text}b`);
    flushUpdates();
    equal(sandbox.textContent, "ab");
    mount(() => null);
    send.set("late");
    equal(log, ["closed"]);
});

test("liveSignal: connects again when a signal that it reads changes", () => {
    const room = signal(1);
    const log = [];
    const sets = [];
    mount(() => p(liveSignal("-", (set) => {
        const id = room();
        log.push(`open ${id}`);
        sets.push(set);
        return () => log.push(`close ${id}`);
    })));
    sets[0]("first");
    flushUpdates();
    room.set(2);
    flushUpdates();
    sets[0]("late");
    flushUpdates();
    equal([log, sandbox.textContent], [["open 1", "close 1", "open 2"], "-"]);
});

test("liveSignal: explains that it needs to close the connection", () => {
    mount(() => p(liveSignal(0, () => {})));
    equal(loggedErrors[0][0].message.includes("how to close the connection"), true);
});

// --- Animations ---

// Decides what the user prefers, whatever the computer of the tests has
async function withMotion(isReduced, run) {
    const { matchMedia } = window;
    window.matchMedia = () => /** @type {any} */ ({ matches: isReduced });
    try {
        await run();
    } finally {
        window.matchMedia = matchMedia;
    }
}

const animatedRow = (item) => li(() => item().name).$animate({ enter: "test-enter", leave: "test-leave" });
const showRows = () => [...sandbox.querySelectorAll("li")].map(row => row.textContent + (row.inert ? "*" : "")).join(" ");
const createRows = (...names) => names.map(name => ({ id: name, name }));

test("$animate: what leaves each() stays in its place until its animation ends", async () => {
    await withMotion(false, async () => {
        const list = signal(createRows("a", "b", "c"));
        mount(() => ul(each(list, item => item.id, animatedRow)));
        const [a, , c] = sandbox.querySelectorAll("li");
        list.set(createRows("a", "c"));
        flushUpdates();
        equal([showRows(), sandbox.querySelectorAll("li")[1].className], ["a b* c", "test-leave"]);
        list.set(createRows("c", "d", "a"));
        flushUpdates();
        equal(showRows().replace(" b*", ""), "c d a");
        await settle(200);
        equal([showRows(), sandbox.querySelectorAll("li")[0] === c, sandbox.querySelectorAll("li")[2] === a], ["c d a", true, true]);
    });
});

test("$animate: rows that stay are not moved when others leave", async () => {
    await withMotion(false, async () => {
        const list = signal(createRows("a", "b", "c", "d"));
        mount(() => ul(each(list, item => item.id, item => li(input(), () => item().name).$animate({ leave: "test-leave" }))));
        const moved = [];
        const observer = new MutationObserver(records => moved.push(...records));
        observer.observe(find("ul"), { childList: true });
        list.set(createRows("b", "d"));
        flushUpdates();
        moved.push(...observer.takeRecords());
        equal([showRows(), moved.length], ["a* b c* d", 0]);
        observer.disconnect();
    });
});

test("$animate: a row that comes back while it leaves is a new one", async () => {
    await withMotion(false, async () => {
        const list = signal(createRows("a", "b"));
        mount(() => ul(each(list, item => item.id, animatedRow)));
        list.set(createRows("b"));
        flushUpdates();
        list.set(createRows("a", "b"));
        flushUpdates();
        equal(showRows().split(" ").sort(), ["a", "a*", "b"]);
        await settle(200);
        equal(showRows(), "a b");
    });
});

test("$animate: when() shows the next content while the previous one leaves", async () => {
    await withMotion(false, async () => {
        const isOpen = signal(true);
        const name = signal("Ana");
        let cleanupCount = 0;
        mount(() => div(when(isOpen, () => {
            onCleanup(() => cleanupCount++);
            return p("Hi ", name).$animate({ leave: "test-leave" });
        }, () => "closed")));
        isOpen.set(false);
        name.set("Luis");
        flushUpdates();
        equal([sandbox.textContent, cleanupCount], ["Hi Anaclosed", 1]); // It no longer follows its signals
        isOpen.set(true);
        flushUpdates();
        isOpen.set(false);
        flushUpdates();
        equal(sandbox.querySelectorAll("p").length, 2);
        await settle(200);
        equal(sandbox.textContent, "closed");
    });
});

test("$animate: removes at once what has no animation, or one that never ends, and also with a transition", async () => {
    await withMotion(false, async () => {
        const isOpen = signal(true);
        const leaveWith = (leave) => {
            isOpen.set(true);
            mount(() => div(when(isOpen, () => p("x").$animate({ leave }))));
            sandbox.offsetHeight; // A transition starts from what was shown
            isOpen.set(false);
            flushUpdates();
            return find("p") !== null;
        };
        equal([leaveWith("missing"), leaveWith("test-endless"), leaveWith("test-fade")], [false, false, true]);
        await settle(200);
        equal(find("p"), null);
        equal(leaveWith("test-paused"), true); // The limit of time removes it
        await settle(250);
        equal(find("p"), null);
    });
});

test("$animate: the entering class is removed when it ends", async () => {
    await withMotion(false, async () => {
        const list = signal(createRows("a"));
        mount(() => ul(each(list, item => item.id, animatedRow)));
        equal(find("li").className, "test-enter");
        await settle(200);
        equal(find("li").className, "");
    });
});

test("$animate: does nothing if the user prefers less motion, nor when the app is removed", async () => {
    const isOpen = signal(true);
    const view = () => div(when(isOpen, () => p("x").$animate({ enter: "test-enter", leave: "test-leave" })));
    await withMotion(true, async () => {
        mount(view);
        equal(find("p").className, "");
        isOpen.set(false);
        flushUpdates();
        equal(find("p"), null);
    });
    await withMotion(false, async () => {
        isOpen.set(true);
        mount(view)();
        equal(find("p"), null);
    });
});

test("$animate: the rows that change their place slide to it", async () => {
    await withMotion(false, async () => {
        const list = signal(createRows("a", "b", "c"));
        mount(() => ul(each(list, "id", item => li(item.name).$animate({ move: "test-slide", leave: "test-leave" }))));
        const [first, , last] = sandbox.querySelectorAll("li");
        const { top } = first.getBoundingClientRect();
        const bottom = last.getBoundingClientRect().top;
        list.change(items => items.reverse());
        flushUpdates();
        equal([showRows(), first.className, Math.round(first.getBoundingClientRect().top - top)], ["c b a", "test-slide", 0]);
        equal(sandbox.querySelectorAll("li")[1].className, ""); // It stays in the middle
        await settle(150);
        equal([first.className, first.getAttribute("style") ?? "", first.getBoundingClientRect().top], ["", "", bottom]);

        // The ones below wait for the one that leaves, and then slide
        list.change(items => { items.shift(); });
        flushUpdates();
        equal([showRows(), first.className], ["c* b a", ""]);
        for (let i = 0; i < 100 && find("li") === last; i++) await settle(5);
        equal([showRows(), first.className], ["b a", "test-slide"]);
        await settle(150);
        equal([first.className, find("li").getBoundingClientRect().top], ["", top]);
    });
});

test("mountTest: does not find what is leaving", async () => {
    await withMotion(false, async () => {
        const isOpen = signal(true);
        const screen = mountTest(() => div(when(isOpen, () => button("Close").$animate({ leave: "test-leave" }).$onClick(() => isOpen.set(false)))));
        await screen.click("button");
        equal(screen.findAll("button"), []);
        screen.remove();
    });
});

// --- hui-element ---

test("defineElement: a tag in the HTML shows its component, and follows its attributes and properties", () => {
    defineElement("test-card", { userName: "nobody", age: 0, active: false, user: null }, ({ userName, age, active, user }) =>
        p(userName, " ", () => age() + 1, " ", () => String(active()), " ", when(user, current => span(current.mail))));
    sandbox.innerHTML = '<test-card user-name="Ana" age="30" active>old</test-card>';
    const card = find("test-card");
    equal([card.innerHTML.includes("old"), card.textContent, card.userName, card.age, card.active], [false, "Ana 31 true ", "Ana", 30, true]);
    card.removeAttribute("user-name");
    card.setAttribute("active", "false");
    card.age = 40;
    card.user = { mail: "ana@example.com" };
    flushUpdates();
    equal(card.textContent, "nobody 41 false ana@example.com");
});

test("defineElement: keeps what the page gave to the tag before its code arrived", () => {
    sandbox.innerHTML = "<test-early></test-early>";
    find("test-early").items = [1, 2];
    defineElement("test-early", { items: [] }, ({ items }) => p(() => items().join()));
    equal(find("test-early").textContent, "1,2");
    find("test-early").items = [3];
    flushUpdates();
    equal(find("test-early").textContent, "3");
});

test("defineElement: moving the tag keeps its state, and removing it runs the cleanups", async () => {
    const log = [];
    defineElement("test-moved", { value: 0 }, ({ value }) => {
        const count = signal(0);
        effect(() => { log.push(value()); });
        onCleanup(() => log.push("removed"));
        return button("Count ", count).$onClick(() => count.update(n => n + 1));
    });
    sandbox.innerHTML = "<div></div><test-moved></test-moved>";
    const moved = find("test-moved");
    find("button").click();
    find("div").append(moved);
    await settle();
    equal([moved.textContent, log], ["Count 1", [0]]);
    moved.remove();
    await settle();
    moved.value = 5;
    flushUpdates();
    equal(log, [0, "removed"]);
    sandbox.append(moved);
    equal([moved.textContent, log], ["Count 0", [0, "removed", 5]]);
});

test("defineElement: works inside a hui app, with $prop(), $bind() and its events", async () => {
    defineElement("test-counter", { value: 0, step: 1 }, ({ value, step }, host) =>
        button("Add").$onClick(() => {
            value.update(n => n + step());
            host.dispatchEvent(new Event("change"));
        }));
    const count = signal(5);
    const isShown = signal(true);
    mount(() => div(when(isShown, () => tag("test-counter").$prop("step", 2).$bind(count)), p(count)));
    find("button").click();
    flushUpdates();
    equal([count(), find("p").textContent], [7, "7"]);
    count.set(0);
    flushUpdates();
    equal(find("test-counter").value, 0);
    isShown.set(false);
    await settle();
    equal(find("test-counter"), null);
});

test("defineElement: an isolated one has its styles, content between its tags, and keeps the cursor", () => {
    const text = signal("abcd");
    defineElement("test-isolated", {}, () => [tag("style", "p { color: rgb(1, 2, 3); }"), p(tag("slot")), input().$bind(text)], { shadow: true });
    sandbox.innerHTML = "<p>outside</p><test-isolated>inside</test-isolated>";
    const { shadowRoot } = find("test-isolated");
    const color = (element) => getComputedStyle(element).color;
    equal([find("test-isolated").textContent, color(shadowRoot.querySelector("p")), color(find("p")) === "rgb(1, 2, 3)"], ["inside", "rgb(1, 2, 3)", false]);

    const field = shadowRoot.querySelector("input");
    field.focus();
    field.setSelectionRange(2, 2);
    text.set("abXcd");
    flushUpdates();
    equal([field.value, field.selectionStart], ["abXcd", 2]);
});

test("defineElement: moving rows keeps the focus inside an isolated one", () => {
    const rows = signal([{ id: 1 }, { id: 2 }]);
    defineElement("test-rows", {}, () => div(each(rows, "id", row => input({ id: () => `row-${row().id}` }))), { shadow: true });
    sandbox.innerHTML = "<test-rows></test-rows>";
    const { shadowRoot } = find("test-rows");
    for (const id of ["row-1", "row-2"]) {
        shadowRoot.getElementById(id).focus();
        rows.update(list => [...list].reverse());
        flushUpdates();
        equal(shadowRoot.activeElement?.id, id);
    }
});

test("defineElement: a name that all the tags have is an error", () => {
    throws(() => defineElement("test-wrong", { title: "" }, () => null), 'cannot have a property "title"');
});

// --- hui-dialog ---

const getDialog = () => document.querySelector("body > dialog");

test("openDialog: waits for the answer, and gives the focus back", async () => {
    const opener = button("Delete");
    document.body.append(opener);
    opener.focus();
    let cleanupCount = 0;
    const answer = openDialog(close => {
        onCleanup(() => cleanupCount++);
        return [p("Delete it?"), button("Yes").$onClick(() => close(true))];
    });
    equal([getDialog().matches(":modal"), getDialog().contains(document.activeElement)], [true, true]);
    getDialog().querySelector("button").click();
    equal([await answer, getDialog(), cleanupCount, document.activeElement === opener], [true, null, 1, true]);
    opener.remove();
});

test("openDialog: accepts a dialog() with its own classes, and its content is reactive", async () => {
    const name = signal("Ana");
    const answer = openDialog(close => dialog(p("Hi ", name), button("Ok").$onClick(() => close("ok"))).$class("box"));
    name.set("Luis");
    flushUpdates();
    equal([getDialog().className, getDialog().firstChild.textContent], ["box", "Hi Luis"]);
    getDialog().querySelector("button").click();
    equal(await answer, "ok");
});

test("openDialog: closing it without an answer returns undefined", async () => {
    const answer = openDialog(() => p("Wait"));
    getDialog().close(); // What Escape does
    equal([await answer === undefined, getDialog()], [true, null]);
    equal(await openDialog(close => { close(5); return null; }), 5);
    equal(getDialog(), null);
});

test("openDialog: closes with the component that opened it", async () => {
    let answer;
    const unmount = mount(() => {
        answer = openDialog(() => p("Welcome"));
        return p("Page");
    });
    equal(getDialog() !== null, true);
    unmount();
    equal([await answer === undefined, getDialog()], [true, null]);
});

test("openDialog: rejects if the view fails, and leaves nothing open", async () => {
    let message;
    await openDialog(() => { throw new Error("broken"); }).catch(error => { message = error.message; });
    equal([message, getDialog()], ["broken", null]);
});

test("openDialog: closes when the screen changes, but not with the query", async () => {
    await withRouter("/", { routes: { "/": () => p("Home"), "/users": () => p("Users") } }, async (router) => {
        const answer = openDialog(() => p("Wait"));
        router.setQuery({ q: "a" });
        flushUpdates();
        equal(getDialog() !== null, true);
        await router.navigate("/users");
        equal([await answer === undefined, getDialog()], [true, null]);
    });
});

test("openDialog: can ask before leaving a screen", async () => {
    const ask = () => openDialog(close => [
        button("Stay").$onClick(() => close(false)),
        button("Leave").$onClick(() => close(true))
    ]);
    let router;
    const formPage = () => {
        router.confirmLeave(() => true, ask);
        return p("Form");
    };
    await withRouter("/", { routes: { "/": () => p("Home"), "/form": formPage } }, async (current) => {
        router = current;
        await router.navigate("/form");
        const leave = async (choice) => {
            const hasLeft = router.navigate("/");
            await settle();
            getDialog().querySelectorAll("button")[choice].click();
            return [await hasLeft, router.path(), getDialog()];
        };
        equal(await leave(0), [false, "/form", null]);
        equal(await leave(1), [true, "/", null]);
    });
});

test("mountTest: uses the dialogs that a component opens", async () => {
    const answers = signal([]);
    const screen = mountTest(() => div(
        button("Ask").$onClick(async () => {
            const answer = await openDialog(close => [p("Sure?"), button("Yes").$onClick(() => close("yes"))]);
            answers.update(list => [...list, answer ?? "nothing"]);
        }),
        p(() => answers().join())
    ));
    await screen.click(screen.find("button", "Ask"));
    equal(screen.text(), "Ask Sure?Yes");
    await screen.click(screen.find("button", "Yes"));
    await screen.click(screen.find("button", "Ask"));
    await screen.press("Escape");
    equal(screen.text(), "Askyes,nothing");
    screen.remove();
});

// --- hui-popover ---

const getPopover = () => document.querySelector("[popover]:popover-open");
const isRemoved = () => document.querySelector("[popover]") === null; // A moment after it closes
const press = (key) => document.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
const focusedText = () => document.activeElement.textContent;

// A menu with what was chosen, and how many times its view was cleaned up
function createTestMenu(options) {
    const log = [];
    const choose = (name) => () => log.push(name);
    const opener = menu(button("Actions"), () => {
        onCleanup(() => log.push("cleanup"));
        return div({ class: "box" }, button("Edit").$onClick(choose("edit")), button({ disabled: true }, "Copy"), hr(), a({ href: "#deleted" }, "Delete").$onClick((event) => { event.preventDefault(); log.push("delete"); }));
    }, options);
    return { opener, log };
}

test("menu: opens next to its button, with the roles and the focus of a menu", async () => {
    const { opener, log } = createTestMenu();
    mount(() => form(opener).$onSubmit(() => log.push("sent")));
    equal([opener.type, opener.ariaExpanded, opener.getAttribute("aria-haspopup"), getPopover()], ["button", "false", "menu", null]);

    opener.click();
    const element = getPopover();
    equal([element.matches(":popover-open"), element.className, element.role, opener.ariaExpanded, opener.getAttribute("aria-controls") === element.id, element.getAttribute("aria-labelledby") === opener.id], [true, "box", "menu", "true", true, true]);
    equal([focusedText(), [...element.querySelectorAll("button, a")].map(item => [item.role, item.tabIndex])], ["Edit", [["menuitem", -1], ["menuitem", -1], ["menuitem", -1]]]);

    opener.click(); // The same button closes it
    equal([opener.ariaExpanded, opener.hasAttribute("aria-controls"), document.activeElement === opener], ["false", false, true]);
    await settle(20);
    equal([isRemoved(), log], [true, ["cleanup"]]);
});

test("menu: the keyboard opens it and moves through its actions, without the disabled ones", async () => {
    const { opener, log } = createTestMenu();
    mount(() => opener);
    opener.focus();
    press("ArrowUp");
    const visited = [focusedText()];
    for (const key of ["ArrowDown", "ArrowDown", "ArrowUp", "Home", "End"]) {
        press(key);
        visited.push(focusedText());
    }
    equal(visited, ["Delete", "Edit", "Delete", "Edit", "Edit", "Delete"]);
    press(" "); // Browsers only do it on their own in buttons
    equal([log, document.activeElement === opener], [["delete"], true]);
    await settle(20);

    press("ArrowDown");
    equal(focusedText(), "Edit");
    press("Tab");
    equal([opener.ariaExpanded, document.activeElement === opener], ["false", true]);
});

test("menu: choosing an action closes it, and a dialog that it opens gives the focus back to the button", async () => {
    let answer;
    const opener = menu(button("Actions"), () => [
        button({ "aria-disabled": "true" }, "Locked"),
        button("Delete").$onClick(() => { answer = openDialog(close => button("Yes").$onClick(() => close(true))); })
    ]);
    mount(() => opener);
    opener.click();
    const [locked, remove] = getPopover().querySelectorAll("button");
    locked.click();
    equal(opener.ariaExpanded, "true");
    remove.click();
    equal([opener.ariaExpanded, getDialog().contains(document.activeElement)], ["false", true]);
    getDialog().querySelector("button").click();
    equal([await answer, document.activeElement === opener], [true, true]);
});

test("menu: a link of the menu works, also outside the router, and its content is reactive", async () => {
    const canDelete = signal(false);
    mount(() => menu(button("Actions"), () => [a({ href: "#from-menu" }, "Go"), when(canDelete, () => button("Delete"))]));
    find("button").click();
    canDelete.set(true);
    flushUpdates();
    await settle();
    equal(getPopover().querySelector("button").role, "menuitem");
    getPopover().querySelector("a").click();
    equal(location.hash, "#from-menu");
    history.replaceState(null, "", location.pathname + location.search);
});

test("popover: stays open while it is used, and closes with close(), with its component, or when the focus leaves", async () => {
    const name = signal("");
    let cleanupCount = 0;
    const unmount = mount(() => [
        popover(button("Filters"), close => {
            onCleanup(() => cleanupCount++);
            return div({ "aria-label": "Filters" }, input().$bind(name), p(name), button("Done").$onClick(close));
        }),
        button("Next")
    ]);
    const [opener, next] = sandbox.querySelectorAll("button");
    const open = async () => {
        await settle(20);
        opener.click();
        return getPopover();
    };
    const element = await open();
    equal([element.role, element.hasAttribute("aria-labelledby"), document.activeElement === element.firstChild], ["dialog", false, true]);
    element.firstChild.value = "Ana";
    element.firstChild.dispatchEvent(new Event("input"));
    flushUpdates();
    element.children[1].click();
    equal([element.children[1].textContent, opener.ariaExpanded], ["Ana", "true"]);
    element.lastChild.click();
    equal([opener.ariaExpanded, document.activeElement === opener], ["false", true]);

    await open();
    next.focus();
    equal([opener.ariaExpanded, document.activeElement === next], ["false", true]);

    await open();
    unmount();
    equal([isRemoved(), cleanupCount], [true, 3]);
});

test("popover: works inside a dialog, and a menu inside a panel does not close it", async () => {
    const answer = openDialog(() => popover(button("Filters"), () => div(menu(button("Order"), () => button("By name")))));
    getDialog().querySelector("button").click();
    const panel = getPopover();
    panel.querySelector("button").click();
    const inner = panel.querySelector("[popover]");
    equal([getDialog().contains(panel), panel.matches(":popover-open"), inner.matches(":popover-open"), focusedText()], [true, true, true, "By name"]);
    inner.querySelector("button").click();
    equal([panel.matches(":popover-open"), inner.matches(":popover-open"), focusedText()], [true, false, "Order"]);
    getDialog().close();
    await answer;
    equal(getPopover(), null);
});

test("popover: is placed below, above, or where it fits, always inside the window", async () => {
    const place = async (styles, size, options) => {
        const opener = button("Open").$style("cssText", `position: fixed; width: 80px; height: 20px; padding: 0; ${styles}`);
        const unmount = mount(() => popover(opener, () => div(div().$style("height", `${size[1]}px`))
            .$style("cssText", `margin: 4px; padding: 0; border: 0; width: ${size[0]}px`), options));
        opener.click();
        const boxes = [getPopover().getBoundingClientRect(), opener.getBoundingClientRect()];
        unmount();
        return boxes;
    };
    const { clientWidth, clientHeight } = document.documentElement;
    let [box, near] = await place("left: 100px; top: 50px", [120, 60]);
    equal([box.left, box.top], [near.left, near.bottom + 4]);
    [box, near] = await place("left: 100px; top: 50px", [120, 60], { align: "end" });
    equal([box.right, box.top], [near.right, near.bottom + 4]);
    [box, near] = await place("left: 100px; top: 50px; direction: rtl", [120, 60]);
    equal(box.right, near.right);
    [box, near] = await place("right: 0; bottom: 10px", [120, 60]);
    equal([box.right, box.bottom], [clientWidth - 4, near.top - 4]);
    [box] = await place("left: 0; top: 50px", [120, 60], { align: "end" });
    equal(box.left, 4);
    [box, near] = await place("left: 0; top: 50px", [120, 9000]);
    equal([box.top, box.bottom], [near.bottom + 4, clientHeight - 4]);
});

test("popover: closes when the screen changes, but not with the query", async () => {
    await withRouter("/", { routes: { "/": () => p("Home"), "/users": () => p("Users") } }, async (router) => {
        const opener = popover(button("Filters"), () => p("Role"));
        document.body.append(opener);
        opener.click();
        router.setQuery({ q: "a" });
        flushUpdates();
        equal(opener.ariaExpanded, "true");
        await router.navigate("/users");
        equal(opener.ariaExpanded, "false");
        opener.remove();
    });
});

test("popover: an error of its view leaves nothing open", () => {
    let failure;
    const stop = listen(window, "error", (event) => { event.preventDefault(); failure = event.error.message; });
    const opener = popover(button("Filters"), () => { throw new Error("broken"); });
    mount(() => opener);
    opener.click();
    stop();
    equal([failure, getPopover(), opener.ariaExpanded], ["broken", null, "false"]);
});

test("mountTest: uses menus and panels, and closes them with Escape or a click outside", async () => {
    const chosen = signal("nothing");
    const screen = mountTest(() => div(menu(button("Actions"), () => button("Edit").$onClick(() => chosen.set("edit"))), p(chosen)));
    await screen.click(screen.find("button", "Actions"));
    equal(screen.text(), "Actionsnothing Edit");
    await screen.press("Escape");
    equal(screen.text(), "Actionsnothing");
    await screen.click(screen.find("button", "Actions"));
    await screen.click("p");
    equal(screen.findAll("[role=menuitem]").length, 0);
    await screen.click(screen.find("button", "Actions"));
    await screen.click(screen.find("button", "Edit"));
    equal(screen.text(), "Actionsedit");
    screen.remove();
});

// --- hui-list ---

const createItems = (count) => Array.from({ length: count }, (_, id) => ({ id, name: `row ${id}` }));
const showItem = (item) => div(input(), span(() => item().name));

function scrollList(top) {
    const list = find("[role=list]");
    list.scrollTop = top;
    list.dispatchEvent(new Event("scroll"));
    return list;
}

// The rows that should be visible and are not in their place
function findGaps() {
    const list = find("[role=list]");
    const top = list.getBoundingClientRect().top;
    const missing = [];
    for (let index = Math.floor(list.scrollTop / 40); index * 40 < list.scrollTop + 400; index++) {
        const row = find(`[aria-posinset="${index + 1}"]`);
        const position = row && Math.round(row.getBoundingClientRect().top - top + list.scrollTop);
        if (position !== index * 40 || !row.textContent.endsWith(`row ${index}`)) missing.push([index, position]);
    }
    return missing;
}

test("performance: a list of 20,000 rows is created in less than 50 ms", () => {
    const items = createItems(20000);
    const start = performance.now();
    mount(() => virtualList(items, item => item.id, showItem, { rowHeight: 40, height: "400px" }));
    const time = performance.now() - start;
    if (time >= 50) throw new Error(`${time.toFixed(1)} ms`);
    return `${time.toFixed(1)} ms`;
});

test("virtualList: 20,000 rows scroll without gaps", async () => {
    mount(() => virtualList(createItems(20000), item => item.id, showItem, { rowHeight: 40, height: "400px" }));
    await settle(50);

    for (const top of [0, 37, 380, 4000, 4390, 400000, 799600, 5, 200020]) {
        const list = scrollList(top);
        equal([list.scrollTop, findGaps()], [top, []]);
        equal(sandbox.querySelectorAll("[role=listitem]").length <= 33, true);
    }
    equal([find("[role=listitem]").getAttribute("aria-setsize"), find("[role=list]").scrollHeight], ["20000", 800000]);
});

test("virtualList: keeps the near rows, and follows the changes of its items", async () => {
    const items = signal(createItems(1000));
    mount(() => virtualList(items, item => item.id, showItem, { rowHeight: 40, height: "400px" }));
    await settle(50);
    const field = find('[aria-posinset="8"] input');
    field.value = "draft";
    scrollList(200);
    equal(find('[aria-posinset="8"] input') === field, true);

    items.update(list => list.map(item => item.id === 7 ? { ...item, name: "changed" } : item));
    flushUpdates();
    equal([find('[aria-posinset="8"]').textContent, field.value], ["changed", "draft"]);

    items.update(list => list.slice(2));
    flushUpdates();
    equal([find('[aria-posinset="6"] input') === field, find("[role=listitem]").getAttribute("aria-setsize")], [true, "998"]);

    scrollList(30000);
    items.set(createItems(3)); // For example, after a search
    flushUpdates();
    equal(sandbox.textContent, "row 0row 1row 2");
    items.set([]);
    flushUpdates();
    equal(sandbox.querySelectorAll("[role=listitem]").length, 0);
});

test("virtualList: the keyboard continues in the list when the row with the focus is removed", async () => {
    mount(() => virtualList(createItems(1000), item => item.id, showItem, { rowHeight: 40, height: "400px" }));
    await settle(50);
    find("[role=listitem] input").focus();
    const list = scrollList(20000);
    equal(document.activeElement === list, true);
});

test("virtualList: measures itself when it is shown or its size changes", async () => {
    const isHidden = signal(true);
    mount(() => div(virtualList(createItems(1000), item => item.id, showItem, { rowHeight: 40, height: "100%" }))
        .$style("display", () => isHidden() ? "none" : "block")
        .$style("height", "400px"));
    await settle(50);
    isHidden.set(false);
    await settle(50);
    equal([findGaps(), sandbox.querySelectorAll("[role=listitem]").length], [[], 33]);
});

test("virtualList: resetOn goes back to the first row", async () => {
    const search = signal("");
    mount(() => virtualList(createItems(1000), item => item.id, showItem, { rowHeight: 40, height: "400px", resetOn: search }));
    await settle(50);
    scrollList(20000);
    search.set("a");
    flushUpdates();
    equal([find("[role=list]").scrollTop, findGaps()], [0, []]);
});

test("virtualList: does not ask for more rows before it is measured", async () => {
    let calls = 0;
    mount(() => virtualList(createItems(20), item => item.id, showItem, { rowHeight: 28, height: "140px", onEnd: () => calls++ }));
    flushUpdates();
    equal(calls, 0);
    await settle(60);
    equal(calls, 0);
    scrollList(420);
    await settle(30);
    equal(calls > 0, true);
});

test("virtualList: asks for more rows until they fill it, but not while it is hidden", async () => {
    const items = signal(createItems(2));
    const isShown = signal(false);
    const addItems = () => items.update(list => createItems(list.length + 2));
    mount(() => div(virtualList(items, item => item.id, showItem, { rowHeight: 28, height: "140px", onEnd: addItems }))
        .$style("display", () => isShown() ? "block" : "none"));
    await settle(60);
    equal(items().length, 2);
    isShown.set(true);
    await settle(100);
    equal([items().length >= 5, items().length <= 20], [true, true]);
});

test("virtualList: accepts the name of the key, and its view reads the fields", () => {
    const items = signal([{ id: 1, name: "Ana" }, { id: 2, name: "Bea" }]);
    mount(() => virtualList(items, "id", item => p(item.name), { rowHeight: 20, height: "100px" }));
    items.update(([first, second]) => [first, { ...second, name: "Eva" }]);
    flushUpdates();
    equal([...sandbox.querySelectorAll("p")].map(element => element.textContent), ["Ana", "Eva"]);
});

test("virtualList: explains what is missing", () => {
    const create = (options) => () => virtualList([], item => item, showItem, options);
    throws(create({ height: "400px" }), "rowHeight");
    throws(create({ rowHeight: 40, height: 400 }), "unit");
});

// --- hui-test ---

function contactForm(save) {
    const contact = createForm({
        initial: { name: "", mail: "", role: "a" },
        validate: ({ name, mail }) => ({ name: !name && "Write a name", mail: !mail.includes("@") && "Invalid email" }),
        save
    });
    const line = (text, name, control) => div(label(text, control.$field(contact, name)), when(contact.error(name), () => p(contact.error(name))));
    return form(
        line("Name", "name", input()),
        line("Email", "mail", input()),
        line("Role", "role", select(option({ value: "a" }, "Admin"), option({ value: "g" }, "Guest"))),
        button("Save").$attr("disabled", contact.isSaving),
        p(contact.result)
    ).$onSubmit(contact.submit);
}

test("mountTest: uses a form like a person", async () => {
    const screen = mountTest(() => contactForm(values => new Promise(resolve => setTimeout(() => resolve(`Saved ${values.name}, ${values.role}`), 30))));
    await screen.type(screen.field("Email"), "ana");
    equal(screen.text().includes("Invalid email"), false);
    await screen.click(screen.field("Name")); // Leaves the previous field
    equal(screen.text().includes("Invalid email"), true);
    await screen.type(screen.field("Email"), "ana@example.com");
    await screen.click(screen.find("button", "Save"));
    equal([screen.text().includes("Write a name"), document.activeElement === screen.field("Name")], [true, true]);
    await screen.type(screen.field("Name"), "Ana");
    await screen.type(screen.field("Role"), "Guest");
    await screen.leave();
    screen.field("Name").focus();
    await screen.press("Enter");
    let message;
    await screen.click(screen.find("button")).catch(error => { message = error.message; });
    equal(message, 'hui-test: "Save" is disabled, so it cannot be clicked');
    await screen.waitFor(() => screen.text().includes("Saved Ana, g"));
    screen.remove();
    equal(document.getElementById(screen.root.id), null);
});

test("mountTest: an error of the component makes the test fail", async () => {
    throws(() => mountTest(() => { throw new Error("broken"); }), "broken");
    const user = signal({ name: "Ana" });
    const screen = mountTest(() => div(button("Log out").$onClick(() => user.set(null)), p(() => user().name)));
    let message;
    await screen.click("button").catch(error => { message = error.message; });
    equal(message.includes("null"), true);
    screen.remove();
});

test("mountTest: explains what it did not find", async () => {
    const screen = mountTest(() => p("Hello"));
    throws(() => screen.find("button", "Save"), 'there is no "button" with "Save" in: Hello');
    throws(() => screen.field("Name"), 'no field "Name"');
    let message;
    await screen.waitFor(() => screen.text() === "Bye", { timeout: 30 }).catch(error => { message = error.message; });
    equal(message.includes("did not happen in 30 ms") && message.includes("The page shows: Hello"), true);
    screen.remove();
});

// --- hui-dev ---

// Opens a page with the panel, which reads the names of the signals from the files
async function openDevPage() {
    const frame = document.createElement("iframe");
    frame.src = new URL("./dev.html", document.baseURI).href;
    const isLoaded = new Promise(resolve => frame.addEventListener("load", resolve));
    sandbox.append(frame);
    await isLoaded;
    const view = /** @type {any} */ (frame.contentWindow);
    const readPanel = () => [...view.document.getElementById("hui-dev").shadowRoot.querySelectorAll("li")].map(item => item.textContent);
    return { view, readPanel };
}

test("hui-dev: tells which signal changed and how many parts were updated", async () => {
    const { view, readPanel } = await openDevPage();
    view.document.querySelector("button").click();
    await settle(100);
    const [last] = readPanel();
    equal([last.includes("count (dev.js:"), last.includes("0 → 1"), last.includes("2 parts updated")], [true, true, true]);
});

test("hui-dev: tells which component has an error, and names what is inside a resource", async () => {
    const { view, readPanel } = await openDevPage();
    await settle(100);
    equal(readPanel().some(text => text.includes("user.data (dev.js:") && text.includes('"Ana"')), true);
    view.document.querySelectorAll("button")[1].click();
    await settle(100);
    const [last] = readPanel();
    equal([/, in profile \(dev\.js:\d+\) in devPage \(dev\.js:\d+\)$/.test(last), view.document.getElementById("hui-dev").shadowRoot.getElementById("open").className], [true, "failed"]);
});

// Opens that page as an app with room for the panel
async function openDevPanel() {
    const { view } = await openDevPage();
    Object.assign(view.frameElement.style, { width: "1000px", height: "800px" });
    await settle(100);
    const root = view.document.getElementById("hui-dev").shadowRoot;
    const get = (id) => root.getElementById(id);
    const readList = (id) => [...get(id).children].filter(item => !item.hidden).map(item => item.textContent);
    get("open").click();
    return { view, get, readList };
}

// Points at an element with the mode "Inspect", as a person would
async function inspect({ view, get }, selector) {
    get("inspect").click();
    const { left, top, width, height } = view.document.querySelector(selector).getBoundingClientRect();
    get("cover").dispatchEvent(new view.MouseEvent("click", { bubbles: true, composed: true, clientX: left + Math.min(width, 40) / 2, clientY: top + height / 2 }));
    await settle(100);
}

test("hui-dev: shows only what is different, and the component of each part", async () => {
    const { view, get, readList } = await openDevPanel();
    view.tasks.update(list => list.map(task => task.id === 1 ? { ...task, text: "Paint the door" } : task));
    await settle(100);
    const [last] = readList("changes");
    equal([/tasks \(dev\.js:\d+\): \[0\]\.text: "Paint" → "Paint the door"/.test(last), last.includes("2 parts updated: "), last.includes("taskList"), last.includes("taskRow"), /^\d\d:\d\d:\d\d · [\d.]+ ms/.test(last)], [true, true, true, true, true]);

    view.tasks.update(list => [...list, { id: 3, text: "Read", isDone: false }]);
    await settle(100);
    equal(readList("changes")[0].includes('+1 item: {"id":3'), true);

    const change = get("changes").querySelector("details");
    change.open = true;
    await settle(100);
    equal(change.querySelector("pre").textContent.includes('"text": "Read"'), true);
});

test("hui-dev: hides the internal changes of hui until they are asked for", async () => {
    const { view, get, readList } = await openDevPanel();
    const readNames = () => [...get("changes").querySelectorAll("li:not([hidden]) details:not([hidden]) .name")].map(name => name.textContent);
    view.search.set("b");
    await settle(100);
    equal([readList("changes")[0].includes("search (dev.js:"), readNames().some(name => name.startsWith("found.isLoading"))], [true, false]);
    equal(get("note").textContent.includes("internal"), true);
    get("internal").click();
    equal([readNames().some(name => name.startsWith("found.isLoading")), readList("changes").length], [true, get("changes").children.length]);
});

test("hui-dev: filters and pauses the list", async () => {
    const { view, get, readList } = await openDevPanel();
    view.document.querySelector("button").click();
    view.tasks.update(list => list.slice(1));
    await settle(100);
    get("filter").value = "PAINT";
    get("filter").dispatchEvent(new view.Event("input"));
    equal([readList("changes").length, readList("changes")[0].includes('−1 item: {"id":1'), get("note").textContent.includes("hidden by the filter")], [1, true, true]);

    get("filter").value = "";
    get("filter").dispatchEvent(new view.Event("input"));
    const { length } = readList("changes");
    get("pause").click();
    view.document.querySelector("button").click();
    await settle(100);
    equal(readList("changes").length, length);
    get("pause").click();
    view.document.querySelector("button").click();
    await settle(100);
    equal(readList("changes").length, length + 1);
});

test("hui-dev: inspecting tells the component, the signals and the updates, without a click for the app", async () => {
    const panel = await openDevPanel();
    const { view, get } = panel;
    let clicks = 0;
    view.document.addEventListener("click", event => { if (event.composedPath()[0] === get("cover")) clicks++; }, true);
    await inspect(panel, "#task-1");
    const text = get("inspection").textContent;
    equal([clicks, /Created by taskRow \(dev\.js:\d+\) in taskList/.test(text), text.includes("an item of pendingTasks (dev.js:"), text.includes("tasks (dev.js:"), text.includes("updated 0 times"), text.includes('"Paint"')], [0, true, true, true, true, true]);

    view.tasks.update(list => list.map(task => task.id === 1 ? { ...task, text: "Rest" } : task));
    await settle(100);
    equal([get("inspection").textContent.includes("updated 1 time "), get("inspection").textContent.includes('"Rest"')], [true, true]);

    view.tasks.set([]);
    await settle(100);
    equal(get("inspection").textContent.includes("no longer in the page"), true);

    await inspect(panel, "#fixed");
    equal(get("inspection").textContent.includes("Nothing here can change"), true);
});

test("hui-dev: Escape stops inspecting, and the app does not receive it", async () => {
    const { view, get } = await openDevPanel();
    let keys = 0;
    view.document.addEventListener("keydown", () => keys++);
    const press = () => view.document.body.dispatchEvent(new view.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    get("inspect").click();
    press();
    equal([get("cover").hidden, keys], [true, 0]);
    press();
    equal(keys, 1);
});

test("hui-dev: lists the requests with their state, retries, cache and errors", async () => {
    const { view, get, readList } = await openDevPanel();
    get("requests-tab").click();
    const last = () => readList("requests")[0];
    const { requests } = view.eval("({ requests })");
    equal([/found \(dev\.js:\d+\) load "a"/.test(last()), last().includes("in progress")], [true, true]);
    requests[0].reject(new Error("No connection"));
    await settle(100);
    equal([last().includes("in progress · 1 retry"), last().includes("No connection")], [true, true]);
    await settle(700);
    requests[1].resolve("Ana");
    await settle(100);
    equal([/done · [\d.]+ (ms|s) · 1 retry/.test(last()), last().includes("No connection")], [true, false]);

    view.search.set("b");
    await settle(100);
    view.search.set("a");
    await settle(100);
    equal([last().includes("in progress · shown from the cache meanwhile"), readList("requests")[1].includes("cancelled")], [true, true]);

    view.removal.run(7);
    await settle();
    equal(/removal \(dev\.js:\d+\) save 7/.test(last()), true);
    view.removal.cancel();
    await view.contact.submit();
    await settle(100);
    equal([/contact \(dev\.js:\d+\) save.*failed.*Rejected/.test(last()), readList("requests")[1].includes("cancelled")], [true, true]);
});

test("hui-dev: shows the warnings of hui, and counts the repeated ones", async () => {
    const { view, get, readList } = await openDevPanel();
    view.console.warn = () => {};
    view.console.error = () => {};
    view.eval("function careless() { const list = signal([]); list.set(list.peek()); } careless(); careless();");
    view.tasks.set([{ id: 1, text: "a" }, { id: 1, text: "b" }]);
    await settle(100);
    get("warnings-tab").click();
    const [repeatedKey, sameObject] = readList("warnings");
    equal([repeatedKey.includes("repeated key: 1"), sameObject.includes("a signal received the same object"), sameObject.includes("×2")], [true, true, true]);
});

test("hui-dev: moves and resizes with the keyboard, and remembers it", async () => {
    const { view, get } = await openDevPanel();
    const read = () => { const { left, top, width, height } = get("panel").getBoundingClientRect(); return [left, top, width, height]; };
    const press = (id, key) => get(id).dispatchEvent(new view.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
    const [left, top, width, height] = read();
    press("move", "ArrowLeft");
    press("move", "ArrowUp");
    equal(read(), [left - 20, top - 20, width, height]);
    press("resize", "ArrowLeft");
    equal(read(), [left - 40, top - 20, width + 20, height]);
    equal(JSON.parse(view.sessionStorage.getItem("hui-dev-panel")).box.width, width + 20);
    view.sessionStorage.removeItem("hui-dev-panel");
    view.sessionStorage.removeItem("hui-dev");
});

test("hui-dev: without it, the core does not report anything", () => {
    equal([hui.getInspector(), Object.keys(hui).includes("getInspector")], [null, false]);
});

// --- Types ---

test("types: hui-globals.d.ts declares every global function", async () => {
    const types = await (await fetch("../src/hui-globals.d.ts")).text();
    const core = await (await fetch("../src/hui.js")).text();
    const declared = core.slice(core.lastIndexOf("var {"));
    const isDeclared = (name) => new RegExp(`declare var ${name}:`).test(types) || new RegExp(`\\b${name}\\b`).test(declared);
    equal(Object.keys(hui).filter(name => !["resource", "action", "createRouter"].includes(name) && !isDeclared(name)), []);
});

// --- Documentation ---

const SOURCE_FILES = ["hui.js", "hui-data.js", "hui-router.js", "hui-forms.js", "hui-list.js", "hui-dialog.js", "hui-popover.js", "hui-element.js", "hui-test.js", "hui-dev.js"];
const readFile = async (path) => (await fetch(path)).text();

test("documentation: every function and method of the source has an explanation", async () => {
    const missing = [];
    for (const file of SOURCE_FILES) {
        const lines = (await readFile(`../src/${file}`)).split(/\r?\n/);
        lines.forEach((line, index) => {
            const name = line.match(/^\s*(?:async )?function (\w+)/)?.[1] ?? line.match(/^\s*\* @property \{.*\} (\$\w+)$/)?.[1];
            const isExplained = name?.startsWith("$") ? false : lines[index - 1]?.trimEnd().endsWith("*/");
            if (name && !isExplained) missing.push(`${file}:${index + 1} ${name}`);
        });
    }
    equal(missing, []);
});

test("documentation: every parameter of the source has a type", async () => {
    /** Counts the parameters of "(a, { b, c } = {})": the commas inside a destructured one do not separate parameters. */
    const countParams = (text) => {
        let depth = 0;
        let count = 0;
        let isEmpty = true;
        for (const character of text) {
            if ("([{".includes(character)) depth++;
            else if (")]}".includes(character)) depth--;
            else if (character === "," && depth === 1) count++;
            if (depth === 0) break;
            if (!/[\s(]/.test(character)) isEmpty = false;
        }
        return isEmpty ? 0 : count + 1;
    };
    equal(["()", "(a) {", "(a, { b, c } = {}) {", "(a = () => {}, ...b) {"].map(countParams), [0, 1, 2, 2]);

    const missing = [];
    for (const file of SOURCE_FILES) {
        const source = await readFile(`../src/${file}`);
        for (const { 1: name, index } of source.matchAll(/^ *(?:async )?function (\w+)/gm)) {
            const comment = source.slice(source.lastIndexOf("/**", index), index);
            const typeCount = comment.match(/@param \{/g)?.length ?? 0;
            const paramCount = countParams(source.slice(source.indexOf("(", index)));
            if (typeCount !== paramCount) missing.push(`${file} ${name}: ${typeCount} of ${paramCount}`);
        }
    }
    equal(missing, []);
});

test("documentation: every public name appears in docs/docsApp.js", async () => {
    const docs = await readFile("../docs/docsApp.js");
    const router = createRouter({ routes: {}, base: "/hui-docs-test/" });
    router.stop();
    const contact = createTestForm();
    const data = resource(() => null, () => null);
    const pages = pagedResource(() => null, () => ({ items: [] }));
    const elements = [div(), a(), img(), button(), form(), label(), input(), textarea(), select(), option(), td()];
    const screen = mountTest(() => null);
    screen.remove();

    const names = [
        ...Object.keys(hui),
        ...elements.flatMap((element) => {
            const all = [];
            for (const name in element) all.push(name); // The methods are in the prototype
            return all.filter(name => name.startsWith("$"));
        }),
        ...[router, contact, data, pages, action(() => {}), screen].flatMap(object => Object.keys(object)).filter(name => name !== "toString"),
        ...Object.keys(signal(0))
    ];
    const internal = ["connect", "connectError"]; // Only $field() and $error() use them
    const isDocumented = (name) => new RegExp(`(^|[^\\w$])${name.replace("$", "\\$")}($|[^\\w])`).test(docs);
    equal([...new Set(names)].filter(name => !internal.includes(name) && !isDocumented(name)), []);
});

// --- Performance ---

test("performance: changing 1 of 1,000 rows takes less than 16 ms", () => {
    const list = signal(Array.from({ length: 1000 }, (_, id) => ({ id, name: `Name ${id}` })));
    mount(() => table(tbody(each(list, item => item.id, item => tr(td(() => item().id), td(() => item().name), td("role"), td(button("x")))))));
    const before = [...sandbox.querySelectorAll("tr")];

    const times = Array.from({ length: 15 }, (_, round) => {
        const start = performance.now();
        list.update(items => items.map(item => item.id === 500 ? { ...item, name: `Round ${round}` } : item));
        flushUpdates();
        sandbox.offsetHeight; // Includes the layout
        return performance.now() - start;
    }).sort((a, b) => a - b);

    const kept = [...sandbox.querySelectorAll("tr")].filter((row, index) => row === before[index]).length;
    equal([kept, before[500].children[1].textContent], [1000, "Round 14"]);
    if (times[7] >= 16) throw new Error(`median of ${times[7].toFixed(1)} ms`);
    return `median of ${times[7].toFixed(1)} ms`;
});

// --- Asynchronous states ---

// A function whose answers are given by the test, in order
function manualRequests() {
    const requests = [];
    const load = (...args) => new Promise((resolve, reject) => { requests.push({ args, resolve, reject }); });
    return { load, requests };
}

const states = {
    loading: () => p("Loading"),
    empty: () => p("Empty"),
    retrying: () => p("Retrying"),
    error: (reason, retry) => button(reason.message).$onClick(retry)
};

test("whenLoaded: shows loading, then the data, and the view runs once", async () => {
    const { load, requests } = manualRequests();
    let views = 0;
    let user;
    mount(() => {
        user = resource(() => 1, load);
        return whenLoaded(user, data => { views++; return p(() => data().name); }, states);
    });
    equal(sandbox.textContent, "Loading");
    requests[0].resolve({ name: "Ana" });
    await settle();
    const element = find("p");
    equal(sandbox.textContent, "Ana");
    user.reload();
    flushUpdates();
    equal(sandbox.textContent, "Ana");
    requests[1].resolve({ name: "Bruno" });
    await settle();
    equal([sandbox.textContent, views, find("p") === element], ["Bruno", 1, true]);
});

test("whenLoaded: the view reads the fields of the data", async () => {
    const id = signal(1);
    mount(() => whenLoaded(resource(id, async id => ({ id, name: `User ${id}`, tags: ["a"] }), { keepPrevious: true }), user => p(user.name, " ", user.tags)));
    await settle(10);
    equal(find("p").textContent, "User 1 a");
    id.set(2);
    flushUpdates();
    await settle(10);
    equal(find("p").textContent, "User 2 a");
});

test("whenLoaded: shows the error, and retry() tries again", async () => {
    const { load, requests } = manualRequests();
    mount(() => whenLoaded(resource(() => 1, load), data => p(data), states));
    requests[0].reject(new Error("Failed"));
    await settle();
    equal(sandbox.textContent, "Failed");
    find("button").click();
    flushUpdates();
    equal(sandbox.textContent, "Loading");
    requests[1].resolve("Done");
    await settle();
    equal([sandbox.textContent, loggedErrors.length], ["Done", 0]);
});

test("whenLoaded: if loading again fails, the error appears above the previous data", async () => {
    const { load, requests } = manualRequests();
    let list;
    mount(() => {
        list = resource(() => 1, load);
        return whenLoaded(list, data => p(data), states);
    });
    requests[0].resolve("Data");
    await settle();
    list.reload();
    flushUpdates();
    requests[1].reject(new Error("Failed"));
    await settle();
    equal(sandbox.textContent, "FailedData");
});

test("whenLoaded: shows an empty list only while it is empty", async () => {
    const list = signal([]);
    mount(() => whenLoaded(resource(list, items => items), data => ul(each(data, item => item, item => li(item))), states));
    await settle();
    equal(sandbox.textContent, "Empty");
    list.set(["a", "b"]);
    await settle();
    equal(sandbox.textContent, "ab");
});

test("whenLoaded: waits for several, and retry() repeats only what failed", async () => {
    const user = manualRequests();
    const notes = manualRequests();
    mount(() => whenLoaded([resource(() => 1, user.load), resource(() => 1, notes.load)],
        (name, list) => p(name, ": ", () => list().length), states));
    user.requests[0].resolve("Ana");
    await settle();
    equal(sandbox.textContent, "Loading");
    notes.requests[0].reject(new Error("No notes"));
    await settle();
    equal(sandbox.textContent, "No notes");
    find("button").click();
    flushUpdates();
    notes.requests[1].resolve([]);
    await settle();
    equal([sandbox.textContent, user.requests.length], ["Ana: 0", 1]);
});

test("whenLoaded: delay avoids showing loading for fast answers", async () => {
    const { load, requests } = manualRequests();
    mount(() => [resource(() => 1, load), resource(() => 2, load)].map(item => div(whenLoaded(item, data => p(data), { ...states, delay: 40 }))));
    requests[0].resolve("Fast");
    await settle();
    equal(sandbox.textContent, "Fast");
    await settle(80);
    equal(sandbox.textContent, "FastLoading");
});

test("whenLoaded: without states it shows only the data, and the error goes to the console", async () => {
    const { load, requests } = manualRequests();
    mount(() => [resource(() => 1, load), resource(() => 2, load)].map(item => div(whenLoaded(item, data => p(data)))));
    equal(sandbox.textContent, "");
    requests[0].resolve([]);
    requests[1].reject(new Error("Failed"));
    await settle();
    equal([sandbox.querySelectorAll("p").length, loggedErrors[0][0].message], [1, "Failed"]);
});

test("whenLoaded: tells that it is trying again", async () => {
    let attempts = 0;
    mount(() => whenLoaded(resource(() => 1, async () => {
        if (++attempts === 1) throw new Error("Failed");
        return "Done";
    }, { retries: 1 }), data => p(data), states));
    await settle();
    equal(sandbox.textContent, "LoadingRetrying");
    await settle(600);
    equal(sandbox.textContent, "Done");
});

test("whenLoaded: in a pagedResource(), retry() repeats only the page that failed", async () => {
    const cursors = [];
    let mustFail = false;
    let list;
    mount(() => {
        list = pagedResource(() => "all", (all, { cursor = 0 }) => {
            cursors.push(cursor);
            if (mustFail) throw new Error("Failed");
            return { items: [cursor], next: cursor + 1 };
        });
        return whenLoaded(list, data => p(() => data().join()), states);
    });
    await settle();
    mustFail = true;
    await list.loadMore();
    flushUpdates();
    equal(sandbox.textContent, "Failed0");
    mustFail = false;
    find("button").click();
    await settle();
    equal([sandbox.textContent, cursors], ["0,1", [0, 1, 1]]);
});

test("whenLoaded: explains the mistake of passing the data", () => {
    throws(() => whenLoaded(undefined, () => null), "needs a resource, not its data");
});

test("timeout: a resource without an answer fails, is cancelled, and tries again if it is allowed", async () => {
    const signals = [];
    let user;
    mount(() => {
        user = resource(() => 1, (id, { signal }) => { signals.push(signal); return new Promise(() => {}); }, { timeout: 30, retries: 1 });
        return p(() => user.error()?.name);
    });
    await settle(60);
    equal([sandbox.textContent, signals.length, signals[0].aborted, signals[0].reason.name], ["", 1, true, "TimeoutError"]);
    await settle(560);
    equal([sandbox.textContent, signals.length, user.isLoading()], ["TimeoutError", 2, false]);
});

test("timeout: it does not affect an answer in time, and leaving still cancels the request", async () => {
    const signals = [];
    const id = signal(1);
    let user;
    mount(() => {
        user = resource(id, async (value, { signal }) => { signals.push(signal); await settle(10); return value; }, { timeout: 60 });
        return p(user, () => user.error()?.message);
    });
    await settle(30);
    equal(sandbox.textContent, "1");
    await settle(60);
    equal([sandbox.textContent, signals[0].aborted], ["1", false]);
    id.set(2);
    flushUpdates();
    mount(() => null);
    equal([signals[1].aborted, loggedErrors.length], [true, 0]);
});

test("timeout: an action fails and never tries again", async () => {
    let runs = 0;
    const save = action((...values) => { runs++; equal(values, ["a"]); return new Promise(() => {}); }, { timeout: 20 });
    equal([await save.run("a"), save.error().name, save.isRunning(), runs], [false, "TimeoutError", false, 1]);
});

test("timeout: a form keeps what was written and can save again", async () => {
    let isSlow = true;
    const contact = createForm({ initial: { name: "" }, save: () => isSlow ? new Promise(() => {}) : "Saved", timeout: 20 });
    contact.set("name", "Ana");
    equal([await contact.submit(), contact.saveError().name, contact.isSaving(), contact.isDirty()], [false, "TimeoutError", false, true]);
    isSlow = false;
    equal([await contact.submit(), contact.saveError(), contact.result()], [true, null, "Saved"]);
});

test("cancel: stops an action without an error, and undoes its preview", async () => {
    let options;
    let user;
    mount(() => { user = resource(() => 1, () => "Ana"); return p(user); });
    await settle();
    const rename = action((name, { signal }) => { options = signal; return new Promise(() => {}); }, {
        cancelable: true,
        preview: name => user.preview(() => name)
    });
    const answer = rename.run("Bruno");
    flushUpdates();
    equal([sandbox.textContent, rename.isRunning()], ["Bruno", true]);
    rename.cancel();
    equal([await answer, options.aborted, rename.error(), rename.isRunning()], [false, true, null, false]);
    flushUpdates();
    equal([sandbox.textContent, loggedErrors.length], ["Ana", 0]);
});

test("cancel: it can run again, and cancelling what ended does nothing", async () => {
    const save = action(async (name, { signal }) => name, { cancelable: true });
    save.cancel();
    equal([await save.run("a"), save.result()], [true, "a"]);
    save.cancel();
    equal([await save.run("b"), save.result()], [true, "b"]);
});

test("cancel: needs its option, and without it the function receives only its values", async () => {
    let received;
    const save = action((...values) => { received = values; });
    await save.run(1, 2);
    equal(received, [1, 2]);
    throws(save.cancel, "cancelable: true");
});

test("onRequestError: receives the final failures of what loads and saves", async () => {
    const seen = [];
    const stop = onRequestError(error => seen.push(error.message));
    const fail = text => () => { throw new Error(text); };
    mount(() => {
        const list = pagedResource(() => 1, (id, { cursor }) => { if (cursor) fail("page")(); return { items: [], next: 1 }; });
        const item = resource(() => 1, fail("resource"));
        setTimeout(list.loadMore, 1);
        return p(() => item.error()?.message, () => list.error()?.message);
    });
    await settle(20);
    const save = action(fail("action"));
    await save.run();
    const contact = createForm({ initial: { name: "" }, save: fail("form") });
    await contact.submit();
    equal(seen, ["resource", "page", "action", "form"]);
    stop();
    await save.run();
    equal([seen.length, save.error().message, contact.saveError().message], [4, "action", "form"]);
});

test("onRequestError: does not run for retries, cancellations or rejected fields, and once if it is shared", async () => {
    const seen = [];
    const stop = onRequestError(error => seen.push(error.message));
    let attempts = 0;
    mount(() => {
        const flaky = resource(() => 1, () => { if (++attempts === 1) throw new Error("retry"); return "Done"; }, { retries: 1 });
        const shared = [1, 2].map(() => resource(() => 1, async () => { throw new Error("shared"); }, { cache: "request-error-test" }));
        return p(flaky, shared.map(item => () => item.error()?.message));
    });
    const save = action((options) => new Promise(() => {}), { cancelable: true });
    const answer = save.run();
    save.cancel();
    await answer;
    const contact = createForm({ initial: { name: "" }, save: () => { throw Object.assign(new Error("fields"), { fields: { name: "Used" } }); } });
    await contact.submit();
    await settle(560);
    stop();
    equal([seen, sandbox.textContent], [["shared"], "Donesharedshared"]);
});

// --- Classes and attributes as the first argument ---

test("attributes: a builder receives its classes and attributes before the children", () => {
    mount(() => div({ class: "card  big", id: "box", "aria-label": "Box", "data-n": 0, hidden: true, title: null, lang: undefined, inert: false },
        "a", [strong("b")], null, 1
    ));
    equal(sandbox.innerHTML, '<div class="card big" id="box" aria-label="Box" data-n="0" hidden="">a<strong>b</strong>1</div>');
});

test("attributes: they are optional, and an element without children accepts them too", () => {
    mount(() => [div({}, "a"), div({ class: null }), div(), div(null, "b"), p("c"),
        input({ type: "email", placeholder: "Email" }), textarea({ rows: 2 }), img({ src: "data:,", alt: "" }), input()]);
    equal(sandbox.innerHTML, "<div>a</div><div></div><div></div><div>b</div><p>c</p>"
        + '<input type="email" placeholder="Email"><textarea rows="2"></textarea><img src="data:," alt=""><input>');
});

test("attributes: signals and functions keep them up to date", () => {
    const isOpen = signal(false);
    const name = signal("a");
    mount(() => button({ class: () => isOpen() && "open wide", "aria-label": name, disabled: () => !isOpen() }, name));
    const element = find("button");
    equal([element.className, element.getAttribute("aria-label"), element.disabled], ["", "a", true]);
    isOpen.set(true);
    name.set("b");
    flushUpdates();
    equal([element.className, element.getAttribute("aria-label"), element.disabled, element.textContent], ["open wide", "b", false, "b"]);
    isOpen.set(false);
    flushUpdates();
    equal(element.className, "");
});

test("attributes: the methods still work, and $class() adds to the classes", () => {
    const color = signal("red");
    mount(() => p({ class: () => `text ${color()}`, title: "a" }, "x").$class("mt-4").$attr("title", "b"));
    color.set("blue");
    flushUpdates();
    equal([[...find("p").classList].sort(), find("p").title], [["blue", "mt-4", "text"], "b"]);
});

test("attributes: tag() receives them after the name", () => {
    mount(() => [
        tag("svg", { viewBox: "0 0 10 10", class: "icon" }, tag("circle", { r: 5 })),
        tag("fieldset", { disabled: true }, tag("legend", "Contact")),
        tag("my-element")
    ]);
    equal(sandbox.innerHTML, '<svg viewBox="0 0 10 10" class="icon"><circle r="5"></circle></svg>'
        + "<fieldset disabled=\"\"><legend>Contact</legend></fieldset><my-element></my-element>");
    equal(find("circle") instanceof SVGCircleElement, true);
});

test("attributes: they are set before the children and the value", () => {
    const report = createForm({ initial: { size: "b", tags: "x" }, save: () => {} });
    mount(() => form(
        input({ type: "radio", value: "a" }).$field(report, "size"),
        input({ type: "radio", value: "b" }).$field(report, "size"),
        select({ id: "tags" }, option({ value: "y" }, "Y"), option({ value: "x" }, "X")).$field(report, "tags")
    ));
    equal([[...sandbox.querySelectorAll("[type=radio]")].map(radio => radio.checked), find("#tags").value], [[false, true], "x"]);
});

test("attributes: what is not a class or an attribute is explained, and a handler does not run", () => {
    let runs = 0;
    const handler = () => { runs++; };
    throws(() => button({ onclick: handler }, "x"), '"onclick" cannot go in the attributes of <button>. Use .$onClick(handler) instead');
    throws(() => form({ onSubmit: handler }), "Use .$onSubmit(handler) instead");
    throws(() => input({ onkeydown: handler }), "Use .$onKeyDown(handler) instead");
    throws(() => div({ onclick: handler }), 'Use .$onClick(handler) instead');
    throws(() => tag("svg", { onscroll: handler }), 'Use .$on("scroll", handler) instead');
    throws(() => input({ value: "a" }), "Use input().$value(value) instead");
    throws(() => select({ value: "a" }), "Use select().$value(value) instead");
    throws(() => input({ checked: true }), "Use input().$checked(value) instead");
    throws(() => div({ className: "a" }), 'Use "class" instead');
    throws(() => label({ htmlFor: "a" }), 'Use "for" instead');
    throws(() => div({ style: "color: red" }), "Use .$style(property, value) instead");
    throws(() => div({ $id: "a" }), 'Use "id", or .$id() after the element, instead');
    equal([runs, button({ value: "a" }).value, option({ value: "a" }).value], [0, "a", "a"]);
});

test("attributes: after the content, they are not attributes, and hui warns", () => {
    mount(() => [div("a", { id: "x" }), div([{ id: "x" }]), div(new Date(0)).$class("date")]);
    equal([find("#x"), sandbox.children[0].textContent, sandbox.children[1].textContent], [null, "a[object Object]", "[object Object]"]);
    equal([loggedWarnings.length, loggedWarnings[0][0].includes("Classes and attributes go first")], [2, true]);
    equal(find(".date").textContent, String(new Date(0)));
});

test("attributes: several objects are combined, so that components can wrap a builder", () => {
    const isWide = signal(true);
    const isSaving = signal(false);
    const base = (...content) => button({ class: "base", type: "button", title: "Base", name: "b" }, ...content);
    const danger = (...content) => base({ class: ["danger", null], title: "Danger" }, ...content);
    mount(() => div(
        danger({ id: "all", class: () => isWide() && "wide", disabled: isSaving, name: null }, "Save ", strong("now")),
        danger("Only content").$attr("id", "content"),
        base().$attr("id", "empty"),
        input({ class: "a" }, { class: "b", id: "field", placeholder: "x" }),
        tag("section", { class: "a" }, { id: "tagged" }, "x")
    ));
    const all = find("#all");
    equal([all.className, all.title, all.type, all.name, all.disabled, all.textContent], ["base danger wide", "Danger", "button", "", false, "Save now"]);
    equal([find("#content").className, find("#content").textContent, find("#empty").className], ["base danger", "Only content", "base"]);
    equal([find("#field").className, find("#field").placeholder, find("#tagged").className, find("#tagged").textContent], ["a b", "x", "a", "x"]);
    isWide.set(false);
    isSaving.set(true);
    flushUpdates();
    equal([all.className, all.disabled], ["base danger", true]);
    throws(() => base({ onclick: () => {} }, "x"), "Use .$onClick(handler) instead");
});

test("attributes: the value that the user does not write goes in the object", () => {
    const code = signal("a");
    mount(() => div(
        input({ type: "hidden", value: code, id: "hidden" }),
        input({ value: "yes", type: "checkbox", id: "checkbox" }),
        input({ type: "submit", value: "Send", id: "submit" }),
        select({ id: "select" }, option({ value: code }, "First"), option("Second")),
        input({ type: "hidden", id: "bound" }).$bind(code)
    ));
    equal(["#hidden", "#checkbox", "#submit", "#select", "#bound"].map(id => find(id).value), ["a", "yes", "Send", "a", "a"]);
    code.set("b");
    flushUpdates();
    equal([find("#hidden").value, find("#select").value, find("#bound").value], ["b", "b", "b"]);
    throws(() => input({ type: "radio" }).$value("a"), 'input({ type: "radio", value: "a" })');
    throws(() => option("A").$value("a"), 'option({ value: "a" }, "Text")');
    throws(() => input({ type: "text", value: "a" }), "Use input().$value(value) instead");
});

test("builders: groups of fields, parts that open, figures and the rest of a table", () => {
    const isLocked = signal(true);
    mount(() => article(
        fieldset({ disabled: isLocked }, legend("Size"), input()),
        details({ open: true }, summary("More"), small("a", br(), em("b"))),
        hr({ class: "line" }),
        figure(img(), figcaption("Text")),
        table(caption("Team"), tbody(tr(td("1"))), tfoot(tr(td("Total"))))
    ));
    const names = [...sandbox.querySelectorAll("*")].map(element => element.localName);
    equal(names, ["article", "fieldset", "legend", "input", "details", "summary", "small", "br", "em", "hr", "figure", "img", "figcaption", "table", "caption", "tbody", "tr", "td", "tfoot", "tr", "td"]);
    equal([find("fieldset").disabled, find("details").open, find("hr").className], [true, true, "line"]);
});

// --- Runner ---

async function runTests() {
    const results = [];
    const { error, warn } = console;

    for (const { name, run } of tests) {
        loggedErrors = [];
        loggedWarnings = [];
        console.warn = (...values) => loggedWarnings.push(values);
        console.error = (...values) => loggedErrors.push(values);
        try {
            results.push({ name, detail: await run() });
        } catch (reason) {
            results.push({ name, failure: reason.message });
        }
        mount(() => null);
    }

    console.error = error;
    console.warn = warn;
    return results;
}

runTests().then(results => {
    const failures = results.filter(result => result.failure);
    window.testResults = results; // For tests/browser.test.js
    document.title = failures.length === 0 ? "✓ hui tests" : `✗ ${failures.length} hui tests`;

    newApp(() => div(
        h1("hui tests"),
        p(`${results.length - failures.length} of ${results.length} passed`).$class(failures.length === 0 ? "passed" : "failed"),
        ul(results.map(({ name, failure, detail }) =>
            li(name, failure && `: ${failure}`, detail && ` (${detail})`).$class(failure ? "failed" : "passed")
        ))
    ), "#report");
});
