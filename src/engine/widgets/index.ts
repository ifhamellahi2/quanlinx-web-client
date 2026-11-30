import { widgetRegistry } from "../registries";
import { ActivityWidget, activityWidgetKeys } from "./ActivityWidgets";
import { BusinessWidget, businessWidgetKeys } from "./BusinessWidgets";
import { FileWidget, fileWidgetKeys } from "./FileWidgets";
import { LineItemsWidget, lineItemWidgetKeys } from "./LineItemsWidget";
import { RelationWidget, relationWidgetKeys } from "./RelationWidgets";
import { StandardWidget, standardWidgetKeys } from "./StandardWidgets";

let registered = false;

/** Widget keys are metadata strings; adding a key here never touches a view renderer. */
export function registerWidgets() {
  if (registered) return;
  registered = true;
  for (const key of standardWidgetKeys) widgetRegistry.register(key, StandardWidget);
  for (const key of relationWidgetKeys) widgetRegistry.register(key, RelationWidget);
  for (const key of lineItemWidgetKeys) widgetRegistry.register(key, LineItemsWidget);
  for (const key of businessWidgetKeys) widgetRegistry.register(key, BusinessWidget);
  for (const key of fileWidgetKeys) widgetRegistry.register(key, FileWidget);
  for (const key of activityWidgetKeys) widgetRegistry.register(key, ActivityWidget);
}

registerWidgets();

export {
  ActivityWidget,
  BusinessWidget,
  FileWidget,
  LineItemsWidget,
  RelationWidget,
  StandardWidget,
  activityWidgetKeys,
  businessWidgetKeys,
  fileWidgetKeys,
  lineItemWidgetKeys,
  relationWidgetKeys,
  standardWidgetKeys,
};
