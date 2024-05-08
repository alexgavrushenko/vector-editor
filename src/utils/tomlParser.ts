import * as TOML from "@iarna/toml";
import type {
  VectorPipeline,
  GlobalConfig,
  VectorGroup,
} from "../types/vector";
import { arrangeComponentsSimpleGroups } from "./simpleGroupLayout";
import { convertTomlToGraph } from "./graphUtils";

interface TomlConfig {
  data_dir?: string;
  api?: {
    enabled?: boolean;
    address?: string;
    playground?: boolean;
  };
  log_schema?: {
    host_key?: string;
    message_key?: string;
    source_type_key?: string;
    timestamp_key?: string;
  };
  sources?: { [key: string]: Record<string, unknown> };
  transforms?: { [key: string]: Record<string, unknown> };
  sinks?: { [key: string]: Record<string, unknown> };
  groups?: { [key: string]: Record<string, unknown> };
  global?: Record<string, unknown>;
  [key: string]: unknown;
}

export const parseVectorToml = async (
  tomlContent: string
): Promise<VectorPipeline> => {
  try {
    const parsed = TOML.parse(tomlContent) as TomlConfig;

    const global: GlobalConfig = {
      data_dir: parsed.data_dir,
      api: parsed.api,
      log_schema: parsed.log_schema,
      groups: parsed.groups as any,
    };

    const groups: VectorGroup[] = [];
    if (parsed.groups) {
      Object.entries(parsed.groups).forEach(([name, groupConfig]) => {
        const config = groupConfig as Record<string, unknown>;
        groups.push({
          id: name,
          name,
          type: config.type as "subsystem" | "service",
          match_type: config.match_type as string,
          match_name: config.match_name as string,
          description: config.description as string | undefined,
          position: { x: 0, y: 0 },
          size: { width: 400, height: 300 },
          links: (config.links as any[]) || [],
        });
      });
    }

    const { components, connections } = convertTomlToGraph(parsed);

    if (groups.length > 0) {
      const { components: arrangedComponents, groups: arrangedGroups } =
        await arrangeComponentsSimpleGroups(components, connections, groups);

      return {
        components: arrangedComponents,
        connections,
        groups: arrangedGroups,
        global,
      };
    } else {
      // Simple grid layout fallback when no groups
      const GRID_SIZE = 250;
      const cols = Math.ceil(Math.sqrt(components.length));
      const arrangedComponents = components.map((component, index) => ({
        ...component,
        position: {
          x: (index % cols) * GRID_SIZE,
          y: Math.floor(index / cols) * GRID_SIZE,
        },
      }));

      return {
        components: arrangedComponents,
        connections,
        groups,
        global,
      };
    }
  } catch (error) {
    throw new Error(
      `Failed to parse Vector TOML: ${
        error instanceof Error ? error.message : "Unknown error"
      }`
    );
  }
};

export const generateVectorToml = (pipeline: VectorPipeline): string => {
  const tomlConfig: TomlConfig = {
    data_dir: pipeline.global.data_dir,
    api: pipeline.global.api,
    log_schema: pipeline.global.log_schema,
    sources: {},
    transforms: {},
    sinks: {},
    groups: {},
  };

  const sources = pipeline.components.filter((c) => c.type === "source");
  const transforms = pipeline.components.filter((c) => c.type === "transform");
  const sinks = pipeline.components.filter((c) => c.type === "sink");

  sources.forEach((component) => {
    tomlConfig.sources![component.name] = {
      type: component.subtype,
      ...component.config,
    };
  });

  transforms.forEach((component) => {
    const config: Record<string, unknown> = {
      type: component.subtype,
      ...component.config,
    };

    const inputConnections = pipeline.connections.filter(
      (c) => c.target === component.id
    );
    if (inputConnections.length > 0) {
      config.inputs = inputConnections.map((c) => {
        return c.sourceHandle ? `${c.source}.${c.sourceHandle}` : c.source;
      });
    }

    if (component.subtype === "route") {
      config.route = component.config;
      delete config.inputs;

      const routeInput = inputConnections[0];
      if (routeInput) {
        config.inputs = [
          routeInput.sourceHandle
            ? `${routeInput.source}.${routeInput.sourceHandle}`
            : routeInput.source,
        ];
      }
    }

    tomlConfig.transforms![component.name] = config;
  });

  sinks.forEach((component) => {
    const config: Record<string, unknown> = {
      type: component.subtype,
      ...component.config,
    };

    const inputConnections = pipeline.connections.filter(
      (c) => c.target === component.id
    );
    if (inputConnections.length > 0) {
      config.inputs = inputConnections.map((c) => {
        return c.sourceHandle ? `${c.source}.${c.sourceHandle}` : c.source;
      });
    }

    tomlConfig.sinks![component.name] = config;
  });

  pipeline.groups.forEach((group) => {
    if (group.name !== "Global" && group.id !== "Global") {
      const groupConfig: Record<string, unknown> = {
        type: group.type,
        match_type: group.match_type,
        match_name: group.match_name,
      };

      if (group.description) {
        groupConfig.description = group.description;
      }

      if (group.links && group.links.length > 0) {
        groupConfig.links = group.links;
      }

      tomlConfig.groups![group.name] = groupConfig;
    }
  });

  try {
    return TOML.stringify(tomlConfig as any);
  } catch (error) {
    throw new Error(
      `Failed to generate Vector TOML: ${
        error instanceof Error ? error.message : "Unknown error"
      }`
    );
  }
};
