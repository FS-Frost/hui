// Lets the visitors of the demos see the panel of hui-dev.js. It stays on until they turn it off or close the tab.
// An app of yours does not need this: load hui-dev.js only while you develop.
{
    const STORAGE_KEY = "hui_demos_dev";
    const PANEL_KEY = "hui-dev"; // Where the panel remembers if it is open
    const NARROW_SCREEN = "(max-width: 640px)";

    // An address with ?dev turns it on too. It is removed from the address, or reloading would turn it on again
    const url = new URL(location.href);
    if (url.searchParams.has("dev")) {
        sessionStorage.setItem(STORAGE_KEY, "on");
        url.searchParams.delete("dev");
        history.replaceState(history.state, "", url);
    }

    const isOn = sessionStorage.getItem(STORAGE_KEY) === "on";

    globalThis.devMode = {
        isOn,
        buttonText: isOn ? "Hide what changes" : "Show what changes",

        // The panel has to load before the app, to know where each signal is created, so the page is reloaded
        toggle() {
            if (isOn) {
                sessionStorage.removeItem(STORAGE_KEY);
            } else {
                sessionStorage.setItem(STORAGE_KEY, "on");
                // On a phone it would cover the demo: it starts as a small button
                sessionStorage.setItem(PANEL_KEY, matchMedia(NARROW_SCREEN).matches ? "closed" : "open");
            }
            location.reload();
        }
    };
}
