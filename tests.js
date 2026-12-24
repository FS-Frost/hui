// Tests of hui.js. Open tests.html in a browser: there is nothing to install.

const tests = [];
const test = (name, run) => tests.push({ name, run });

const sandbox = document.getElementById("sandbox");
let loggedErrors = [];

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
        if (!error.message.includes(text)) throw new Error(`unexpected error: ${error.message}`);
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

test("$attr, $style and $id: fixed and reactive", () => {
    const isBusy = signal(true);
    mount(() => button("x").$id("save").$attr("disabled", isBusy).$attr("aria-label", "Save")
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
    mount(() => select(each(roles, x => x, x => option(x).$value(x))).$value(role).$onChange(e => role.set(e.target.value)));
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
    mount(() => div(textarea().$value(notes), input().$type("checkbox").$checked(isOn)));
    notes.set("y");
    isOn.set(true);
    flushUpdates();
    equal([find("textarea").value, find("input").checked], ["y", true]);
});

// --- each and when ---

const rowTexts = () => [...sandbox.querySelectorAll("li")].map(row => row.textContent).join("");
const toItems = text => [...text].map(id => ({ id }));

test("each: adds, removes and sorts keeping the elements", () => {
    let items = Object.fromEntries(toItems("abcdef").map(item => [item.id, item]));
    const pick = text => [...text].map(id => items[id]);
    const list = signal(pick("abc"));
    mount(() => ul(li("<"), each(list, item => item.id, item => li(item.id)), li(">")));
    const original = Object.fromEntries([...sandbox.querySelectorAll("li")].map(row => [row.textContent, row]));

    for (const next of ["cab", "bdac", "", "fedcba", "acf", "abcdef"]) {
        list.set(pick(next));
        flushUpdates();
        equal(rowTexts(), `<${next}>`);
        if (next === "cab") equal([...sandbox.querySelectorAll("li")].every(row => original[row.textContent] === row), true);
    }
});

test("each: replacing an item only recreates its element", () => {
    const list = signal([{ id: 1, name: "a" }, { id: 2, name: "b" }]);
    mount(() => ul(each(list, item => item.id, item => li(item.name))));
    const [first, second] = sandbox.querySelectorAll("li");
    list.update(items => items.map(item => item.id === 2 ? { ...item, name: "c" } : item));
    flushUpdates();
    const rows = sandbox.querySelectorAll("li");
    equal([rows[0] === first, rows[1] === second, rowTexts()], [true, false, "ac"]);
});

test("each: cleans up the elements it removes", () => {
    const list = signal(toItems("ab"));
    const removed = [];
    const unmount = mount(() => ul(each(list, item => item.id, item => {
        onCleanup(() => removed.push(item.id));
        return li(item.id);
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
    mount(() => ul(each(list, item => item.id, item => { views++; mark(); return li(item.id, mark); })));
    mark.set("?");
    flushUpdates();
    equal([views, rowTexts()], [2, "a?b?"]);
});

test("each: a wrong element or repeated key is reported and the rest is shown", () => {
    const list = signal([{ id: 1 }, { id: 1 }, { id: 2 }, { id: 3 }]);
    mount(() => ul(each(list, item => item.id, item => {
        if (item.id === 2) throw new Error("boom");
        return li(String(item.id));
    })));
    equal([rowTexts(), loggedErrors.length], ["13", 2]);
});

test("each: nested lists", () => {
    const groups = signal([{ id: 1, items: ["a", "b"] }, { id: 2, items: ["c"] }]);
    mount(() => div(each(groups, group => group.id, group => ul(each(group.items, x => x, x => li(x))))));
    equal(rowTexts(), "abc");
    groups.update(list => [...list].reverse());
    flushUpdates();
    equal(rowTexts(), "cab");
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
        div(div().$style("height", "900px")).$id("scroller").$style("height", "50px").$style("overflow", "auto"),
        textarea(),
        dialog(button("ok"), p(count)).$id("modal")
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

test("focus: kept when its row is recreated or moved", () => {
    const list = signal([{ id: 1, isOn: false }, { id: 2, isOn: false }]);
    mount(() => ul(each(list, item => item.id, item => li(input().$type("checkbox").$checked(item.isOn), button("Delete")))));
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

test("render: explains how to migrate", () => {
    throws(render, "removed in v2");
});

test("module: shares its signals with the script", async () => {
    const module = await import("./hui.module.js");
    equal([module.signal === signal, Object.values(module).every(Boolean), Object.keys(module).length], [true, true, Object.keys(hui).length - 1]);
});

// --- Performance ---

test("performance: changing 1 of 1,000 rows takes less than 16 ms", () => {
    const list = signal(Array.from({ length: 1000 }, (_, id) => ({ id, name: `Name ${id}` })));
    mount(() => table(tbody(each(list, item => item.id, item => tr(td(item.id), td(item.name), td("role"), td(button("x")))))));
    const before = [...sandbox.querySelectorAll("tr")];

    const times = Array.from({ length: 15 }, (_, round) => {
        const start = performance.now();
        list.update(items => items.map(item => item.id === 500 ? { ...item, name: `Round ${round}` } : item));
        flushUpdates();
        sandbox.offsetHeight; // Includes the layout
        return performance.now() - start;
    }).sort((a, b) => a - b);

    const kept = [...sandbox.querySelectorAll("tr")].filter((row, index) => row === before[index]).length;
    equal(kept, 999);
    if (times[7] >= 16) throw new Error(`median of ${times[7].toFixed(1)} ms`);
    return `median of ${times[7].toFixed(1)} ms`;
});

// --- Runner ---

async function runTests() {
    const results = [];
    const { error } = console;

    for (const { name, run } of tests) {
        loggedErrors = [];
        console.error = (...values) => loggedErrors.push(values);
        try {
            results.push({ name, detail: await run() });
        } catch (reason) {
            results.push({ name, failure: reason.message });
        }
        mount(() => null);
    }

    console.error = error;
    return results;
}

runTests().then(results => {
    const failures = results.filter(result => result.failure);
    window.testResults = { total: results.length, failures };
    document.title = failures.length === 0 ? "✓ hui tests" : `✗ ${failures.length} hui tests`;

    newApp(() => div(
        h1("hui tests"),
        p(`${results.length - failures.length} of ${results.length} passed`).$class(failures.length === 0 ? "passed" : "failed"),
        ul(results.map(({ name, failure, detail }) =>
            li(name, failure && `: ${failure}`, detail && ` (${detail})`).$class(failure ? "failed" : "passed")
        ))
    ), "#report");
});
