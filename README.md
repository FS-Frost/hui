# hui

Reactive HTML UI framework for simple web applications.

## Demo

https://fs-frost.github.io/hui/

## Features

- **No build steps**: Pure vanilla JavaScript running directly in any modern browser.
- **Fluent DOM Builder API**: Compose UIs declaratively using chained methods (`.$class()`, `.$append()`, `.$onClick()`, etc.).
- **Lightweight State & Reactivity**: Simple component registration via `newApp()` and deterministic updates with `render()`.
- **Zero Dependencies**: Core framework has no external dependencies. Demos use Tailwind CSS (via Tailwind Play CDN) for styling.

## Available Elements & Methods

| Element / Function | Helper Methods |
|---|---|
| `div(...children)` | `.$class(names)`, `.$append(...children)` |
| `h1(text)` | `.$class(names)` |
| `p(text)` | `.$class(names)` |
| `a(text)` | `.$class(names)`, `.$href(url)`, `.$target(target)` |
| `button(text)` | `.$class(names)`, `.$onClick(handler)` |
| `input()` | `.$class(names)`, `.$id(id)`, `.$value(val)`, `.$placeholder(txt)`, `.$type(type)`, `.$checked(bool)`, `.$onInput(fn)`, `.$onChange(fn)`, `.$onKeyDown(fn)` |
| `table(...children)` | `.$class(names)`, `.$append(...children)` |
| `thead`, `tbody`, `tr` | `.$class(names)`, `.$append(...children)` |
| `th(text)` | `.$class(names)` |
| `td(content)` | `.$class(names)`, `.$append(...children)`, `.$colSpan(columns)` |
| `label(text)` | `.$class(names)`, `.$for(inputId)` |
| `span(content)` | `.$class(names)`, `.$append(...children)` |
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
