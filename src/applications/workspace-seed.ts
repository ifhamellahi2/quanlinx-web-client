import type { WorkspaceConfiguration } from "../types/domain";

export const workspaceConfigurations: WorkspaceConfiguration[] = [
  {
    companyId: "company-1",
    businessType: "Wholesale distributor",
    name: "Mehran Trading Demo",
    description: "Sales, purchasing and stock movement for a regional distributor.",
    applicationIds: ["contacts", "sales", "purchase", "inventory", "accounting", "field-service", "equipment-rental"],
  },
  {
    companyId: "company-2",
    businessType: "Retail business",
    name: "Northstar Foods Demo",
    description: "Store sales, point of sale and daily inventory operations.",
    applicationIds: ["contacts", "sales", "point-of-sale", "inventory", "discuss"],
  },
  {
    companyId: "company-3",
    businessType: "Manufacturing",
    name: "Orbit Textile Demo",
    description: "Production orders, material planning and finished goods.",
    applicationIds: ["contacts", "manufacturing", "purchase", "inventory", "accounting"],
  },
];
