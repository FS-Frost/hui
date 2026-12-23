# hui

Reactive HTML UI framework for simple web applications.

## Demo

https://fs-frost.github.io/hui/

The demos and the [documentation](https://fs-frost.github.io/hui/docs.html) are built with hui. See the source of the documentation in [`docsApp.js`](docsApp.js).

## Features

- **No build steps**: Pure vanilla JavaScript running directly in any modern browser.
- **Fluent DOM Builder API**: Compose UIs declaratively using chained methods (`.$class()`, `.$append()`, `.$onClick()`, etc.).
- **Lightweight State & Reactivity**: Simple component registration via `newApp()` and deterministic updates with `render()`.
- **Zero Dependencies**: Core framework has no external dependencies. Demos use Tailwind CSS (via Tailwind Play CDN) for styling.

## Available Elements & Methods

All builders have `.$class(names)` and `.$id(id)`, and all except `input()` have `.$append(...children)`. Children can be elements, text, numbers, or arrays; `null` and `undefined` are skipped.

| Element / Function | Additional methods |
|---|---|
| `div(...children)` | `.$style(property, value)` |
| `header`, `nav`, `main`, `section`, `aside`, `footer` | |
| `h1(text)`, `h2(text)`, `h3(text)`, `h4(text)`, `p(text)` | |
| `span(content)`, `strong(...children)`, `code(...children)`, `pre(...children)` | |
| `ul(...children)`, `ol(...children)`, `li(...children)` | |
| `a(text)` | `.$href(url)`, `.$target(target)` |
| `button(text)` | `.$onClick(handler)` |
| `input()` | `.$value(val)`, `.$placeholder(txt)`, `.$type(type)`, `.$checked(bool)`, `.$onInput(fn)`, `.$onChange(fn)`, `.$onKeyDown(fn)` |
| `label(text)` | `.$for(inputId)` |
| `table`, `thead`, `tbody`, `tr`, `th(text)` | |
| `td(content)` | `.$colSpan(columns)` |
| `dialog(...children)` | |
| `newApp(component, selector)` | Registers and renders a root component to a CSS selector (default: `#app`). |
| `render()` | Re-renders all registered HUI applications. The focused input keeps its focus, matched by `$id` or, without one, by position. |

## Quick Start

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
            let count = 0;

            function counter() {
                function increaseCounter() {
                    count++;
                    render();
                }

                function decreaseCounter() {
                    count--;
                    render();
                }

                function resetCounter() {
                    count = 0;
                    render();
                }

                return div(
                    h1("hui counter"),
                    p(`Count: ${count}`),
                    button("+").$onClick(increaseCounter),
                    button("-").$onClick(decreaseCounter),
                    button("Reset").$onClick(resetCounter)
                );
            }

            newApp(counter);
        </script>
    </body>
</html>
```

## Running Locally

Clone the repository and serve the files with any local HTTP server (or open `index.html` directly):

```bash
# Example using Python:
python -m http.server 8000
```

Open `http://localhost:8000` to browse the interactive demos:
- **Task Manager (`todoApp.js`)**: Productivity todo app with filters and localStorage persistence.
- **User Directory (`userTable.js`)**: Enterprise data table with live search, role/status badges, and CRUD.
- **Quick Start Counter (`counter.js`)**: Minimal reactive counter demonstrating deterministic rendering.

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
