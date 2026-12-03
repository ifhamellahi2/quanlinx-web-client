import type { ComponentType } from "react";
import type { SpecializedInterfaceDefinition, SpecializedPageProps } from "./contracts";
import { specializedInterfaces } from "./metadata";

export type SpecializedModuleLoader = () => Promise<{ default: ComponentType<SpecializedPageProps> } | ComponentType<SpecializedPageProps>>;

export class SpecializedRegistry {
  private readonly definitions = new Map<string, SpecializedInterfaceDefinition>();
  // Exact interface overrides win; layout renderers are the reusable default.
  private readonly loaders = new Map<string, SpecializedModuleLoader>();
  private readonly layoutLoaders = new Map<string, SpecializedModuleLoader>();

  constructor(definitions: SpecializedInterfaceDefinition[] = []) {
    for (const definition of definitions) this.registerDefinition(definition);
  }

  registerDefinition(definition: SpecializedInterfaceDefinition) {
    this.definitions.set(definition.id, definition);
  }

  registerLoader(interfaceId: string, loader: SpecializedModuleLoader) {
    this.loaders.set(interfaceId, loader);
  }

  /** Register a renderer for a layout type so any interface with valid metadata can reuse it. */
  registerLayout(layoutType: string, loader: SpecializedModuleLoader) {
    this.layoutLoaders.set(layoutType, loader);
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

  /** Renderer resolution is metadata-driven: interface override first, then layout type. */
  resolveRenderer(definition: SpecializedInterfaceDefinition): SpecializedModuleLoader | undefined {
    return this.loaders.get(definition.id) ?? this.layoutLoaders.get(definition.layoutType);
  }

  hasRenderer(definition: SpecializedInterfaceDefinition): boolean {
    return Boolean(this.resolveRenderer(definition));
  }

  hasLayout(layoutType: string): boolean {
    return this.layoutLoaders.has(layoutType);
  }

  listLayouts(): string[] {
    return [...this.layoutLoaders.keys()].sort();
  }

  hasLoader(interfaceId: string): boolean {
    const definition = this.resolve(interfaceId);
    return definition ? this.hasRenderer(definition) : this.loaders.has(interfaceId);
  }

  async loadRenderer(definition: SpecializedInterfaceDefinition): Promise<ComponentType<SpecializedPageProps>> {
    const loader = this.resolveRenderer(definition);
    if (!loader) throw new Error(`No renderer is registered for layout '${definition.layoutType}'.`);
    const loaded = await loader();
    return "default" in loaded ? loaded.default : loaded;
  }

  async load(interfaceId: string): Promise<ComponentType<SpecializedPageProps>> {
    const definition = this.resolve(interfaceId);
    if (!definition) throw new Error(`No specialized interface is registered for '${interfaceId}'.`);
    return this.loadRenderer(definition);
  }
}

export const specializedRegistry = new SpecializedRegistry(specializedInterfaces);
