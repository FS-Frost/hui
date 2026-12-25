// Writes the compressed files and their types in dist/: "bun run build". They are optional: hui works without them.
// GitHub runs it when publishing. dist/ is not stored in git.
import path from "node:path";

const SOURCE = path.join(import.meta.dir, "../src");
const APP_FILES = ["hui", "hui-data", "hui-router", "hui-forms", "hui-list", "hui-dialog", "hui-popover", "hui-element"]; // Without the ones for tests and development
const LICENSE = "// hui: https://github.com/FS-Frost/hui\n";

// Compresses some code that imports the files of src/
async function compress(code, format) {
    const entry = path.join(SOURCE, "entry.js"); // It only exists in memory
    const { outputs } = await Bun.build({ entrypoints: [entry], files: { [entry]: code }, minify: true, format });
    return LICENSE + await outputs[0].text();
}

const importFiles = (files) => files.map(file => `import "./${file}.js";`).join("\n");

// In a bundle, the variables of each file are not global, so the names are published here
const createScript = (files) => compress(`${importFiles(files)}\nObject.assign(globalThis, globalThis.hui);`, "iife");

const createModule = (files) => compress(files.map(file => `export * from "./${file}.module.js";`).join("\n"), "esm");

// Joins the types of all the files. Those of a script are global, and the module exports them
async function createTypes(files) {
    const { outputs } = await Bun.build({ entrypoints: files.map(file => path.join(SOURCE, `${file}.module.js`)), dts: true });
    const read = async (name) => {
        const output = outputs.find(({ path: file }) => path.basename(file) === `${name}.d.ts`);
        return output.text();
    };
    const declarations = await Promise.all(files.map(read));
    const globals = await Bun.file(path.join(SOURCE, "hui-globals.d.ts")).text();
    const script = globals.split(/\r?\n/).filter(line => !line.startsWith("//") && !line.includes("mountTest")).join("\n")
        .replace(" & ReturnType<typeof createHuiTest>", "");

    // "declare var { signal, ... }: Types" in a script is "export declare const { signal, ... }: Types" in its module
    const names = await Promise.all(files.map(file => read(`${file}.module`)));
    const modules = names.map(text => text.split(/\r?\n/).filter(line => !line.startsWith("import")).join("\n"));
    const internal = declarations.map(text => text.replace(/^declare var \{.*$/gm, ""));
    return { script: LICENSE + declarations.join("\n") + script, module: LICENSE + internal.join("\n") + modules.join("\n") };
}

/**
 * Creates the files of dist/ in memory.
 * @returns {Promise<Map<string, string>>} The text of each one, by name.
 */
export async function buildFiles() {
    const [all, core, module, types] = await Promise.all([
        createScript(APP_FILES), createScript(["hui"]), createModule(APP_FILES), createTypes(APP_FILES)
    ]);
    return new Map([
        ["hui.min.js", all],
        ["hui-core.min.js", core],
        ["hui.module.min.js", module],
        ["hui.min.d.ts", types.script],
        ["hui.module.min.d.ts", types.module]
    ]);
}

if (import.meta.main) {
    for (const [name, text] of await buildFiles()) {
        await Bun.write(path.join(import.meta.dir, "../dist", name), text);
        const size = Bun.gzipSync(text).length / 1000;
        console.log(`dist/${name}  ${size.toFixed(1)} KB compressed by the server`);
    }
}
