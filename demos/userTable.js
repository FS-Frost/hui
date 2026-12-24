const users = signal([
    { id: 1, name: "Alice Freeman", role: "Engineering", age: 28, mail: "alice@example.com", status: "Active" },
    { id: 2, name: "Bob Smith", role: "Product Design", age: 34, mail: "bob@example.com", status: "Active" },
    { id: 3, name: "Charlie Davis", role: "Marketing", age: 26, mail: "charlie@example.com", status: "Pending" },
    { id: 4, name: "Diana Prince", role: "Operations", age: 31, mail: "diana@example.com", status: "Active" }
]);

const searchQuery = signal("");
let nextId = 5;

// Its text fields are strings, also the age, until they are saved
const EMPTY_MEMBER = { id: null, name: "", role: "", age: "", mail: "", status: "Active" };

// Adds a member, or changes the one with that ID
function createMemberForm(initial, onSaved) {
    return createForm({
        initial,
        validate: validateMember,
        save(values) {
            const member = toMember(values);
            if (member.id === null) users.update(list => [...list, { ...member, id: nextId++ }]);
            else users.update(list => list.map(user => user.id === member.id ? member : user));
        },
        onSaved
    });
}

function validateMember({ name, age, mail }) {
    const years = Number(age);
    return {
        name: !name.trim() && "Write the full name",
        age: !(Number.isInteger(years) && years >= 1 && years <= 120) && "Write an age from 1 to 120",
        mail: !/^\S+@\S+\.\S+$/.test(mail) && "Write a valid email"
    };
}

function toMember(values) {
    return { ...values, name: values.name.trim(), role: values.role.trim() || "General", age: Number(values.age) };
}

const fieldClass = "px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border rounded-lg text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white dark:focus:bg-slate-800 transition";

// Reusable components: plain functions that receive data and callbacks

function formField({ formData, name, text, type = "text", placeholder = "" }) {
    const id = `member-${name}`;
    const error = formData.error(name);

    return div({ class: "space-y-1.5" },
        label({
            for: id,
            class: "block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wide"
        }, text),
        input({
            id,
            type,
            placeholder,
            "aria-describedby": () => error() ? `${id}-error` : null,
            class: ["w-full", fieldClass, () => error() ? "border-rose-500" : "border-slate-300 dark:border-slate-700"]
        }).$field(formData, name), // Its value, and when to show its error
        when(error, () => p({ id: `${id}-error`, class: "text-xs text-rose-600 dark:text-rose-400" }, error))
    );
}

// Name, role, age and email fields, shared by the dialogs to add and edit
function memberFields(formData) {
    return [
        formField({ formData, name: "name", text: "Full Name", placeholder: "e.g. Elena Rostova" }),
        formField({ formData, name: "role", text: "Role / Team", placeholder: "e.g. Engineering" }),
        div({ class: "grid grid-cols-1 sm:grid-cols-2 gap-4" },
            formField({ formData, name: "age", text: "Age", type: "number", placeholder: "28" }),
            formField({ formData, name: "mail", text: "Email Address", type: "email", placeholder: "elena@example.com" })
        )
    ];
}

// What the dialogs share. The confirm button, or Enter in a field, runs formData.submit()
function modal({ title, description, content, confirmButton, formData, close, width = "max-w-lg" }) {
    const contents = form({ class: "p-6" },
        div({ class: "flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800 mb-5" },
            div(
                h1({ id: "modal-title", class: "text-lg font-bold text-slate-900 dark:text-white" }, title),
                p({ class: "text-xs text-slate-500 dark:text-slate-400" }, description)
            ),
            button({
                type: "button",
                "aria-label": "Close",
                class: "text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 text-base font-bold p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            }, "✕")
                .$onClick(() => close())
        ),

        div({ class: "space-y-4 mb-6" }, content),

        div({ class: "flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800" },
            button({
                type: "button",
                class: "px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition cursor-pointer"
            }, "Cancel")
                .$onClick(() => close()),
            confirmButton
        )
    ).$form(formData);

    return dialog({
        "aria-labelledby": "modal-title",
        class: ["rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 backdrop:bg-slate-900/50 backdrop:backdrop-blur-sm w-full bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 p-0", width]
    }, contents);
}

function primaryButton(text) {
    return button({ class: "px-5 py-2 bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white font-medium text-sm rounded-lg shadow-sm transition cursor-pointer" }, text);
}

function statusOption(formData, status, selectedClasses) {
    const currentStatus = formData.value("status");

    return button({
        type: "button",
        class: ["flex-1 py-1.5 text-xs font-semibold rounded-lg transition cursor-pointer border", () => currentStatus() === status
            ? selectedClasses
            : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700"]
    }, status)
        .$onClick(() => formData.set("status", status));
}

// Each dialog is created when it opens, so its form always starts with the current data

function openAddDialog() {
    return openDialog((close) => {
        const member = createMemberForm(EMPTY_MEMBER, () => close());
        return modal({
            title: "New Team Member",
            description: "Fill in the member's profile to add them to the team directory.",
            content: memberFields(member),
            confirmButton: primaryButton("Save Member"),
            formData: member,
            close
        });
    });
}

function openEditDialog(user) {
    return openDialog((close) => {
        const member = createMemberForm(user, () => close());
        return modal({
            title: "Edit Team Member",
            description: "Update the member's profile details and directory status.",
            content: [
                memberFields(member),
                div({ class: "space-y-1.5" },
                    p({ class: "block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wide" }, "Member Status"),
                    div({ class: "flex gap-2" },
                        statusOption(member, "Active", "bg-emerald-600 text-white border-emerald-600 shadow-sm"),
                        statusOption(member, "Pending", "bg-amber-600 text-white border-amber-600 shadow-sm")
                    )
                )
            ],
            confirmButton: primaryButton("Save Changes"),
            formData: member,
            close
        });
    });
}

// Returns true if the user accepts
function confirmDelete({ name }) {
    return openDialog(close => modal({
        width: "max-w-md",
        title: "⚠️ Delete Member",
        description: `Are you sure you want to remove ${name} from the directory?`,
        content: p({ class: "text-xs text-rose-600 dark:text-rose-400 font-medium bg-rose-50 dark:bg-rose-950/40 p-2.5 rounded-lg border border-rose-100 dark:border-rose-900/60" }, "This action is permanent and cannot be undone."),
        confirmButton: button({ class: "px-4 py-2 bg-rose-600 hover:bg-rose-700 active:scale-95 text-white font-medium text-sm rounded-lg shadow-sm transition cursor-pointer" }, "Yes, Delete Member"),
        formData: { submit: () => close(true) },
        close
    }));
}

async function deleteMember(user) {
    if (await confirmDelete(user)) users.update(list => list.filter(({ id }) => id !== user.id));
}

function statusBadge(status) {
    return span({ class: `px-2.5 py-0.5 text-xs font-semibold rounded-full ${
        status === "Active"
            ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/80"
            : "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800/80"
    }` }, status);
}

function headerCell(text, classes = "") {
    return th({ class: `px-4 py-3 bg-slate-50 dark:bg-slate-800 font-semibold text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800 ${classes}` }, text);
}

function bodyCell(content, classes = "") {
    return td({ class: `px-4 py-3 border-b border-slate-100 dark:border-slate-800/80 ${classes}` }, content);
}

function memberRow(user, onEdit, onDelete) {
    return tr({ class: "hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition" },
        bodyCell(user.id, "text-center font-mono text-xs text-slate-400 dark:text-slate-500"),
        bodyCell(user.name, "font-semibold text-slate-900 dark:text-slate-100"),
        bodyCell(user.role, "text-slate-600 dark:text-slate-300"),
        bodyCell(() => statusBadge(user.status()), "text-center"),
        bodyCell(user.age, "text-slate-600 dark:text-slate-300"),
        bodyCell(user.mail, "text-slate-500 dark:text-slate-400 font-mono text-xs"),
        bodyCell([
            button({ class: "px-2.5 py-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 rounded-md transition cursor-pointer mr-1.5" }, "Edit")
                .$onClick(onEdit),
            button({ class: "px-2.5 py-1 text-xs font-medium text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/60 rounded-md transition cursor-pointer" }, "Delete")
                .$onClick(onDelete)
        ], "text-center whitespace-nowrap")
    );
}

function userTableApp() {
    const filteredUsers = computed(() => {
        const query = searchQuery().toLowerCase().trim();
        return users().filter(user => [user.name, user.mail, user.role].some(text => text.toLowerCase().includes(query)));
    });

    return div({ class: "p-6 bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 transition-colors duration-200" },
        // Top Bar
        div({ class: "flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6" },
            div(
                h1({ class: "text-2xl font-bold text-slate-800 dark:text-slate-100 mb-1" }, "User Directory"),
                p({ class: "text-slate-500 dark:text-slate-400 text-sm" }, "Interactive management table with search, role badges, edit modals, and delete confirmations.")
            ),
            div(
                button({ class: "px-4 py-2 font-medium text-sm rounded-lg transition shadow-sm cursor-pointer bg-indigo-600 text-white hover:bg-indigo-700 active:scale-95" }, "+ Add Member")
                    .$onClick(openAddDialog)
            )
        ),

        // Search Filter Bar
        div({ class: "flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5" },
            div(
                input({
                    id: "member-search",
                    class: [fieldClass, "w-full sm:w-80 border-slate-300 dark:border-slate-700"],
                    placeholder: "Search by name, role or email..."
                })
                    .$bind(searchQuery)
            ),
            div(
                span({ class: "text-xs font-medium text-slate-500 dark:text-slate-400" }, () => `Showing ${filteredUsers().length} of ${users().length} members`)
            )
        ),

        // Data Table
        div({ class: "overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800" },
            table({ class: "w-full text-left border-collapse text-sm text-slate-600 dark:text-slate-300" },
                thead(
                    tr(
                        headerCell("ID", "text-center w-16"),
                        headerCell("Member"),
                        headerCell("Role"),
                        headerCell("Status", "text-center w-28"),
                        headerCell("Age", "w-20"),
                        headerCell("Email"),
                        headerCell("Actions", "text-center w-36")
                    )
                ),
                tbody(
                    when(
                        () => filteredUsers().length === 0,
                        () => tr(
                            td({
                                colspan: 7,
                                class: "px-4 py-8 text-center text-slate-400 dark:text-slate-500 italic"
                            }, "No members match the search query.")
                        )
                    ),
                    each(filteredUsers, "id", user =>
                        memberRow(user, () => openEditDialog(user()), () => deleteMember(user()))
                    )
                )
            )
        )
    );
}

// eslint-disable-next-line no-unused-vars -- index.html uses it
function initUserTable(selector) {
    newApp(userTableApp, selector);
}
