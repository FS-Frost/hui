// Runs tests/tests.js in a hidden browser, and shows each test in the terminal: "bun test".
// It uses Edge or Chrome. To choose another: BUN_CHROME_PATH=/path/to/chrome bun test
import { describe, expect, test } from "bun:test";
import { startServer } from "../tools/server.js";

const TIMEOUT = 60_000; // Milliseconds
const SPEED_TEST = /^performance:/;

// Opens the page of the tests and returns their results. Each page has its own server: with the same one, they would share localStorage
async function runPage(address) {
    await using server = startServer();
    await using view = new Bun.WebView({
        width: 1280,
        height: 720,
        // Without url: false, it could use a browser that the user has open
        backend: { type: "chrome", url: false, argv: process.env.CI ? ["--no-sandbox"] : [] } // It only opens this repository
    });
    await view.navigate(server.url + address);

    for (const start = Date.now(); Date.now() - start < TIMEOUT;) {
        const results = await view.evaluate("window.testResults ?? null");
        if (results) return results;
        await Bun.sleep(100);
    }
    throw new Error(`The tests of ${address} did not finish in time`);
}

const PAGES = { "src/": "/tests/", "dist/hui.min.js": "/tests/?min" };

const pages = await Promise.all(Object.entries(PAGES).map(async ([name, address]) => ({ name, results: await runPage(address) })));

for (const { name, results } of pages) {
    describe(name, () => {
        test("the page has tests", () => expect(results.length).toBeGreaterThan(0));
        for (const { name, failure } of results) {
            // In GitHub, the speed depends on what else the computer is doing
            const run = process.env.CI && SPEED_TEST.test(name) && failure ? test.skip : test;
            run(name, () => {
                if (failure) throw new Error(failure);
            });
        }
    });
}
