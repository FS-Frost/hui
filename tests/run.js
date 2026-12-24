// Runs the tests in a hidden browser and ends with an error if one fails. There is nothing to install.
// node tests/run.js                        Uses Edge or Chrome. Needs Node.js 22 or later
// node tests/run.js --allow-slow           The tests of speed only warn: they depend on the computer
// BROWSER_PATH=/path/to/chrome node tests/run.js

const { spawn } = require("node:child_process");
const fs = require("node:fs");
const net = require("node:net");
const os = require("node:os");
const path = require("node:path");

const TIMEOUT = 60_000; // Milliseconds
const SPEED_TEST = /^performance:/;
const BROWSERS = [
    process.env.BROWSER_PATH,
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Google/Chrome/Application/chrome.exe"
];

// Asks the system for a port that nobody uses
function findPort() {
    return new Promise((resolve, reject) => {
        const server = net.createServer().on("error", reject);
        server.listen(0, "127.0.0.1", () => {
            const { port } = server.address();
            server.close(() => resolve(port));
        });
    });
}

// Resolves with the first text that matches in the output of a program
function waitForOutput(stream, pattern) {
    return new Promise((resolve, reject) => {
        let output = "";
        stream.on("data", (data) => {
            output += data;
            const found = output.match(pattern);
            if (found) resolve(found[0]);
        });
        stream.on("close", () => reject(new Error(`The program ended early: ${output}`)));
    });
}

// Sends commands to the browser with the DevTools protocol
async function connect(url) {
    const socket = new WebSocket(url);
    await new Promise((resolve, reject) => {
        socket.onopen = resolve;
        socket.onerror = () => reject(new Error("The browser did not accept the connection"));
    });

    const pending = new Map();
    socket.onmessage = ({ data }) => {
        const { id, result, error } = JSON.parse(data);
        const request = pending.get(id);
        if (error) request?.reject(new Error(error.message));
        else request?.resolve(result);
        pending.delete(id);
    };

    let lastId = 0;
    return (method, params = {}, sessionId = undefined) => new Promise((resolve, reject) => {
        pending.set(++lastId, { resolve, reject });
        socket.send(JSON.stringify({ id: lastId, method, params, sessionId }));
    });
}

async function readResults(send, url) {
    const { targetId } = await send("Target.createTarget", { url });
    const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
    await send("Emulation.setFocusEmulationEnabled", { enabled: true }, sessionId);

    const expression = "window.testResults && JSON.stringify(window.testResults)";
    for (const start = Date.now(); Date.now() - start < TIMEOUT;) {
        const { result } = await send("Runtime.evaluate", { expression }, sessionId);
        if (result.value) return JSON.parse(result.value);
        await new Promise(resolve => setTimeout(resolve, 100));
    }
    throw new Error("The tests did not finish in time");
}

function report({ total, failures }, isSlowAllowed) {
    const isOnlySlow = ({ name }) => isSlowAllowed && SPEED_TEST.test(name);
    const errors = failures.filter(failure => !isOnlySlow(failure));

    for (const { name, failure } of failures) {
        console.log(`${errors.some(error => error.name === name) ? "FAILED" : "SLOW"}  ${name}: ${failure}`);
    }
    console.log(`${total - failures.length} of ${total} tests passed`);
    return total > 0 && errors.length === 0;
}

async function run() {
    const browserPath = BROWSERS.find(file => file && fs.existsSync(file));
    if (!browserPath) throw new Error("There is no browser. Write its path in BROWSER_PATH");

    const profile = fs.mkdtempSync(path.join(os.tmpdir(), "hui-tests-"));
    const programs = [];
    const start = (file, args, stdio) => {
        const program = spawn(file, args, { stdio });
        programs.push(program);
        return program;
    };

    try {
        const port = await findPort();
        const server = start(process.execPath, [path.join(__dirname, "../dev-server.js"), String(port)], ["ignore", "pipe", "inherit"]);
        await waitForOutput(server.stdout, /http:\S+/);

        const browser = start(browserPath, [
            "--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run",
            ...(process.env.CI ? ["--no-sandbox"] : []), // It only opens this repository
            "about:blank"
        ], ["ignore", "ignore", "pipe"]);
        const send = await connect(await waitForOutput(browser.stderr, /ws:\/\/\S+/));

        const results = await readResults(send, `http://localhost:${port}/tests/`);
        const isClosed = new Promise(resolve => browser.once("exit", resolve));
        send("Browser.close").catch(() => {});
        await isClosed;
        return report(results, process.argv.includes("--allow-slow"));
    } finally {
        for (const program of programs) program.kill();
        try {
            fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
        } catch (error) {
            // The browser may still be closing. It must not hide the result of the tests
            console.warn(`The temporary folder could not be removed: ${error.message}`);
        }
    }
}

run().then(
    (hasPassed) => { process.exitCode = hasPassed ? 0 : 1; },
    (error) => {
        console.error(error.message);
        process.exitCode = 1;
    }
);
