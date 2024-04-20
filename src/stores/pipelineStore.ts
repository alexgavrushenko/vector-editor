import { create } from "zustand";
import type {
  VectorComponent,
  VectorConnection,
  VectorPipeline,
  GlobalConfig,
  VectorGroup,
} from "../types/vector";
import {
  Node,
  Edge,
  addEdge,
  Connection,
  applyNodeChanges,
  applyEdgeChanges,
  NodeChange,
  EdgeChange,
  MarkerType,
} from "reactflow";
import { groupComponents } from "../utils/groupUtils";

import {
  calculateGlobalDepths,
  calculateGroupDepths,
  calculateLocalDepths,
} from "../utils/depthBasedLayout";

const calculateGlobalDepthsSimple = (
  components: VectorComponent[],
  connections: VectorConnection[],
  _groups: VectorGroup[]
): Map<string, number> => {
  const depths = new Map<string, number>();
  const visited = new Set<string>();
  const sources = components.filter(
    (comp) => !connections.some((conn) => conn.target === comp.id)
  );
  const queue: { id: string; depth: number }[] = sources.map((s) => ({
    id: s.id,
    depth: 0,
  }));

  while (queue.length > 0) {
    const { id, depth } = queue.shift()!;
    const currentDepth = depths.get(id) || 0;
    const newDepth = Math.max(currentDepth, depth);

    if (visited.has(id) && depths.get(id)! >= newDepth) continue;
    visited.add(id);
    depths.set(id, newDepth);

    const outputConnections = connections.filter((conn) => conn.source === id);
    for (const conn of outputConnections) {
      const targetNewDepth = newDepth + 1;
      if (targetNewDepth > (depths.get(conn.target) || 0)) {
        queue.push({ id: conn.target, depth: targetNewDepth });
      }
    }
  }

  components.forEach((comp) => {
    if (!depths.has(comp.id)) depths.set(comp.id, 0);
  });

  return depths;
};

const calculateGroupDepthsSimple = (
  _components: VectorComponent[],
  connections: VectorConnection[],
  groups: VectorGroup[],
  globalDepths: Map<string, number>,
  groupedComponents: { [groupId: string]: VectorComponent[] }
): Map<string, number> => {
  const groupDepths = new Map<string, number>();

  for (const group of groups) {
    const groupComps = groupedComponents[group.id] || [];
    if (groupComps.length === 0) continue;

    const groupComponentIds = new Set(groupComps.map((c) => c.id));
    const externalInputs = connections.filter(
      (conn) =>
        !groupComponentIds.has(conn.source) &&
        groupComponentIds.has(conn.target)
    );

    if (externalInputs.length === 0) {
      groupDepths.set(group.id, 0);
    } else {
      const externalSourceDepths = externalInputs.map(
        (conn) => globalDepths.get(conn.source) || 0
      );
      const minExternalDepth = Math.min(...externalSourceDepths);
      groupDepths.set(group.id, minExternalDepth + 1);
    }
  }

  return groupDepths;
};

const calculateLocalDepthsSimple = (
  _components: VectorComponent[],
  connections: VectorConnection[],
  groups: VectorGroup[],
  groupedComponents: { [groupId: string]: VectorComponent[] }
): Map<string, number> => {
  const localDepths = new Map<string, number>();

  for (const group of groups) {
    const groupComps = groupedComponents[group.id] || [];
    if (groupComps.length === 0) continue;

    const groupComponentIds = new Set(groupComps.map((c) => c.id));
    const internalConnections = connections.filter(
      (conn) =>
        groupComponentIds.has(conn.source) && groupComponentIds.has(conn.target)
    );

    const groupSources = groupComps.filter(
      (comp) => !internalConnections.some((conn) => conn.target === comp.id)
    );

    const visited = new Set<string>();
    const queue: { id: string; depth: number }[] = groupSources.map((s) => ({
      id: s.id,
      depth: 0,
    }));

    while (queue.length > 0) {
      const { id, depth } = queue.shift()!;
      const currentDepth = localDepths.get(id) || 0;
      const newDepth = Math.max(currentDepth, depth);

      if (visited.has(id) && localDepths.get(id)! >= newDepth) continue;
      visited.add(id);
      localDepths.set(id, newDepth);

      const internalOutputs = internalConnections.filter(
        (conn) => conn.source === id
      );
      for (const conn of internalOutputs) {
        const targetNewDepth = newDepth + 1;
        if (targetNewDepth > (localDepths.get(conn.target) || 0)) {
          queue.push({ id: conn.target, depth: targetNewDepth });
        }
      }
    }

    groupComps.forEach((comp) => {
      if (!localDepths.has(comp.id)) localDepths.set(comp.id, 0);
    });
  }

  return localDepths;
};

interface DuplicateState {
  component: VectorComponent | null;
  isDragging: boolean;
  cursorPosition: { x: number; y: number };
}

interface ContextMenuState {
  isOpen: boolean;
  position: { x: number; y: number };
  componentId: string | null;
}

interface PipelineState {
  nodes: Node[];
  edges: Edge[];

  components: VectorComponent[];
  connections: VectorConnection[];
  groups: VectorGroup[];
  global: GlobalConfig;

  selectedComponent: VectorComponent | null;
  duplicateState: DuplicateState;
  contextMenuState: ContextMenuState;

  setNodes: (nodes: Node[]) => void;
  setEdges: (edges: Edge[]) => void;
  onNodesChange: (changes: NodeChange[]) => void;
  onEdgesChange: (changes: EdgeChange[]) => void;
  onConnect: (connection: Connection) => void;

  addComponent: (component: VectorComponent) => void;
  updateComponent: (id: string, updates: Partial<VectorComponent>) => void;
  deleteComponent: (id: string) => void;
  duplicateComponent: (componentId: string) => VectorComponent;
  selectComponent: (component: VectorComponent | null) => void;

  startDuplication: (componentId: string) => void;
  updateDuplicatePosition: (position: { x: number; y: number }) => void;
  placeDuplicate: (flowPosition: { x: number; y: number }) => void;
  cancelDuplication: () => void;

  openContextMenu: (
    position: { x: number; y: number },
    componentId: string
  ) => void;
  closeContextMenu: () => void;

  setGlobalConfig: (config: GlobalConfig) => void;

  loadPipeline: (pipeline: VectorPipeline) => void;
  exportPipeline: () => VectorPipeline;
  clearPipeline: () => void;

  getComponentDepth: (componentId: string) => number;
  getComponentLocalZ: (componentId: string) => number;
  getComponentGridPosition: (componentId: string) => {
    col: number;
    row: number;
  };
}

const convertComponentToNode = (component: VectorComponent): Node => ({
  id: component.id,
  type: component.type,
  position: component.position,
  data: {
    component,
    label: component.name,
    subtype: component.subtype,
    inputs: component.inputs,
    outputs: component.outputs,
  },
});

const convertConnectionToEdge = (connection: VectorConnection): Edge => ({
  id: connection.id,
  source: connection.source,
  target: connection.target,
  sourceHandle: connection.sourceHandle,
  targetHandle: connection.targetHandle,
  type: "smoothstep",
  markerEnd: {
    type: MarkerType.ArrowClosed,
    width: 20,
    height: 20,
    color: "#374151",
  },
  style: {
    strokeWidth: 2,
    stroke: "#374151",
  },
});

const convertGroupToNode = (group: VectorGroup): Node => ({
  id: `group-${group.id}`,
  type: "group",
  position: group.position || { x: 0, y: 0 },
  data: { group },
  style: {
    width: group.size?.width || 400,
    height: group.size?.height || 300,
    zIndex: -1,
  },
  selectable: true,
  draggable: true,
});

export const usePipelineStore = create<PipelineState>((set, get) => ({
  nodes: [],
  edges: [],
  components: [],
  connections: [],
  groups: [],
  global: {},
  selectedComponent: null,
  duplicateState: {
    component: null,
    isDragging: false,
    cursorPosition: { x: 0, y: 0 },
  },
  contextMenuState: {
    isOpen: false,
    position: { x: 0, y: 0 },
    componentId: null,
  },

  setNodes: (nodes) => set({ nodes }),
  setEdges: (edges) => set({ edges }),

  onNodesChange: (changes) => {
    const { nodes, components } = get();
    const updatedNodes = applyNodeChanges(changes, nodes);

    const updatedComponents = components.map((component) => {
      const node = updatedNodes.find((n) => n.id === component.id);
      if (node && node.position) {
        return { ...component, position: node.position };
      }
      return component;
    });

    set({ nodes: updatedNodes, components: updatedComponents });
  },

  onEdgesChange: (changes) => {
    const { edges } = get();
    set({ edges: applyEdgeChanges(changes, edges) });
  },

  onConnect: (connection) => {
    const { edges } = get();
    const newEdge = {
      ...connection,
      id: `${connection.source}-${connection.target}`,
      type: "smoothstep",
      markerEnd: {
        type: MarkerType.ArrowClosed,
        width: 20,
        height: 20,
        color: "#374151",
      },
      style: {
        strokeWidth: 2,
        stroke: "#374151",
      },
    } as Edge;

    const updatedEdges = addEdge(newEdge, edges);

    const vectorConnection: VectorConnection = {
      id: newEdge.id,
      source: connection.source!,
      target: connection.target!,
      sourceHandle: connection.sourceHandle || undefined,
      targetHandle: connection.targetHandle || undefined,
    };

    const { connections } = get();
    set({
      edges: updatedEdges,
      connections: [...connections, vectorConnection],
    });
  },

  addComponent: (component) => {
    const { components, nodes } = get();
    const newComponents = [...components, component];
    const newNodes = [...nodes, convertComponentToNode(component)];

    set({
      components: newComponents,
      nodes: newNodes,
    });
  },

  updateComponent: (id, updates) => {
    const { components, nodes } = get();
    const updatedComponents = components.map((c) =>
      c.id === id ? { ...c, ...updates } : c
    );
    const updatedNodes = nodes.map((n) =>
      n.id === id
        ? {
            ...n,
            data: { ...n.data, component: { ...n.data.component, ...updates } },
          }
        : n
    );

    set({
      components: updatedComponents,
      nodes: updatedNodes,
    });
  },

  deleteComponent: (id) => {
    const { components, nodes, edges, connections } = get();
    const filteredComponents = components.filter((c) => c.id !== id);
    const filteredNodes = nodes.filter((n) => n.id !== id);
    const filteredEdges = edges.filter(
      (e) => e.source !== id && e.target !== id
    );
    const filteredConnections = connections.filter(
      (c) => c.source !== id && c.target !== id
    );

    set({
      components: filteredComponents,
      nodes: filteredNodes,
      edges: filteredEdges,
      connections: filteredConnections,
      selectedComponent: null,
    });
  },

  duplicateComponent: (componentId) => {
    const { components } = get();
    const originalComponent = components.find((c) => c.id === componentId);
    if (!originalComponent) {
      throw new Error(`Component with id ${componentId} not found`);
    }

    // Generate a unique name with increment
    const generateUniqueName = (baseName: string) => {
      const existingNames = new Set(components.map((c) => c.name));

      // Extract base name and current number if it exists
      const match = baseName.match(/^(.*?)(?:\s*\((\d+)\))?$/);
      const baseNameOnly = match ? match[1].trim() : baseName;

      let counter = 1;
      let newName = `${baseNameOnly} (${counter})`;

      while (existingNames.has(newName)) {
        counter++;
        newName = `${baseNameOnly} (${counter})`;
      }

      return newName;
    };

    // Create duplicate component
    const duplicateComponent: VectorComponent = {
      ...originalComponent,
      id: `${originalComponent.id}_${Date.now()}_${Math.random()
        .toString(36)
        .substr(2, 9)}`,
      name: generateUniqueName(originalComponent.name || "Component"),
      position: {
        x: originalComponent.position.x + 50, // Offset slightly
        y: originalComponent.position.y + 50,
      },
      inputs: [], // Reset inputs for duplicate
    };

    return duplicateComponent;
  },

  startDuplication: (componentId) => {
    const duplicatedComponent = get().duplicateComponent(componentId);
    set({
      duplicateState: {
        component: duplicatedComponent,
        isDragging: true,
        cursorPosition: { x: 0, y: 0 },
      },
    });
  },

  updateDuplicatePosition: (position) => {
    const { duplicateState } = get();
    if (duplicateState.isDragging) {
      set({
        duplicateState: {
          ...duplicateState,
          cursorPosition: position,
        },
      });
    }
  },

  placeDuplicate: (flowPosition) => {
    const { duplicateState } = get();
    if (duplicateState.component && duplicateState.isDragging) {
      const finalComponent = {
        ...duplicateState.component,
        position: flowPosition,
      };

      get().addComponent(finalComponent);

      set({
        duplicateState: {
          component: null,
          isDragging: false,
          cursorPosition: { x: 0, y: 0 },
        },
        selectedComponent: finalComponent,
      });
    }
  },

  cancelDuplication: () => {
    set({
      duplicateState: {
        component: null,
        isDragging: false,
        cursorPosition: { x: 0, y: 0 },
      },
    });
  },

  openContextMenu: (position, componentId) => {
    set({
      contextMenuState: {
        isOpen: true,
        position,
        componentId,
      },
    });
  },

  closeContextMenu: () => {
    set({
      contextMenuState: {
        isOpen: false,
        position: { x: 0, y: 0 },
        componentId: null,
      },
    });
  },

  selectComponent: (component) => set({ selectedComponent: component }),

  setGlobalConfig: (config) => set({ global: config }),

  loadPipeline: (pipeline) => {
    const componentNodes = pipeline.components.map(convertComponentToNode);

    const groupNodes = pipeline.groups.map(convertGroupToNode);

    const groupedComponents = groupComponents(
      pipeline.components,
      pipeline.groups
    );

    const nodesWithParents = componentNodes.map((node) => {
      const component = pipeline.components.find((c) => c.id === node.id);
      if (component) {
        const parentGroup = pipeline.groups.find((group) => {
          const components = groupedComponents[group.id];
          return components.some((c) => c.id === component.id);
        });

        if (parentGroup) {
          return {
            ...node,
            parentId: `group-${parentGroup.id}`,
            extent: "parent" as const,
            position: {
              x: component.position.x - (parentGroup.position?.x || 0),
              y: component.position.y - (parentGroup.position?.y || 0),
            },
          };
        }
      }
      return node;
    });

    const connectionsWithHandles = pipeline.connections.map((connection) => {
      const targetComponent = pipeline.components.find(
        (c) => c.id === connection.target
      );
      if (
        targetComponent &&
        targetComponent.inputs &&
        targetComponent.inputs.length > 1
      ) {
        const inputIndex = targetComponent.inputs.findIndex((input) => {
          if (input.includes(".")) {
            const [sourceId, sourceHandle] = input.split(".");
            return (
              sourceId === connection.source &&
              sourceHandle === connection.sourceHandle
            );
          }

          return input === connection.source;
        });

        if (inputIndex >= 0) {
          return {
            ...connection,
            targetHandle: `input-${inputIndex}`,
          };
        }
      }
      return connection;
    });

    const edges = connectionsWithHandles.map(convertConnectionToEdge);
    const allNodes = [...groupNodes, ...nodesWithParents];

    set({
      components: pipeline.components,
      connections: pipeline.connections,
      groups: pipeline.groups,
      global: pipeline.global,
      nodes: allNodes,
      edges,
      selectedComponent: null,
    });
  },

  exportPipeline: () => {
    const { components, connections, groups, global } = get();
    return {
      components,
      connections,
      groups,
      global,
    };
  },

  clearPipeline: () => {
    set({
      nodes: [],
      edges: [],
      components: [],
      connections: [],
      groups: [],
      global: {},
      selectedComponent: null,
    });
  },

  getComponentDepth: (componentId: string) => {
    const { components, connections, groups } = get();

    const globalDepths = calculateGlobalDepths(components, connections, groups);
    return globalDepths.get(componentId) || 0;
  },

  getComponentLocalZ: (componentId: string) => {
    const { components, connections, groups } = get();

    const depths = new Map<string, number>();
    const visited = new Set<string>();

    const sources = components.filter(
      (comp) => !connections.some((conn) => conn.target === comp.id)
    );

    const queue: { id: string; depth: number }[] = sources.map((s) => ({
      id: s.id,
      depth: 0,
    }));

    while (queue.length > 0) {
      const { id, depth } = queue.shift()!;

      const currentDepth = depths.get(id) || 0;
      const newDepth = Math.max(currentDepth, depth);

      if (visited.has(id) && depths.get(id)! >= newDepth) {
        continue;
      }

      visited.add(id);
      depths.set(id, newDepth);

      const outputConnections = connections.filter(
        (conn) => conn.source === id
      );
      for (const conn of outputConnections) {
        const targetCurrentDepth = depths.get(conn.target) || 0;
        const targetNewDepth = newDepth + 1;

        if (targetNewDepth > targetCurrentDepth) {
          queue.push({ id: conn.target, depth: targetNewDepth });
        }
      }
    }

    groups.forEach((group) => {
      if (group.links) {
        group.links.forEach((link) => {
          if (link.type === "external pipeline") {
            const fromDepth = depths.get(link.from);
            if (fromDepth !== undefined) {
              const requiredToDepth = fromDepth + 1;
              const toDepth = depths.get(link.to) || 0;
              if (requiredToDepth > toDepth) {
                depths.set(link.to, requiredToDepth);
              }
            }
          }
        });
      }
    });

    const zValues = new Map<string, number>();
    const zVisited = new Set<string>();

    const componentsByDepth = components.sort((a, b) => {
      const aDepth = depths.get(a.id) || 0;
      const bDepth = depths.get(b.id) || 0;
      return aDepth - bDepth;
    });

    const calculateZRecursive = (compId: string): number => {
      if (zVisited.has(compId)) {
        return zValues.get(compId) || 0;
      }

      zVisited.add(compId);

      const component = components.find((c) => c.id === compId);
      if (!component) {
        zValues.set(compId, 0);
        return 0;
      }

      const componentDepth = depths.get(compId) || 0;
      const inputConnections = connections.filter(
        (conn) => conn.target === compId
      );

      if (inputConnections.length === 0) {
        zValues.set(compId, 0);
        return 0;
      }

      const inputZValues = inputConnections.map((conn) =>
        calculateZRecursive(conn.source)
      );
      const maxInputZ = Math.max(...inputZValues, 0);

      const hasSkippedInput = inputConnections.some((conn) => {
        const inputDepth = depths.get(conn.source) || 0;
        return inputDepth < componentDepth - 1;
      });

      const z = maxInputZ + (hasSkippedInput ? 1 : 0);

      zValues.set(compId, z);
      return z;
    };

    componentsByDepth.forEach((component) => {
      calculateZRecursive(component.id);
    });

    return zValues.get(componentId) || 0;
  },

  getComponentGridPosition: (componentId: string) => {
    const { components, groups } = get();
    const component = components.find((c) => c.id === componentId);
    if (!component) return { col: 0, row: 0 };

    const groupedComponents = groupComponents(components, groups);
    const componentGroup = groups.find((group) => {
      const groupComps = groupedComponents[group.id] || [];
      return groupComps.some((c) => c.id === componentId);
    });

    if (!componentGroup || !componentGroup.position) {
      return {
        col: Math.floor(component.position.x / 300),
        row: Math.floor(component.position.y / 150),
      };
    }

    const relativeX = component.position.x - componentGroup.position.x;
    const relativeY = component.position.y - componentGroup.position.y;

    return {
      col: Math.floor(relativeX / 300),
      row: Math.floor(relativeY / 150),
    };
  },
}));
