// Checks the types with "bun check": each mistake marked with @ts-expect-error must be one, and the rest must be right.
// Nobody runs this file, and tsconfig.json also reads src/, where the types come from. The mistakes that the types cannot see, such as !user.active, are in the documentation.

type User = { id: number; name: string; length: number; active: boolean; nick?: string; boss: { mail: string } | null };
declare const users: Signal<User[]>;
declare const user: Signal<User | null>;
declare const words: Signal<string[]>;

// --- Items ---

each(users, "id", item => li({ title: item.name, hidden: item.active }, item.name, item.nick, () => item().boss?.mail));
each(users, ({ id }) => id, (item) => {
    const name: string = item.name();
    const length: number = item.length();
    const nick: string | undefined = item.nick();
    return li(name, length, nick, when(item.boss, boss => p(boss.mail)));
});
each(words, word => word, word => li(word));
virtualList(users, "id", item => li(item.name), { rowHeight: 20, height: "100px" });
when(user, current => p(current.name));
when(() => users().length > 0, () => p("Some"));

const loaded = resource(() => 1, async (id): Promise<User> => ({ id, name: "Ana", length: 1, active: true, boss: null }));
whenLoaded(loaded, data => p(data.name));
whenLoaded([loaded, resource(() => 1, () => [1])], (data, numbers) => p(data.name, numbers.length));

// @ts-expect-error -- without parentheses, it is a function: always true
each(users, "id", item => li(item.active ? "yes" : "no"));
// @ts-expect-error -- it is always true
each(users, "id", item => li(item.active && "yes"));
// @ts-expect-error -- it is always true
each(users, "id", (item) => { if (item.active) return li("yes"); return li(); });
// @ts-expect-error -- a function is not a number
each(users, "id", item => li(item.id === 5));
// @ts-expect-error -- a function is not a number
each(users, "id", item => li(item.id + 1));
// @ts-expect-error -- a wrong name
each(users, "id", item => li(item.nmae));
// @ts-expect-error -- a wrong name
each(users, "idd", item => li(item.name));
// @ts-expect-error -- a wrong name
whenLoaded(loaded, data => p(data.nmae));

// --- Elements ---

button({ class: ["px-3", () => users().length > 0 && "font-bold", [null, "rounded"]] }, "Save").$onClick(event => event.clientX);
div().$on("wheel", event => event.deltaY).$on("my-event", event => event.detail).$onKeyDown(event => event.key);
input({ type: "checkbox" }).$bind(signal(true)).$onChange(event => event.target.checked);

// @ts-expect-error -- it cannot be changed
input().$bind(computed(() => 1));
// @ts-expect-error -- it is an attribute: a({ href: "/" })
a("Home").$href("/");

const primary = (...content: Parameters<typeof button>) => button({ class: "px-3" }, ...content);
const danger = (...content: Parameters<typeof button>) => primary({ class: "bg-red-600" }, ...content);
danger({ disabled: () => users().length > 0 }, "Delete ", strong("now")).$onClick(event => event.clientX);
danger("Delete");
div({ class: "a" }, { id: "b" }, "x", ...["y"].map(text => p(text)));
input({ class: "a" }, { type: "radio", value: "a" }).$bind(signal("a"));
input({ type: "hidden", value: () => users().length });
select(option({ value: 1 }, "One"), option("Two"));
fieldset({ disabled: true }, legend("Size")).disabled.valueOf();
details({ open: true, name: "faq" }, summary("More")).$on("toggle", () => {}).open.valueOf();
figure(img({ class: "a" }, { alt: "" }), figcaption("x", br({ class: "b" })), hr());

// @ts-expect-error -- it is a method: $onClick()
danger({ onclick: () => {} }, "Delete");
// @ts-expect-error -- it is a method: $style()
div({ class: "a" }, { style: "color: red" }, "x");
// @ts-expect-error -- attributes go before the content
div("x", { id: "a" });
// @ts-expect-error -- the user writes it: $value()
input({ type: "text", value: "a" });
// @ts-expect-error -- the user writes it: $value()
input({ value: "a" });
// @ts-expect-error -- it is an attribute: option({ value: "a" }, "A")
option("A").$value("a");
// @ts-expect-error -- it has no content
br("x");

// --- Changing a signal ---

users.change((list) => { list[0].name = "Eva"; list.push({ id: 2, name: "Ana", length: 1, active: true, boss: null }); });
users.change(list => list.reverse());
user.change((current) => { current.nick = "Eva"; });

// @ts-expect-error -- a wrong name
user.change((current) => { current.nmae = "Eva"; });
// @ts-expect-error -- a number is replaced: count.update(n => n + 1)
signal(0).change(n => n.toFixed());

// --- Web components ---

// eslint-disable-next-line no-unused-vars, @typescript-eslint/no-unused-vars -- it adds a name to the one of the browser
interface HTMLElementTagNameMap { "typed-chart": HTMLElement & { points: number[] } }
tag("typed-chart", { class: "p-4" }).$prop("points", [1, 2]).$prop("points", () => [users().length]).$on("point-click", event => event.detail);
tag("typed-switch").$bind(signal(true), { property: "isOn", event: "my-change" }).$prop("anything", { a: 1 }).$append("x").$bind(signal(""));
tag("video").$prop("srcObject", null).$append("x").$prop("volume", 1);
tag("svg:a", { href: "/" }, tag("svg:title", "Home")).$class("p-4");

// @ts-expect-error -- a list of numbers
tag("typed-chart").$prop("points", "1, 2");
// @ts-expect-error -- a wrong name
tag("typed-chart").$prop("point", [1]);
// @ts-expect-error -- only web components and fields can be connected
tag("fieldset").$bind(signal(""));

const Card = defineElement("user-card", { name: "", age: 0, user: null }, ({ name, age, user }, host) => {
    age.update(n => n + 1);
    name.set(host.localName);
    return div(name, () => user()?.anything);
});
new Card().age.toFixed();

// @ts-expect-error -- a tag needs a hyphen
defineElement("card", {}, () => null);
// @ts-expect-error -- a wrong name
defineElement("user-row", { name: "" }, ({ nmae }) => p(nmae));
// @ts-expect-error -- a number
defineElement("user-row", { age: 0 }, ({ age }) => p(age.set("1")));

// --- Routes ---

const noteScreen = ({ note }: { note: string }) => p(note);
createRouter({
    routes: {
        "/": () => p("Home"),
        "/users/:id": ({ id }) => p(id),
        "/notes/:note": noteScreen,
        "/teams/:team": {
            layout: ({ team }, view) => div(team, view),
            routes: { "/": ({ team }) => p(team), "/notes/:note": ({ team, note }) => p(team, note), "/last/:note": lazy(async () => ({ noteScreen }), "noteScreen") }
        }
    },
    preload: true
}).href("/users/5");

// @ts-expect-error -- a wrong name
createRouter({ routes: { "/users/:id": ({ idd }) => p(idd) } });
// @ts-expect-error -- it needs another param
createRouter({ routes: { "/users/:id": noteScreen } });
// @ts-expect-error -- also with lazy()
createRouter({ routes: { "/users/:id": lazy(async () => ({ noteScreen }), "noteScreen") } });
// @ts-expect-error -- also in a group
createRouter({ routes: { "/users/:id": { routes: { "/files/:file": ({ id, fil }) => p(id, fil) } } } });
// @ts-expect-error -- the file does not export it
lazy(async () => ({ noteScreen }), "notesScreen");

// --- Forms ---

const member = createForm({
    initial: { name: "" },
    save: async values => ({ id: 1, name: values.name }),
    refresh: ["users"],
    onSaved: saved => saved.id.toFixed()
});
form(input().$field(member, "name"), tag("name-picker").$field(member, "name", { event: "pick" })).$form(member);
setRequestDefaults({ retries: 2, shouldRetry: error => error.name === "TimeoutError" });

p({ class: "red" }).$error(member, "name").$class("bold");
// @ts-expect-error -- it needs the form, not its error
p().$error(member.error("name"));

// @ts-expect-error -- only what concerns requests
setRequestDefaults({ keepFresh: true });
