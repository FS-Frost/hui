let users = [
    { id: 1, name: "Alice Freeman", role: "Engineering", age: 28, mail: "alice@example.com", status: "Active" },
    { id: 2, name: "Bob Smith", role: "Product Design", age: 34, mail: "bob@example.com", status: "Active" },
    { id: 3, name: "Charlie Davis", role: "Marketing", age: 26, mail: "charlie@example.com", status: "Pending" },
    { id: 4, name: "Diana Prince", role: "Operations", age: 31, mail: "diana@example.com", status: "Active" }
];

let searchQuery = "";
let nextId = 5;

let addFormData = {
    name: "",
    role: "",
    age: "",
    mail: ""
};

let editFormData = {
    id: null,
    name: "",
    role: "",
    age: "",
    mail: "",
    status: "Active"
};

let deleteTarget = null;

// Reusable components: plain functions that receive data and callbacks

function openModal(id) {
    document.getElementById(id)?.showModal();
}

function closeModal(id) {
    document.getElementById(id)?.close();
}

function formField({ id, text, value, onInput, onEnter, type = "text", placeholder = "" }) {
    return div(
        label(text)
            .$for(id)
            .$class("block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wide"),
        input()
            .$id(id)
            .$type(type)
            .$placeholder(placeholder)
            .$value(value)
            .$class("w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white dark:focus:bg-slate-800 transition")
            .$onInput((e) => onInput(e.target.value))
            .$onKeyDown((e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                onEnter();
            })
    ).$class("space-y-1.5");
}

// Name, role, age and email fields, shared by the add and edit modals
function memberFields(idPrefix, formData, onEnter) {
    return [
        formField({
            id: `${idPrefix}-name`,
            text: "Full Name",
            placeholder: "e.g. Elena Rostova",
            value: formData.name,
            onInput: (value) => formData.name = value,
            onEnter
        }),
        formField({
            id: `${idPrefix}-role`,
            text: "Role / Team",
            placeholder: "e.g. Engineering",
            value: formData.role,
            onInput: (value) => formData.role = value,
            onEnter
        }),
        div(
            formField({
                id: `${idPrefix}-age`,
                text: "Age",
                type: "number",
                placeholder: "28",
                value: formData.age,
                onInput: (value) => formData.age = value,
                onEnter
            }),
            formField({
                id: `${idPrefix}-mail`,
                text: "Email Address",
                type: "email",
                placeholder: "elena@example.com",
                value: formData.mail,
                onInput: (value) => formData.mail = value,
                onEnter
            })
        ).$class("grid grid-cols-1 sm:grid-cols-2 gap-4")
    ];
}

function modal({ id, title, description, content, confirmButton, onClose, width = "max-w-lg" }) {
    return dialog(
        div(
            div(
                div(
                    h1(title).$class("text-lg font-bold text-slate-900 dark:text-white"),
                    p(description).$class("text-xs text-slate-500 dark:text-slate-400")
                ),
                button("✕")
                    .$class("text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 text-base font-bold p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer")
                    .$onClick(onClose)
            ).$class("flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800 mb-5"),

            div(content).$class("space-y-4 mb-6"),

            div(
                button("Cancel")
                    .$class("px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition cursor-pointer")
                    .$onClick(onClose),
                confirmButton
            ).$class("flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800")
        ).$class("p-6")
    )
        .$id(id)
        .$class(`rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 backdrop:bg-slate-900/50 backdrop:backdrop-blur-sm ${width} w-full bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 p-0`);
}

function primaryButton(text, onClick) {
    return button(text)
        .$class("px-5 py-2 bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white font-medium text-sm rounded-lg shadow-sm transition cursor-pointer")
        .$onClick(onClick);
}

function statusOption(status, selectedClasses, isSelected, onClick) {
    return button(status)
        .$class(`flex-1 py-1.5 text-xs font-semibold rounded-lg transition cursor-pointer border ${
            isSelected
                ? selectedClasses
                : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700"
        }`)
        .$onClick(onClick);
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
        bodyCell(user.id, "text-center font-mono text-xs text-slate-400 dark:text-slate-500"),
        bodyCell(user.name, "font-semibold text-slate-900 dark:text-slate-100"),
        bodyCell(user.role, "text-slate-600 dark:text-slate-300"),
        bodyCell(statusBadge(user.status), "text-center"),
        bodyCell(user.age, "text-slate-600 dark:text-slate-300"),
        bodyCell(user.mail, "text-slate-500 dark:text-slate-400 font-mono text-xs"),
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
    // Add Member Modal handlers
    function openAddModal() {
        openModal("add-member-modal");
    }

    function closeAddModal() {
        closeModal("add-member-modal");
        addFormData = { name: "", role: "", age: "", mail: "" };
        render();
    }

    function addMember() {
        if (addFormData.name && addFormData.age && addFormData.mail) {
            users.push({
                id: nextId++,
                name: addFormData.name,
                role: addFormData.role || "General",
                age: parseInt(addFormData.age, 10),
                mail: addFormData.mail,
                status: "Active"
            });
            closeAddModal();
        } else {
            alert("Please fill all required fields (Name, Age, Email)");
        }
    }

    // Edit Member Modal handlers
    function openEditModal(user) {
        editFormData = { ...user };
        render();
        openModal("edit-member-modal");
    }

    function closeEditModal() {
        closeModal("edit-member-modal");
    }

    function setEditStatus(status) {
        editFormData.status = status;
        render();
        openModal("edit-member-modal"); // render() rebuilds the dialog closed
    }

    function saveEdit() {
        if (editFormData.name && editFormData.age && editFormData.mail) {
            const idx = users.findIndex(u => u.id === editFormData.id);
            if (idx !== -1) {
                users[idx] = {
                    ...users[idx],
                    name: editFormData.name,
                    role: editFormData.role || "General",
                    age: parseInt(editFormData.age, 10),
                    mail: editFormData.mail,
                    status: editFormData.status
                };
            }
            closeEditModal();
            render();
        } else {
            alert("Please fill all required fields");
        }
    }

    // Delete Confirmation Modal handlers
    function openDeleteConfirm(user) {
        deleteTarget = user;
        render();
        openModal("delete-confirm-modal");
    }

    function closeDeleteModal() {
        closeModal("delete-confirm-modal");
        deleteTarget = null;
    }

    function confirmDelete() {
        if (deleteTarget) {
            users = users.filter(u => u.id !== deleteTarget.id);
            closeDeleteModal();
            render();
        }
    }

    // Filter users based on search
    const filteredUsers = users.filter(user => {
        const query = searchQuery.toLowerCase().trim();
        if (!query) return true;
        return user.name.toLowerCase().includes(query) ||
               user.mail.toLowerCase().includes(query) ||
               user.role.toLowerCase().includes(query);
    });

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
                        .$onClick(openAddModal)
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
                        .$onInput((e) => {
                            searchQuery = e.target.value;
                            render();
                        })
                ),
                div(
                    span(`Showing ${filteredUsers.length} of ${users.length} members`).$class("text-xs font-medium text-slate-500 dark:text-slate-400")
                )
            ).$class("flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5"),

            // Native HTML5 modals
            modal({
                id: "add-member-modal",
                title: "New Team Member",
                description: "Fill in the member's profile to add them to the team directory.",
                content: memberFields("add", addFormData, addMember),
                confirmButton: primaryButton("Save Member", addMember),
                onClose: closeAddModal
            }),

            modal({
                id: "edit-member-modal",
                title: "Edit Team Member",
                description: "Update the member's profile details and directory status.",
                content: [
                    ...memberFields("edit", editFormData, saveEdit),
                    div(
                        p("Member Status").$class("block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wide"),
                        div(
                            statusOption("Active", "bg-emerald-600 text-white border-emerald-600 shadow-sm", editFormData.status === "Active", () => setEditStatus("Active")),
                            statusOption("Pending", "bg-amber-600 text-white border-amber-600 shadow-sm", editFormData.status === "Pending", () => setEditStatus("Pending"))
                        ).$class("flex gap-2")
                    ).$class("space-y-1.5")
                ],
                confirmButton: primaryButton("Save Changes", saveEdit),
                onClose: closeEditModal
            }),

            modal({
                id: "delete-confirm-modal",
                width: "max-w-md",
                title: "⚠️ Delete Member",
                description: `Are you sure you want to remove ${deleteTarget ? deleteTarget.name : "this member"} from the directory?`,
                content: [
                    p("This action is permanent and cannot be undone.").$class("text-xs text-rose-600 dark:text-rose-400 font-medium bg-rose-50 dark:bg-rose-950/40 p-2.5 rounded-lg border border-rose-100 dark:border-rose-900/60")
                ],
                confirmButton: button("Yes, Delete Member")
                    .$class("px-4 py-2 bg-rose-600 hover:bg-rose-700 active:scale-95 text-white font-medium text-sm rounded-lg shadow-sm transition cursor-pointer")
                    .$onClick(confirmDelete),
                onClose: closeDeleteModal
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
                            filteredUsers.length === 0
                                ? tr(
                                    td("No members match the search query.")
                                        .$colSpan(7)
                                        .$class("px-4 py-8 text-center text-slate-400 dark:text-slate-500 italic")
                                )
                                : filteredUsers.map(user =>
                                    memberRow(user, () => openEditModal(user), () => openDeleteConfirm(user))
                                )
                        )
                    )
            ).$class("overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800")
        );
}

function initUserTable(selector) {
    newApp(userTableApp, selector);
}
