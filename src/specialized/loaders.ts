import { specializedRegistry } from "./registry";

// Layout renderers are reused by any interface whose metadata declares the layout.
specializedRegistry.registerLayout("pos-workspace", () => import("./pages/PosWorkspacePage").then((module) => ({ default: module.PosWorkspacePage })));
specializedRegistry.registerLayout("scan-workspace", () => import("./pages/BarcodeWorkspacePage").then((module) => ({ default: module.BarcodeWorkspacePage })));
specializedRegistry.registerLayout("workstation", () => import("./pages/ManufacturingWorkspacePage").then((module) => ({ default: module.ManufacturingWorkspacePage })));
specializedRegistry.registerLayout("reconciliation", () => import("./pages/ReconciliationWorkspacePage").then((module) => ({ default: module.ReconciliationWorkspacePage })));
specializedRegistry.registerLayout("document-library", () => import("./pages/DocumentsWorkspacePage").then((module) => ({ default: module.DocumentsWorkspacePage })));
specializedRegistry.registerLayout("communication", () => import("./pages/DiscussWorkspacePage").then((module) => ({ default: module.DiscussWorkspacePage })));
specializedRegistry.registerLayout("timeline", () => import("./pages/PlanningWorkspacePage").then((module) => ({ default: module.PlanningWorkspacePage })));
specializedRegistry.registerLayout("document-preview", () => import("./pages/DocumentPreviewWorkspacePage").then((module) => ({ default: module.DocumentPreviewWorkspacePage })));
specializedRegistry.registerLayout("configuration", () => import("./pages/CustomizationWorkspacePage").then((module) => ({ default: module.CustomizationWorkspacePage })));

// Two distinct wizards share the generic "wizard" layout, so they need explicit renderers.
specializedRegistry.registerLoader("data-import", () => import("./pages/DataImportWorkspacePage").then((module) => ({ default: module.DataImportWorkspacePage })));
specializedRegistry.registerLoader("data-export", () => import("./pages/DataExportWorkspacePage").then((module) => ({ default: module.DataExportWorkspacePage })));

export {};
