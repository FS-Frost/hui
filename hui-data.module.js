// hui-data as an ES module: import { resource, action } from "./hui-data.module.js";
import "./hui.js";
import "./hui-data.js";

export const { resource, action } = globalThis.hui;
