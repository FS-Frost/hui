// A small app for the tests of hui-dev, and to try the panel by hand
const count = signal(0);
const account = signal({ name: "Ana" });

function profile() {
    return p(() => account().name);
}

const tasks = signal([{ id: 1, text: "Paint", isDone: false }, { id: 2, text: "Cook", isDone: false }]);
const pendingTasks = computed(() => tasks().filter(task => !task.isDone));

function taskRow(task) {
    return li({ id: `task-${task().id}` }, () => task().text);
}

function taskList() {
    return ul(each(pendingTasks, task => task.id, taskRow));
}

// What the tests use through the window of the page
const requests = [];
function requestPanel() {
    const contact = createForm({ initial: { mail: "" }, save: () => { throw new Error("Rejected"); } });
    const search = signal("a");
    const found = resource(search, text => new Promise((resolve, reject) => { requests.push({ text, resolve, reject }); }), { retries: 1, cache: "found" });
    const removal = action(() => new Promise(() => {}), { cancelable: true });
    Object.assign(window, { contact, search, removal, tasks });
    return p({ id: "found" }, () => found.error() ? "Failed" : found());
}

function devPage() {
    const user = resource(() => 1, async () => ({ name: "Ana" }));

    return div(
        button("Add").$onClick(() => count.update(n => n + 1)),
        button("Break").$onClick(() => account.set(null)),
        p("Count: ", count).$class(() => count() > 5 ? "many" : "few"),
        p(() => user()?.name),
        guard(profile, () => p("The profile failed")),
        taskList(),
        requestPanel(),
        p({ id: "fixed" }, "Fixed")
    );
}

newApp(devPage);
