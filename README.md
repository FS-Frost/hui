# hui

Reactive HTML UI framework for simple web applications.

## Demo

https://fs-frost.github.io/hui/

The demos and the [documentation](https://fs-frost.github.io/hui/docs.html) are built with hui. See the source of the documentation in [`docs/docsApp.js`](docs/docsApp.js).

## Features

- **No build steps**: Pure vanilla JavaScript running directly in any modern browser.
- **Fluent DOM Builder API**: Compose UIs declaratively with classes and attributes first, then the children, and chained methods for the rest (`.$onClick()`, `.$value()`, etc.).
- **Signals**: Keep your state in `signal()` and only the parts of the page that read it change. Focus, scroll, and open dialogs are kept.
- **Scripts or modules**: Load `hui.js` with a plain `<script>`, or import from `hui.module.js` in larger apps.
- **Ready to grow**: Optional files add routes with clean addresses (`hui-router.js`), data loading (`hui-data.js`), forms (`hui-forms.js`), long lists (`hui-list.js`), dialogs (`hui-dialog.js`), menus and panels (`hui-popover.js`), and your own HTML tags (`hui-element.js`), also on static hosts such as GitHub Pages.
- **Tools included**: Test your components with `hui-test.js`, and see what changes in the page with the panel of `hui-dev.js`.
- **Typed**: JSDoc types give autocompletion and error checking in the editor, without TypeScript files.
- **Zero Dependencies**: Core framework has no external dependencies. Demos use Tailwind CSS (via Tailwind Play CDN) for styling.

## Available Elements & Methods

### State

| Function | Description |
|---|---|
| `signal(value)` | Holds a value. Read it with `count()`, replace it with `count.set(value)` or `count.update(change)`, and modify an object or a list with `count.change(modify)`. `count.peek()` reads it without subscribing. |
| `computed(calculate)` | A value calculated from signals. |
| `effect(run)` | Runs now, and again when the signals it reads change. Returns a function that stops it. |
| `onCleanup(cleanup)` | Runs when the component is removed, or before the effect runs again. |
| `listen(window, "keydown", handler)` | Listens to `window`, `document`, or anything else that is not an element of the component, and stops when the component is removed. Returns a function that stops it before. |
| `mediaSignal("(max-width: 600px)")` | A signal that is `true` while the page meets a media query. |
| `untracked(read)` | Reads signals without subscribing. |
| `flushUpdates()` | Applies pending changes now instead of right after the current code. |

### Page

| Function | Description |
|---|---|
| `newApp(component, selector)` | Mounts a component, which runs once (default selector: `#app`). Returns a function that removes it. |
| `each(items, "id", view)` | Shows a list, keeping the element and state of each row. In the view, each field keeps the page up to date: `each(users, "id", user => li(user.name))`. `user()` is the whole item, and `user.name()` its value now. |
| `when(condition, view, otherwise)` | Shows a view while a condition is met. If it is a value that may be missing, the view receives it: `when(user, user => p(user.name))`. |
| `guard(view, fallback)` | Shows `fallback(error, retry)` if the view fails, now or later. The rest of the page keeps working. |

### Data (`hui-data.js`)

| Function | Description |
|---|---|
| `resource(getSource, load, options)` | Loads data, and loads it again when its source changes. An old answer never replaces a newer one. Read `user()`, `user.isLoading()`, `user.isRetrying()`, and `user.error()`; call `user.reload()`. Options: `keepPrevious`, `retries`, `shouldRetry`, `delay`, `timeout`, `keepFresh` and `refreshEvery`, which load it again on their own, and `cache`, which also lets several parts share one request. |
| `whenLoaded(resource, view, { loading, error, empty })` | Shows the view once the data is loaded, which works like the item of `each()`, and meanwhile what you choose for each state. `error` receives `(error, retry)`. With an array, it waits for several. |
| `onRequestError(handler)` | Runs a function each time that a request of the app fails, for example to ask the user to log in again. |
| `setRequestDefaults({ retries, shouldRetry, timeout })` | Chooses those options for every `resource()` and `pagedResource()` without its own. What is saved is not affected. |
| `refresh(...names)` | Forgets the data cached with those names and reloads what is on the page. |
| `clearCache()` | Forgets all the cached data. Call it when the session ends. |
| `action(save)` | Wraps a function that saves something, so that a double click saves once. It never tries again on its own. Call `save.run(...)`; read `save.isRunning()`, `save.error()`, and `save.result()`. Options: `refresh` loads again the cached data with those names; `preview` shows the change before saving and undoes it if it fails; `parallel` allows several runs at once; `timeout` limits how long it takes; and `cancelable` lets `save.cancel()` stop it, although the server may have saved it anyway. |
| `pagedResource(getSource, loadPage, options)` | Loads a long list in parts. Call `results.loadMore()`; read `results()` and `results.hasMore()`. |
| `storedSignal(key, initialValue, options)` | A signal that is kept in the browser and follows the other tabs. |
| `liveSignal(initialValue, connect)` | A signal with what the server sends on its own, through `WebSocket`, `EventSource`, or any other connection. |

### Forms (`hui-forms.js`)

| Function | Description |
|---|---|
| `createForm({ initial, validate, save, refresh, onSaved, timeout })` | Keeps the values and errors of a form. After saving, it loads again the cached data named in `refresh`, and runs `onSaved(result)`. Errors appear when the user leaves a field, or when saving. Read `contact.values()`, `contact.error(name)`, `contact.isDirty()`, `contact.isSaving()`, `contact.saveError()`, and `contact.result()`; call `contact.submit()`, `contact.set(name, value)`, and `contact.reset()`. |
| `form(...).$form(contact)` | Saves when the form is sent. |
| `input().$field(contact, name)` | Connects a field with an `input`, `textarea`, or `select`, also radios and files. Inside an object, the name has a dot: `"address.city"`. |
| `p().$error(contact, name)` | Shows the error of a field, and hides the element while there is none. Screen readers read it with the field. |
| `contact.list(name)` | A list of rows, such as the lines of an order: `lines.each(line => input().$field(line, "product"))`, `lines.add(row)`, `line.moveTo(index)`, and `line.remove()`. |
| `{ check: { mail } }` | An option of `createForm()` that asks the server if a field is valid when the user leaves it. Read `contact.isChecking(name)`. |

### Long lists (`hui-list.js`)

| Function | Description |
|---|---|
| `virtualList(items, "id", view, { rowHeight, height })` | Like `each()`, for thousands of rows of the same height: only the ones near the visible part exist. `onEnd` loads more, and `resetOn` goes back to the top. |

### Dialogs (`hui-dialog.js`)

| Function | Description |
|---|---|
| `openDialog(view)` | Opens a dialog and waits for its answer: `if (await openDialog(close => ...)) remove.run(id)`. Escape, or leaving the screen, answers `undefined`. The texts and styles are yours. |

### Menus and panels (`hui-popover.js`)

| Function | Description |
|---|---|
| `menu(button("Actions"), view, { align })` | Makes a button open a list of actions, which closes when one is chosen: `menu(button("Actions"), () => [button("Edit").$onClick(edit), button("Delete").$onClick(remove)])`. The arrows move through it. |
| `popover(button("Filters"), close => view, { align })` | Makes a button open a panel with any content, which stays open while it is used. |

Both return the same button, and close with Escape, a click outside, or when the screen changes. The styles are yours. They need Chrome or Edge 114, Safari 17, or Firefox 125.

### Web components (`hui-element.js`)

| Function | Description |
|---|---|
| `defineElement("user-card", { name: "" }, view, options)` | Turns a component into an HTML tag that works in any page, also without hui: `<user-card name="Ana"></user-card>`. The view receives a signal for each property, and the tag itself. With `{ shadow: true }`, the styles of the page do not affect it. |

To use the web components of a library, see `tag()` in [Builders](#builders).

### Routes (`hui-router.js`)

| Function | Description |
|---|---|
| `createRouter({ routes, canEnter, notFound, onError, preload, base })` | Shows a component for each address, such as `/users/:id`. With `preload: true`, it downloads the screens of `lazy()` when the user points at their link. A route can also be `{ layout, routes }`, to share a part between several screens. |
| `lazy(load, name)` | A component whose file is downloaded when it is first used: `lazy(() => import("./users.js"), "usersPage")`. |
| `router.view()` | The place where the screens are shown. |
| `router.href(to)`, `router.navigate(to)` | The address of a link, and going to it from the code. |
| `router.navigateFromHere()` | Returns a `navigate()` that does nothing once the user leaves the screen. Use it after saving. |
| `router.path()`, `router.query()`, `router.isActive(to)` | Read the current address. |
| `router.isLoading()` | Tells if a screen is downloading. |
| `router.querySignal(name, initialValue)` | A signal connected with a value of the query, such as `?q=ana`, for searches and filters that can be shared: `input().$bind(router.querySignal("q", ""))`. |
| `router.setQuery(changes)` | Changes several values of the query at once, and keeps the screen. |
| `router.confirmLeave(isDirty)` | Asks before leaving a screen with unsaved changes. |
| `router.setTitle(title)` | Sets the title of the page while the screen is shown. |

The server must answer inner addresses with the app. See [how to publish it](https://fs-frost.github.io/hui/docs.html#hosting), also on GitHub Pages.

### Tests and development

| File | Description |
|---|---|
| `hui-test.js` | `mountTest(component)` shows a component so that a test can click, type, and wait for data. See [the guide](https://fs-frost.github.io/hui/docs.html#testing). |
| `hui-dev.js` | A panel that tells what changes in each signal and which components it updates, what any part of the page reads, the state of the requests, and which component fails. Try it with the "Show what changes" button of the [demos](https://fs-frost.github.io/hui/) and the [backoffice](https://fs-frost.github.io/hui/demos/backoffice/?dev). |

### Builders

Classes and attributes go first, in an optional object, and then the children:

```js
section({ class: "p-4", "aria-label": "Reports" },
    p({ class: ["font-bold", () => isLate() && "text-red-600"] }, "Monthly report"),
    button({ disabled: isSaving }, "Save").$onClick(save)
)
```

Several objects can go first, and they are combined: classes are added up, and in the rest the last one wins. So your own components can accept the same as the builder that they wrap:

```js
const primaryButton = (...content) => button({ class: "px-3 bg-indigo-600" }, ...content);

primaryButton({ disabled: isSaving }, "Save")
```

The object accepts any attribute with its HTML name. Events, values, styles, and animations are methods, and writing them there throws an error that explains it.

All builders have `.$onClick(handler)`, `.$onInput(handler)`, `.$onChange(handler)`, `.$onKeyDown(handler)`, `.$on(event, handler)`, `.$class(names)`, `.$style(property, value)`, `.$attr(name, value)`, `.$prop(name, value)`, and `.$animate({ enter, move, leave })`, which animates the element with classes of your CSS when it appears, changes its place in `each()`, and leaves. All except `input()`, `textarea()`, `img()`, `hr()`, and `br()` also have `.$append(...children)`.

Values can be fixed, a signal, or a function that reads signals. Children can also be elements or arrays; `null`, `undefined`, and booleans are skipped.

| Builder | Additional methods |
|---|---|
| `div`, `header`, `nav`, `main`, `section`, `article`, `aside`, `footer`, `figure`, `figcaption` | `.$error(contact, name)` shows the error of a form field. Also in the next two rows |
| `h1`, `h2`, `h3`, `h4`, `p`, `span`, `strong`, `em`, `small`, `code`, `pre`, `hr`, `br` | |
| `ul`, `ol`, `li` | |
| `a`, `img`, `button`, `label`, `fieldset`, `legend`, `details`, `summary` | |
| `form` | `.$onSubmit(handler)` (does not reload the page), `.$form(contact)` |
| `input`, `textarea`, `select` | `.$bind(signal)` connects it in both directions; `.$value(val)` only shows a value. `input` also has `.$checked(bool)`. The value of a radio is an attribute: `input({ type: "radio", value: "a" })` |
| `option` | Its value is an attribute: `option({ value: "a" }, "Text")` |
| `table`, `caption`, `thead`, `tbody`, `tfoot`, `tr`, `th`, `td` | |
| `dialog` | |
| `tag(name, ...children)` | Creates any other element, including SVG: `tag("video", { controls: true }, ...children)`. Web components also have `.$bind()` and `.$field()`, and receive objects and lists with `.$prop(name, value)` |

## Quick Start

Copy [`hui.js`](src/hui.js) next to your page. The optional files are also in [`src/`](src).

```html
<!DOCTYPE html>
<html lang="en">
    <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Counter</title>
        <script src="./hui.js"></script>
    </head>

    <body>
        <div id="app"></div>

        <script>
            const count = signal(0);

            function counter() {
                return div(
                    h1("hui counter"),
                    p("Count: ", count),
                    button("+").$onClick(() => count.update(n => n + 1)),
                    button("-").$onClick(() => count.update(n => n - 1)),
                    button("Reset").$onClick(() => count.set(0))
                );
            }

            newApp(counter);
        </script>
    </body>
</html>
```

Two rules to remember:

- Pass the signal or a function, not its value: `p("Count: ", count)` updates, but `p(`Count: ${count()}`)` is read only once.
- Modify objects and arrays only inside `change()`: `users.change(list => { list.push(ana); })` updates, but `users().push(ana)` goes unnoticed.

## Compressed Files

The files of `src/` work as they are. If you prefer a smaller download, these are generated each time that hui is published:

| File | Contents |
|---|---|
| [`hui.min.js`](https://fs-frost.github.io/hui/dist/hui.min.js) | `hui.js` and the optional files, except `hui-test.js` and `hui-dev.js`. |
| [`hui-core.min.js`](https://fs-frost.github.io/hui/dist/hui-core.min.js) | Only `hui.js`. |
| [`hui.module.min.js`](https://fs-frost.github.io/hui/dist/hui.module.min.js) | The same as `hui.min.js`, to `import` everything from one file. |

Download them next to your app, together with [`hui.min.d.ts`](https://fs-frost.github.io/hui/dist/hui.min.d.ts) or [`hui.module.min.d.ts`](https://fs-frost.github.io/hui/dist/hui.module.min.d.ts) if you want the types in the editor.

## Types in the Editor

The types are JSDoc comments, so the editor suggests names and values without any setup. To see mistakes underlined in VS Code too, start the file with `// @ts-check`. If it uses the global functions instead of importing them, add `/// <reference path="./hui.js" />` below, and `/// <reference path="./hui-globals.d.ts" />` for those of the optional files.

## Running Locally

Clone the repository and serve the files with any local HTTP server:

```bash
# With Bun 1.5 or later. Answers like GitHub Pages, and reloads the open pages when you save a file:
bun dev

# Or any other, such as Python:
python -m http.server 8000
```

Open `http://localhost:8000` to browse the interactive demos:
- **Task Manager (`demos/todoApp.js`)**: Productivity todo app with filters and localStorage persistence.
- **User Directory (`demos/userTable.js`)**: Enterprise data table with live search, role/status badges, and CRUD.
- **Quick Start Counter (`demos/counter.js`)**: Minimal reactive counter.
- **Backoffice (`demos/backoffice/`)**: Several screens with login, search, tabs, forms, a long list, and a simulated API, in ES modules.

## Tests

Open `http://localhost:8000/tests/`. The tests run in the browser, with nothing to install.

Using hui needs no tools. To change hui itself, install [Bun](https://bun.com) 1.5 or later, which has them all, without dependencies:

| Command | Description |
|---|---|
| `bun dev` | Starts the local server, and reloads the open pages when a file is saved. |
| `bun test` | Runs the tests in a hidden Edge or Chrome, with the files of `src/` and with the compressed ones. |
| `bun check` | Checks the types. |
| `bun lint` | Looks for common mistakes. |
| `bun run build` | Writes the compressed files in `dist/`. |

GitHub runs the tests and both checks before publishing, and publishes nothing if one fails.

To learn how the library works inside, see [How hui Works Inside](https://fs-frost.github.io/hui/docs.html#internals).

## Testing with Microsoft Edge (CDP)

You can launch and test the demo in Microsoft Edge using the Chrome/Edge DevTools Protocol (CDP) for remote debugging or automated evaluation:

```bash
# Launch Edge in headless mode with remote debugging enabled
msedge.exe --headless=new --remote-debugging-port=9222 --user-data-dir="C:\temp\edge-cdp-profile" "http://localhost:8000"
```

Once running, query the CDP targets and WebSocket debugger URLs at:
```bash
http://localhost:9222/json
```
