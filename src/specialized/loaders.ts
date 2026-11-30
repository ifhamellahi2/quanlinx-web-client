import { specializedRegistry } from "./registry";

specializedRegistry.registerLoader("pos", () => import("./pages/PosWorkspacePage").then((module) => ({ default: module.PosWorkspacePage })));
specializedRegistry.registerLoader("barcode", () => import("./pages/BarcodeWorkspacePage").then((module) => ({ default: module.BarcodeWorkspacePage })));
specializedRegistry.registerLoader("manufacturing-workstation", () => import("./pages/ManufacturingWorkspacePage").then((module) => ({ default: module.ManufacturingWorkspacePage })));
specializedRegistry.registerLoader("bank-reconciliation", () => import("./pages/ReconciliationWorkspacePage").then((module) => ({ default: module.ReconciliationWorkspacePage })));
specializedRegistry.registerLoader("documents", () => import("./pages/DocumentsWorkspacePage").then((module) => ({ default: module.DocumentsWorkspacePage })));
specializedRegistry.registerLoader("discuss", () => import("./pages/DiscussWorkspacePage").then((module) => ({ default: module.DiscussWorkspacePage })));
specializedRegistry.registerLoader("planning", () => import("./pages/PlanningWorkspacePage").then((module) => ({ default: module.PlanningWorkspacePage })));
specializedRegistry.registerLoader("data-import", () => import("./pages/DataImportWorkspacePage").then((module) => ({ default: module.DataImportWorkspacePage })));
specializedRegistry.registerLoader("data-export", () => import("./pages/DataExportWorkspacePage").then((module) => ({ default: module.DataExportWorkspacePage })));
specializedRegistry.registerLoader("document-previews", () => import("./pages/DocumentPreviewWorkspacePage").then((module) => ({ default: module.DocumentPreviewWorkspacePage })));
specializedRegistry.registerLoader("customization", () => import("./pages/CustomizationWorkspacePage").then((module) => ({ default: module.CustomizationWorkspacePage })));

export {};
