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

// --- Forms ---

const member = createForm({
    initial: { name: "" },
    save: async values => ({ id: 1, name: values.name }),
    refresh: ["users"],
    onSaved: saved => saved.id.toFixed()
});
form(input().$field(member, "name")).$form(member);
setRequestDefaults({ retries: 2, shouldRetry: error => error.name === "TimeoutError" });

// @ts-expect-error -- only what concerns requests
setRequestDefaults({ keepFresh: true });
