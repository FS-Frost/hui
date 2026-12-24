// A small app for the tests of hui-dev, and to try the panel by hand
const count = signal(0);
const account = signal({ name: "Ana" });

function profile() {
    return p(() => account().name);
}

function devPage() {
    const user = resource(() => 1, async () => ({ name: "Ana" }));

    return div(
        button("Add").$onClick(() => count.update(n => n + 1)),
        button("Break").$onClick(() => account.set(null)),
        p("Count: ", count).$class(() => count() > 5 ? "many" : "few"),
        p(() => user()?.name),
        guard(profile, () => p("The profile failed"))
    );
}

newApp(devPage);
