import type { VectorComponent, VectorConnection, VectorComponentConfig } from '../types/vector';

interface TomlConfig {
  sources?: { [key: string]: Record<string, unknown> };
  transforms?: { [key: string]: Record<string, unknown> };
  sinks?: { [key: string]: Record<string, unknown> };
}

/**
 * Converts parsed TOML configuration sections to Vector components and connections
 * Handles wildcard expansion for *.dropped and *._unmatched patterns
 */
export const convertTomlToGraph = (parsed: TomlConfig): { components: VectorComponent[], connections: VectorConnection[] } => {
  const components: VectorComponent[] = [];
  const connections: VectorConnection[] = [];
  const pendingConnections: { inputId: string, targetName: string }[] = [];

  // Parse sources
  if (parsed.sources) {
    Object.entries(parsed.sources).forEach(([name, config]) => {
      const component: VectorComponent = {
        id: name,
        type: 'source',
        subtype: (config.type as string) || 'unknown',
        name,
        position: { x: 0, y: 0 },
        config: { ...config },
        inputs: []
      };
      delete component.config.type;
      components.push(component);
    });
  }

  // Parse transforms
  if (parsed.transforms) {
    Object.entries(parsed.transforms).forEach(([name, config]) => {
      const inputs = Array.isArray(config.inputs) ? config.inputs : [];

      const component: VectorComponent = {
        id: name,
        type: 'transform',
        subtype: (config.type as string) || 'unknown',
        name,
        position: { x: 0, y: 0 },
        config: { ...config },
        inputs
      };

      delete component.config.type;
      delete component.config.inputs;

      // Handle route transforms with multiple outputs
      if (config.type === 'route' && config.route) {
        component.outputs = Object.keys(config.route);
        component.config = (config.route as VectorComponentConfig) || {};
      }

      components.push(component);

      // Store connections to process later when all components exist
      inputs.forEach((inputId: string) => {
        pendingConnections.push({ inputId, targetName: name });
      });
    });
  }

  // Parse sinks
  if (parsed.sinks) {
    Object.entries(parsed.sinks).forEach(([name, config]) => {
      const inputs = Array.isArray(config.inputs) ? config.inputs : [];

      const component: VectorComponent = {
        id: name,
        type: 'sink',
        subtype: (config.type as string) || 'unknown',
        name,
        position: { x: 0, y: 0 },
        config: { ...config },
        inputs
      };

      delete component.config.type;
      delete component.config.inputs;

      components.push(component);

      // Store connections to process later when all components exist
      inputs.forEach((inputId: string) => {
        pendingConnections.push({ inputId, targetName: name });
      });
    });
  }

  // Now process all connections with full component context
  pendingConnections.forEach(({ inputId, targetName }) => {
    expandWildcardConnections(inputId, targetName, components, connections);
  });

  return { components, connections };
};

/**
 * Expands wildcard connection patterns like *.dropped and *._unmatched
 * into actual connections based on component properties
 */
export const expandWildcardConnections = (
  inputId: string,
  targetName: string,
  components: VectorComponent[],
  connections: VectorConnection[]
): void => {
  // Handle special wildcard patterns
  if (inputId === '*.dropped') {
    // Connect to all transforms that have reroute_dropped = true
    const droppedSources = components.filter(comp =>
      comp.type === 'transform' && comp.config.reroute_dropped === true
    );
    droppedSources.forEach(sourceComp => {
      connections.push({
        id: `${sourceComp.id}.dropped-${targetName}`,
        source: sourceComp.id,
        target: targetName,
        sourceHandle: 'dropped'
      });
    });
  } else if (inputId === '*._unmatched') {
    // Connect to all route transforms (they have unmatched outputs)
    const routeSources = components.filter(comp =>
      comp.type === 'transform' && comp.subtype === 'route'
    );
    routeSources.forEach(sourceComp => {
      connections.push({
        id: `${sourceComp.id}._unmatched-${targetName}`,
        source: sourceComp.id,
        target: targetName,
        sourceHandle: '_unmatched'
      });
    });
  } else {
    // Handle regular connections and route outputs (e.g., "route_pipeline.bypass")
    const [sourceId, sourceHandle] = inputId.includes('.')
      ? inputId.split('.', 2)
      : [inputId, undefined];

    connections.push({
      id: `${inputId}-${targetName}`,
      source: sourceId,
      target: targetName,
      sourceHandle
    });
  }
};