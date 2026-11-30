import type { ComponentType } from "react";
import type { SpecializedInterfaceDefinition, SpecializedPageProps } from "./contracts";
import { specializedInterfaces } from "./metadata";

export type SpecializedModuleLoader = () => Promise<{ default: ComponentType<SpecializedPageProps> } | ComponentType<SpecializedPageProps>>;

export class SpecializedRegistry {
  private readonly definitions = new Map<string, SpecializedInterfaceDefinition>();
  private readonly loaders = new Map<string, SpecializedModuleLoader>();

  constructor(definitions: SpecializedInterfaceDefinition[] = []) {
    for (const definition of definitions) this.registerDefinition(definition);
  }

  registerDefinition(definition: SpecializedInterfaceDefinition) {
    this.definitions.set(definition.id, definition);
  }

  registerLoader(interfaceId: string, loader: SpecializedModuleLoader) {
    this.loaders.set(interfaceId, loader);
  }

  list(): SpecializedInterfaceDefinition[] {
    return [...this.definitions.values()];
  }

  resolve(interfaceId: string): SpecializedInterfaceDefinition | undefined {
    return this.definitions.get(interfaceId);
  }

  resolveRoute(route: string): SpecializedInterfaceDefinition | undefined {
    return this.list().find((definition) => definition.route === route);
  }

  hasLoader(interfaceId: string): boolean {
    return this.loaders.has(interfaceId);
  }

  async load(interfaceId: string): Promise<ComponentType<SpecializedPageProps>> {
    const loader = this.loaders.get(interfaceId);
    if (!loader) throw new Error(`No lazy module is registered for '${interfaceId}'.`);
    const loaded = await loader();
    return "default" in loaded ? loaded.default : loaded;
  }
}

export const specializedRegistry = new SpecializedRegistry(specializedInterfaces);
