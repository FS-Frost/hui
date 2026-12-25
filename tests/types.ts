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

const order = createForm({
    initial: { client: "", amount: 1, tags: ["a"], photo: null as File | null, address: { city: "", geo: { lat: 0 } }, lines: [{ product: "", size: { width: 1 } }] },
    validate: ({ address, lines }) => ({
        address: { city: !address.city && "Write a city", geo: { lat: address.geo.lat > 90 && "Too far" } },
        lines: lines.map(({ size }) => ({ size: { width: size.width > 9 && "Too wide" } }))
    }),
    check: { client: async client => client.trim() && null, "address.city": async city => city.trim() && null },
    save: async () => {}
});
input().$field(order, "address.geo.lat");
input({ type: "file" }).$field(order, "photo");
order.set("address.geo.lat", 5);
order.value("address.city")().trim();
const orderRows = order.list("lines");
orderRows.add({ product: "", size: { width: 1 } }, 0);
orderRows.each((line) => { line.moveTo(line.index() - 1); return div(input().$field(line, "size.width"), p().$error(line, "product")); });
const formField = <F extends FormConnection>(data: F, name: FieldNameOf<F>) => div(input().$field(data, name), p().$error(data, name));
formField(order, "address.city");

// @ts-expect-error -- a wrong name
input().$field(order, "clent");
// @ts-expect-error -- a wrong name
p().$error(order, "address.cty");
// @ts-expect-error -- a wrong name
tag("name-picker").$field(order, "clent");
// @ts-expect-error -- a wrong name
orderRows.each(line => div(input().$field(line, "prodct")));
// @ts-expect-error -- a wrong name, also in a component
formField(order, "clent");
// @ts-expect-error -- a number
order.set("address.geo.lat", "5");
// @ts-expect-error -- it is not a list of rows
order.list("client");
// @ts-expect-error -- its items are not rows
order.list("tags");

// --- What the user writes and answers ---

input().$onInput(event => event.target.value.trim());
select().$onChange(event => event.currentTarget.value.trim());
form().$onInput(event => event.target.name);
// @ts-expect-error -- a wrong name
input().$onInput(event => event.target.valeu);

openDialog(close => button("Yes").$onClick(() => close(true))).then((answer) => { if (answer) users.set([]); });
openDialog<User>(close => button("Ana").$onClick(() => close(users()[0]))).then(chosen => chosen?.name.trim());
// @ts-expect-error -- the type of the answer is needed: openDialog<User>()
openDialog(close => button("Ana").$onClick(() => close(users()[0]))).then(chosen => chosen.name.trim());
// @ts-expect-error -- it is not a User
openDialog<User>(close => button("Ana").$onClick(() => close("Ana")));

// --- Menus, panels, and events of the page ---

menu(button("Actions"), () => [button("Edit"), a({ href: "/new" }, "New")], { align: "end" }).$class("p-2").disabled = true;
popover(button("Filters"), close => button("Done").$onClick(close));
// @ts-expect-error -- it is "start" or "end"
menu(button("Actions"), () => button("Edit"), { align: "right" });
listen(window, "keydown", event => event.key.trim());
listen(document, "visibilitychange", () => {})();
listen(document, "my-event", event => event.detail);
// @ts-expect-error -- a wrong name
listen(document, "keydown", event => event.kye);
when(mediaSignal("(max-width: 600px)"), () => p("Narrow"));
// @ts-expect-error -- the browser decides it
mediaSignal("(max-width: 600px)").set(true);

const queryRouter = createRouter({ routes: {} });
input().$bind(queryRouter.querySignal("q", ""));
queryRouter.querySignal("page", 1).update(page => page + 1);
queryRouter.querySignal("role", []).change(roles => roles.push("admin"));
// @ts-expect-error -- a number
queryRouter.querySignal("page", 1).set("2");
// @ts-expect-error -- it does not fit in the address
queryRouter.querySignal("user", { id: 1 });

// @ts-expect-error -- only what concerns requests
setRequestDefaults({ keepFresh: true });
