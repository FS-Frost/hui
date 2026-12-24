# hui

Reactive HTML UI framework for simple web applications.

## Demo

https://fs-frost.github.io/hui/

The demos and the [documentation](https://fs-frost.github.io/hui/docs.html) are built with hui. See the source of the documentation in [`docs/docsApp.js`](docs/docsApp.js).

## Features

- **No build steps**: Pure vanilla JavaScript running directly in any modern browser.
- **Fluent DOM Builder API**: Compose UIs declaratively using chained methods (`.$class()`, `.$append()`, `.$onClick()`, etc.).
- **Signals**: Keep your state in `signal()` and only the parts of the page that read it change. Focus, scroll, and open dialogs are kept.
- **Scripts or modules**: Load `hui.js` with a plain `<script>`, or import from `hui.module.js` in larger apps.
- **Ready to grow**: Optional files add routes with clean addresses (`hui-router.js`), data loading (`hui-data.js`), forms (`hui-forms.js`), and long lists (`hui-list.js`), also on static hosts such as GitHub Pages.
- **Typed**: JSDoc types give autocompletion and error checking in the editor, without TypeScript files.
- **Zero Dependencies**: Core framework has no external dependencies. Demos use Tailwind CSS (via Tailwind Play CDN) for styling.

## Available Elements & Methods

### State

| Function | Description |
|---|---|
| `signal(value)` | Holds a value. Read it with `count()`, and replace it with `count.set(value)` or `count.update(change)`. `count.peek()` reads it without subscribing. |
| `computed(calculate)` | A value calculated from signals. |
| `effect(run)` | Runs now, and again when the signals it reads change. Returns a function that stops it. |
| `onCleanup(cleanup)` | Runs when the component is removed, or before the effect runs again. |
| `untracked(read)` | Reads signals without subscribing. |
| `flushUpdates()` | Applies pending changes now instead of right after the current code. |

### Page

| Function | Description |
|---|---|
| `newApp(component, selector)` | Mounts a component, which runs once (default selector: `#app`). Returns a function that removes it. |
| `each(items, getKey, view)` | Shows a list, keeping the element and state of each row. The view receives a signal: read it as `item().name`. |
| `when(condition, view, otherwise)` | Shows a view while a condition is met. |
| `guard(view, fallback)` | Shows `fallback(error, retry)` if the view fails, now or later. The rest of the page keeps working. |

### Data (`hui-data.js`)

| Function | Description |
|---|---|
| `resource(getSource, load, options)` | Loads data, and loads it again when its source changes. An old answer never replaces a newer one. Read `user()`, `user.isLoading()`, `user.isRetrying()`, and `user.error()`; call `user.reload()`. Options: `keepPrevious`, `retries`, `shouldRetry`, and `cache`, which also lets several parts share one request. |
| `refresh(...names)` | Forgets the data cached with those names and reloads what is on the page. |
| `clearCache()` | Forgets all the cached data. Call it when the session ends. |
| `action(save)` | Wraps a function that saves something, so that a double click saves once. It never tries again on its own. Call `save.run(...)`; read `save.isRunning()`, `save.error()`, and `save.result()`. |

### Forms (`hui-forms.js`)

| Function | Description |
|---|---|
| `createForm({ initial, validate, save })` | Keeps the values and errors of a form. Errors appear when the user leaves a field, or when saving. Read `contact.values()`, `contact.error(name)`, `contact.isDirty()`, `contact.isSaving()`, `contact.saveError()`, and `contact.result()`; call `contact.submit()`, `contact.set(name, value)`, and `contact.reset()`. |
| `input().$field(contact, name)` | Connects a field with an `input`, `textarea`, or `select`. |

### Long lists (`hui-list.js`)

| Function | Description |
|---|---|
| `virtualList(items, getKey, view, { rowHeight, height })` | Like `each()`, for thousands of rows of the same height: only the ones near the visible part exist. |

### Routes (`hui-router.js`)

| Function | Description |
|---|---|
| `createRouter({ routes, canEnter, notFound, onError, base })` | Shows a component for each address, such as `/users/:id`. A route can also be `{ layout, routes }`, to share a part between several screens. |
| `lazy(load, name)` | A component whose file is downloaded when it is first used: `lazy(() => import("./users.js"), "usersPage")`. |
| `router.view()` | The place where the screens are shown. |
| `router.href(to)`, `router.navigate(to)` | The address of a link, and going to it from the code. |
| `router.navigateFromHere()` | Returns a `navigate()` that does nothing once the user leaves the screen. Use it after saving. |
| `router.path()`, `router.query()`, `router.isActive(to)` | Read the current address. |
| `router.isLoading()` | Tells if a screen is downloading. |
| `router.setQuery(changes)` | Changes the query and keeps the screen. |
| `router.confirmLeave(isDirty)` | Asks before leaving a screen with unsaved changes. |
| `router.setTitle(title)` | Sets the title of the page while the screen is shown. |

The server must answer inner addresses with the app. See [how to publish it](https://fs-frost.github.io/hui/docs.html#hosting), also on GitHub Pages.

### Builders

All builders have `.$class(names)`, `.$id(id)`, `.$style(property, value)`, `.$attr(name, value)`, and `.$on(event, handler)`. All except `input()`, `textarea()`, and `img()` also have `.$append(...children)`.

Values can be fixed, a signal, or a function that reads signals. Children can also be elements or arrays; `null`, `undefined`, and booleans are skipped.

| Builder | Additional methods |
|---|---|
| `div`, `header`, `nav`, `main`, `section`, `aside`, `footer` | |
| `h1`, `h2`, `h3`, `h4`, `p`, `span`, `strong`, `code`, `pre` | |
| `ul`, `ol`, `li` | |
| `a` | `.$href(url)`, `.$target(target)` |
| `img` | `.$src(url)`, `.$alt(text)` |
| `button` | `.$onClick(handler)` |
| `form` | `.$onSubmit(handler)` (does not reload the page) |
| `label` | `.$for(fieldId)` |
| `input` | `.$value(val)`, `.$placeholder(txt)`, `.$type(type)`, `.$checked(bool)`, `.$onInput(fn)`, `.$onChange(fn)`, `.$onKeyDown(fn)` |
| `textarea` | `.$value(val)`, `.$placeholder(txt)`, `.$onInput(fn)`, `.$onChange(fn)`, `.$onKeyDown(fn)` |
| `select`, `option` | `.$value(val)`; `select` also has `.$onChange(fn)` |
| `table`, `thead`, `tbody`, `tr`, `th` | |
| `td` | `.$colSpan(columns)` |
| `dialog` | |
| `tag(name, ...children)` | Creates any other element, including SVG: `tag("fieldset")` |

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
- Replace objects and arrays instead of changing them: `users.update(list => [...list, ana])` updates, but `users().push(ana)` goes unnoticed.

## Types in the Editor

The types are JSDoc comments, so the editor suggests names and values without any setup. To see mistakes underlined in VS Code too, start the file with `// @ts-check`. If it uses the global functions instead of importing them, add `/// <reference path="./hui.js" />` below.

## Migrating from v1

v2 replaces `render()` with signals. See the [migration guide](https://fs-frost.github.io/hui/docs.html#migration), or load `hui-v1.js` to keep an app as it is.

## Running Locally

Clone the repository and serve the files with any local HTTP server:

```bash
# Answers like GitHub Pages, so the inner addresses of the backoffice can be reloaded. Nothing to install:
node dev-server.js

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
