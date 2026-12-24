import { createRouter, lazy } from "../../src/hui-router.module.js";
import { canEdit, session } from "./session.js";
import { errorPage } from "./pages/error.js";

const EDIT_ROUTES = ["/users/new", "/users/:id/edit", "/orders/new"];

// Only addresses of this app are accepted
function getNextUrl({ next }) {
    return next?.startsWith("/") ? next : "/";
}

export const router = createRouter({
    // The file of each screen is downloaded the first time it is opened. Its name lets the editor check the export
    routes: {
        "/": lazy(() => import("./pages/home.js"), "homePage"),
        "/login": lazy(() => import("./pages/login.js"), "loginPage"),
        "/activity": lazy(() => import("./pages/activity.js"), "activityPage"),
        "/orders": lazy(() => import("./pages/orders.js"), "ordersPage"),
        "/orders/new": lazy(() => import("./pages/orderForm.js"), "orderFormPage"),
        "/users": lazy(() => import("./pages/users.js"), "usersPage"),
        "/users/new": lazy(() => import("./pages/userForm.js"), "userFormPage"),
        "/users/:id/edit": lazy(() => import("./pages/userForm.js"), "userFormPage"),

        // The layout stays while the user moves between its tabs
        "/users/:id": {
            layout: lazy(() => import("./pages/user.js"), "userLayout"),
            routes: {
                "/": lazy(() => import("./pages/user.js"), "userDetails"),
                "/notes": lazy(() => import("./pages/userNotes.js"), "userNotes")
            }
        }
    },
    notFound: lazy(() => import("./pages/notFound.js"), "notFoundPage"),
    onError: errorPage,
    preload: true,

    // This only decides which screen to show. A real API must check the permissions again
    canEnter(to) {
        if (to.route === "/login") return session() ? getNextUrl(to.query) : true;
        if (!session()) return `/login?next=${encodeURIComponent(to.url)}`;
        if (EDIT_ROUTES.includes(to.route) && !canEdit()) return to.route.startsWith("/orders") ? "/orders" : "/users";
        return true;
    }
});
