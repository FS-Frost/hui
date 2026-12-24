const users = signal([
    { id: 1, name: "Alice Freeman", role: "Engineering", age: 28, mail: "alice@example.com", status: "Active" },
    { id: 2, name: "Bob Smith", role: "Product Design", age: 34, mail: "bob@example.com", status: "Active" },
    { id: 3, name: "Charlie Davis", role: "Marketing", age: 26, mail: "charlie@example.com", status: "Pending" },
    { id: 4, name: "Diana Prince", role: "Operations", age: 31, mail: "diana@example.com", status: "Active" }
]);

const searchQuery = signal("");
const deleteTarget = signal(null);
let nextId = 5;

// Its text fields are strings, also the age, until they are saved
const EMPTY_MEMBER = { id: null, name: "", role: "", age: "", mail: "", status: "Active" };

const addForm = createForm({
    initial: EMPTY_MEMBER,
    validate: validateMember,
    save: values => { users.update(list => [...list, { ...toMember(values), id: nextId++ }]); }
});

const editForm = createForm({
    initial: EMPTY_MEMBER,
    validate: validateMember,
    save: values => { users.update(list => list.map(user => user.id === values.id ? toMember(values) : user)); }
});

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

// Reusable components: plain functions that receive data and callbacks

function openModal(id) {
    document.getElementById(id)?.showModal();
}

function closeModal(id) {
    document.getElementById(id)?.close();
}

function formField({ formData, name, id, text, type = "text", placeholder = "" }) {
    const error = formData.error(name);

    return div(
        label(text)
            .$for(id)
            .$class("block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wide"),
        input()
            .$id(id)
            .$type(type)
            .$placeholder(placeholder)
            .$field(formData, name) // Its value, and when to show its error
            .$attr("aria-describedby", () => error() ? `${id}-error` : null)
            .$class("w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border rounded-lg text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white dark:focus:bg-slate-800 transition")
            .$class(() => error() ? "border-rose-500" : "border-slate-300 dark:border-slate-700"),
        when(error, () => p(error).$id(`${id}-error`).$class("text-xs text-rose-600 dark:text-rose-400"))
    ).$class("space-y-1.5");
}

// Name, role, age and email fields, shared by the add and edit modals
function memberFields(idPrefix, formData) {
    return [
        formField({ formData, name: "name", id: `${idPrefix}-name`, text: "Full Name", placeholder: "e.g. Elena Rostova" }),
        formField({ formData, name: "role", id: `${idPrefix}-role`, text: "Role / Team", placeholder: "e.g. Engineering" }),
        div(
            formField({ formData, name: "age", id: `${idPrefix}-age`, text: "Age", type: "number", placeholder: "28" }),
            formField({ formData, name: "mail", id: `${idPrefix}-mail`, text: "Email Address", type: "email", placeholder: "elena@example.com" })
        ).$class("grid grid-cols-1 sm:grid-cols-2 gap-4")
    ];
}

// The confirm button, or Enter in a field, runs onConfirm
function modal({ id, title, description, content, confirmButton, onConfirm, onClose, width = "max-w-lg" }) {
    return dialog(
        form(
            div(
                div(
                    h1(title).$class("text-lg font-bold text-slate-900 dark:text-white"),
                    p(description).$class("text-xs text-slate-500 dark:text-slate-400")
                ),
                button("✕")
                    .$attr("type", "button")
                    .$attr("aria-label", "Close")
                    .$class("text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 text-base font-bold p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer")
                    .$onClick(onClose)
            ).$class("flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800 mb-5"),

            div(content).$class("space-y-4 mb-6"),

            div(
                button("Cancel")
                    .$attr("type", "button")
                    .$class("px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition cursor-pointer")
                    .$onClick(onClose),
                confirmButton
            ).$class("flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800")
        ).$class("p-6").$attr("novalidate", true).$onSubmit(onConfirm) // Each field shows its own error
    )
        .$id(id)
        .$class(`rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 backdrop:bg-slate-900/50 backdrop:backdrop-blur-sm ${width} w-full bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 p-0`);
}

function primaryButton(text) {
    return button(text)
        .$class("px-5 py-2 bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white font-medium text-sm rounded-lg shadow-sm transition cursor-pointer");
}

function statusOption(status, selectedClasses) {
    const currentStatus = editForm.value("status");

    return button(status)
        .$attr("type", "button")
        .$class(() => `flex-1 py-1.5 text-xs font-semibold rounded-lg transition cursor-pointer border ${
            currentStatus() === status
                ? selectedClasses
                : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700"
        }`)
        .$onClick(() => editForm.set("status", status));
}

function statusBadge(status) {
    return span(status).$class(`px-2.5 py-0.5 text-xs font-semibold rounded-full ${
        status === "Active"
            ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/80"
            : "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800/80"
    }`);
}

function headerCell(text, classes = "") {
    return th(text).$class(`px-4 py-3 bg-slate-50 dark:bg-slate-800 font-semibold text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800 ${classes}`);
}

function bodyCell(content, classes = "") {
    return td(content).$class(`px-4 py-3 border-b border-slate-100 dark:border-slate-800/80 ${classes}`);
}

function memberRow(user, onEdit, onDelete) {
    return tr(
        bodyCell(() => user().id, "text-center font-mono text-xs text-slate-400 dark:text-slate-500"),
        bodyCell(() => user().name, "font-semibold text-slate-900 dark:text-slate-100"),
        bodyCell(() => user().role, "text-slate-600 dark:text-slate-300"),
        bodyCell(() => statusBadge(user().status), "text-center"),
        bodyCell(() => user().age, "text-slate-600 dark:text-slate-300"),
        bodyCell(() => user().mail, "text-slate-500 dark:text-slate-400 font-mono text-xs"),
        bodyCell([
            button("Edit")
                .$class("px-2.5 py-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 rounded-md transition cursor-pointer mr-1.5")
                .$onClick(onEdit),
            button("Delete")
                .$class("px-2.5 py-1 text-xs font-medium text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/60 rounded-md transition cursor-pointer")
                .$onClick(onDelete)
        ], "text-center whitespace-nowrap")
    ).$class("hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition");
}

function userTableApp() {
    const filteredUsers = computed(() => {
        const query = searchQuery().toLowerCase().trim();
        return users().filter(user => [user.name, user.mail, user.role].some(text => text.toLowerCase().includes(query)));
    });

    // Add Member Modal handlers
    function closeAddModal() {
        closeModal("add-member-modal");
        addForm.reset();
    }

    async function addMember() {
        if (await addForm.submit()) closeAddModal();
    }

    // Edit Member Modal handlers
    function openEditModal(user) {
        editForm.reset(user);
        openModal("edit-member-modal");
    }

    async function saveEdit() {
        if (await editForm.submit()) closeModal("edit-member-modal");
    }

    // Delete Confirmation Modal handlers
    function openDeleteConfirm(user) {
        deleteTarget.set(user);
        openModal("delete-confirm-modal");
    }

    function confirmDelete() {
        users.update(list => list.filter(user => user.id !== deleteTarget().id));
        closeModal("delete-confirm-modal");
    }

    return div()
        .$class("p-6 bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 transition-colors duration-200")
        .$append(
            // Top Bar
            div(
                div(
                    h1("User Directory").$class("text-2xl font-bold text-slate-800 dark:text-slate-100 mb-1"),
                    p("Interactive management table with search, role badges, edit modals, and delete confirmations.").$class("text-slate-500 dark:text-slate-400 text-sm")
                ),
                div(
                    button("+ Add Member")
                        .$class("px-4 py-2 font-medium text-sm rounded-lg transition shadow-sm cursor-pointer bg-indigo-600 text-white hover:bg-indigo-700 active:scale-95")
                        .$onClick(() => openModal("add-member-modal"))
                )
            ).$class("flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6"),

            // Search Filter Bar
            div(
                div(
                    input()
                        .$id("member-search")
                        .$class("w-full sm:w-80 px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white dark:focus:bg-slate-800 transition")
                        .$placeholder("Search by name, role or email...")
                        .$value(searchQuery)
                        .$onInput((e) => searchQuery.set(e.target.value))
                ),
                div(
                    span(() => `Showing ${filteredUsers().length} of ${users().length} members`).$class("text-xs font-medium text-slate-500 dark:text-slate-400")
                )
            ).$class("flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5"),

            // Native HTML5 modals
            modal({
                id: "add-member-modal",
                title: "New Team Member",
                description: "Fill in the member's profile to add them to the team directory.",
                content: memberFields("add", addForm),
                confirmButton: primaryButton("Save Member"),
                onConfirm: addMember,
                onClose: closeAddModal
            }),

            modal({
                id: "edit-member-modal",
                title: "Edit Team Member",
                description: "Update the member's profile details and directory status.",
                content: [
                    ...memberFields("edit", editForm),
                    div(
                        p("Member Status").$class("block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wide"),
                        div(
                            statusOption("Active", "bg-emerald-600 text-white border-emerald-600 shadow-sm"),
                            statusOption("Pending", "bg-amber-600 text-white border-amber-600 shadow-sm")
                        ).$class("flex gap-2")
                    ).$class("space-y-1.5")
                ],
                confirmButton: primaryButton("Save Changes"),
                onConfirm: saveEdit,
                onClose: () => closeModal("edit-member-modal")
            }),

            modal({
                id: "delete-confirm-modal",
                width: "max-w-md",
                title: "⚠️ Delete Member",
                description: () => `Are you sure you want to remove ${deleteTarget()?.name ?? "this member"} from the directory?`,
                content: [
                    p("This action is permanent and cannot be undone.").$class("text-xs text-rose-600 dark:text-rose-400 font-medium bg-rose-50 dark:bg-rose-950/40 p-2.5 rounded-lg border border-rose-100 dark:border-rose-900/60")
                ],
                confirmButton: button("Yes, Delete Member")
                    .$class("px-4 py-2 bg-rose-600 hover:bg-rose-700 active:scale-95 text-white font-medium text-sm rounded-lg shadow-sm transition cursor-pointer"),
                onConfirm: confirmDelete,
                onClose: () => closeModal("delete-confirm-modal")
            }),

            // Data Table
            div(
                table()
                    .$class("w-full text-left border-collapse text-sm text-slate-600 dark:text-slate-300")
                    .$append(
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
                                    td("No members match the search query.")
                                        .$colSpan(7)
                                        .$class("px-4 py-8 text-center text-slate-400 dark:text-slate-500 italic")
                                )
                            ),
                            each(filteredUsers, user => user.id, user =>
                                memberRow(user, () => openEditModal(user()), () => openDeleteConfirm(user()))
                            )
                        )
                    )
            ).$class("overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800")
        );
}

function initUserTable(selector) {
    newApp(userTableApp, selector);
}
