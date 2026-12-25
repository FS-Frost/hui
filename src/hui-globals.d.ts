// The types of the global functions that the optional files add, for editors and type checkers. The browser never loads it.
// To use it, start your script with: /// <reference path="./hui-globals.d.ts" />

/// <reference path="./hui.js" />
/// <reference path="./hui-data.js" />
/// <reference path="./hui-router.js" />
/// <reference path="./hui-forms.js" />
/// <reference path="./hui-list.js" />
/// <reference path="./hui-dialog.js" />
/// <reference path="./hui-popover.js" />
/// <reference path="./hui-element.js" />
/// <reference path="./hui-test.js" />

declare var hui: ReturnType<typeof createHui> & ReturnType<typeof createHuiData> & ReturnType<typeof createHuiRouter> & ReturnType<typeof createHuiForms>
    & ReturnType<typeof createHuiList> & ReturnType<typeof createHuiDialog> & ReturnType<typeof createHuiPopover> & ReturnType<typeof createHuiElement> & ReturnType<typeof createHuiTest>;

declare var guard: ReturnType<typeof createHui>["guard"];
declare var listen: ReturnType<typeof createHui>["listen"];
declare var mediaSignal: ReturnType<typeof createHui>["mediaSignal"];
declare var fieldset: ReturnType<typeof createHui>["fieldset"];
declare var legend: ReturnType<typeof createHui>["legend"];
declare var details: ReturnType<typeof createHui>["details"];
declare var summary: ReturnType<typeof createHui>["summary"];
declare var article: ReturnType<typeof createHui>["article"];
declare var figure: ReturnType<typeof createHui>["figure"];
declare var figcaption: ReturnType<typeof createHui>["figcaption"];
declare var small: ReturnType<typeof createHui>["small"];
declare var em: ReturnType<typeof createHui>["em"];
declare var hr: ReturnType<typeof createHui>["hr"];
declare var br: ReturnType<typeof createHui>["br"];
declare var caption: ReturnType<typeof createHui>["caption"];
declare var tfoot: ReturnType<typeof createHui>["tfoot"];

declare var refresh: ReturnType<typeof createHuiData>["refresh"];
declare var clearCache: ReturnType<typeof createHuiData>["clearCache"];
declare var setRequestDefaults: ReturnType<typeof createHuiData>["setRequestDefaults"];
declare var pagedResource: ReturnType<typeof createHuiData>["pagedResource"];
declare var storedSignal: ReturnType<typeof createHuiData>["storedSignal"];
declare var liveSignal: ReturnType<typeof createHuiData>["liveSignal"];
declare var whenLoaded: ReturnType<typeof createHuiData>["whenLoaded"];
declare var onRequestError: ReturnType<typeof createHuiData>["onRequestError"];

declare var lazy: ReturnType<typeof createHuiRouter>["lazy"];
declare var createForm: ReturnType<typeof createHuiForms>["createForm"];
declare var virtualList: ReturnType<typeof createHuiList>["virtualList"];
declare var openDialog: ReturnType<typeof createHuiDialog>["openDialog"];
declare var menu: ReturnType<typeof createHuiPopover>["menu"];
declare var popover: ReturnType<typeof createHuiPopover>["popover"];
declare var defineElement: ReturnType<typeof createHuiElement>["defineElement"];
declare var mountTest: ReturnType<typeof createHuiTest>["mountTest"];
