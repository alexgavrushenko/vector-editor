import { create } from 'zustand';
import type {
  VectorComponent,
  VectorConnection,
  VectorPipeline,
  GlobalConfig,
  VectorGroup,
} from '../types/vector';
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
} from 'reactflow';
import { groupComponents } from '../utils/groupUtils';
import { savePipelineToStorage, clearPipelineStorage } from '../utils/localStorage';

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
  highlightedNodes: Set<string>;
  duplicateState: DuplicateState;
  contextMenuState: ContextMenuState;
  autoLayout: boolean;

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
  setHighlightedNodes: (nodeIds: Set<string>) => void;
  getConnectedNodes: (componentId: string) => { inputs: string[]; outputs: string[] };

  startDuplication: (componentId: string) => void;
  updateDuplicatePosition: (position: { x: number; y: number }) => void;
  placeDuplicate: (flowPosition: { x: number; y: number }) => void;
  cancelDuplication: () => void;

  openContextMenu: (position: { x: number; y: number }, componentId: string) => void;
  closeContextMenu: () => void;

  setGlobalConfig: (config: GlobalConfig) => void;
  setAutoLayout: (enabled: boolean) => void;
  applyAutoLayout: () => void;

  loadPipeline: (pipeline: VectorPipeline) => void;
  exportPipeline: () => VectorPipeline;
  clearPipeline: () => void;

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
  type: 'smoothstep',
  markerEnd: {
    type: MarkerType.ArrowClosed,
    width: 20,
    height: 20,
    color: '#ffffff',
  },
  style: {
    strokeWidth: 2,
    stroke: '#ffffff',
  },
});

const convertGroupToNode = (group: VectorGroup): Node => ({
  id: `group-${group.id}`,
  type: 'group',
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

const saveToLocalStorage = (get: any) => {
  try {
    const pipeline = get().exportPipeline();
    savePipelineToStorage(pipeline).catch(error => {});
  } catch (error) {}
};

export const usePipelineStore = create<PipelineState>((set, get) => ({
  nodes: [],
  edges: [],
  components: [],
  connections: [],
  groups: [],
  global: {},
  selectedComponent: null,
  highlightedNodes: new Set<string>(),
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
  autoLayout: true,

  setNodes: nodes => set({ nodes }),
  setEdges: edges => set({ edges }),

  onNodesChange: changes => {
    const { nodes, components, autoLayout } = get();
    const updatedNodes = applyNodeChanges(changes, nodes);

    // Track if we have any position changes that are NOT during dragging
    const hasCompletedPositionChanges = changes.some(
      change => 
        change.type === 'position' && 
        change.dragging === false && // Only trigger on drag end, not during drag
        components.some(comp => comp.id === change.id)
    );

    const updatedComponents = components.map(component => {
      const node = updatedNodes.find(n => n.id === component.id);
      if (node && node.position) {
        return { ...component, position: node.position };
      }
      return component;
    });

    set({ nodes: updatedNodes, components: updatedComponents });

    // Only apply auto-layout after drag is complete, not during dragging
    if (autoLayout && hasCompletedPositionChanges) {
      setTimeout(() => get().applyAutoLayout(), 100);
    }
  },

  onEdgesChange: changes => {
    const { edges } = get();
    set({ edges: applyEdgeChanges(changes, edges) });
  },

  onConnect: connection => {
    const { edges, autoLayout } = get();
    const newEdge = {
      ...connection,
      id: `${connection.source}-${connection.target}`,
      type: 'smoothstep',
      markerEnd: {
        type: MarkerType.ArrowClosed,
        width: 20,
        height: 20,
        color: '#ffffff',
      },
      style: {
        strokeWidth: 2,
        stroke: '#ffffff',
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

    if (autoLayout) {
      setTimeout(() => get().applyAutoLayout(), 100);
    }

    setTimeout(() => saveToLocalStorage(get), 200);
  },

  addComponent: component => {
    const { components, nodes, autoLayout } = get();
    const newComponents = [...components, component];
    const newNodes = [...nodes, convertComponentToNode(component)];

    set({
      components: newComponents,
      nodes: newNodes,
    });

    if (autoLayout) {
      setTimeout(() => get().applyAutoLayout(), 100);
    }

    setTimeout(() => saveToLocalStorage(get), 200);
  },

  updateComponent: (id, updates) => {
    const { components, nodes } = get();
    const updatedComponents = components.map(c => (c.id === id ? { ...c, ...updates } : c));
    const updatedNodes = nodes.map(n =>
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

    setTimeout(() => saveToLocalStorage(get), 100);
  },

  deleteComponent: id => {
    const { components, nodes, edges, connections, autoLayout } = get();
    const filteredComponents = components.filter(c => c.id !== id);
    const filteredNodes = nodes.filter(n => n.id !== id);
    const filteredEdges = edges.filter(e => e.source !== id && e.target !== id);
    const filteredConnections = connections.filter(c => c.source !== id && c.target !== id);

    set({
      components: filteredComponents,
      nodes: filteredNodes,
      edges: filteredEdges,
      connections: filteredConnections,
      selectedComponent: null,
    });

    if (autoLayout) {
      setTimeout(() => get().applyAutoLayout(), 100);
    }

    setTimeout(() => saveToLocalStorage(get), 200);
  },

  duplicateComponent: componentId => {
    const { components } = get();
    const originalComponent = components.find(c => c.id === componentId);
    if (!originalComponent) {
      throw new Error(`Component with id ${componentId} not found`);
    }

    const generateUniqueName = (baseName: string) => {
      const existingNames = new Set(components.map(c => c.name));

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

    const duplicateComponent: VectorComponent = {
      ...originalComponent,
      id: `${originalComponent.id}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      name: generateUniqueName(originalComponent.name || 'Component'),
      position: {
        x: originalComponent.position.x + 50, // Offset slightly
        y: originalComponent.position.y + 50,
      },
      inputs: [], // Reset inputs for duplicate
    };

    return duplicateComponent;
  },

  startDuplication: componentId => {
    const duplicatedComponent = get().duplicateComponent(componentId);
    set({
      duplicateState: {
        component: duplicatedComponent,
        isDragging: true,
        cursorPosition: { x: 0, y: 0 },
      },
    });
  },

  updateDuplicatePosition: position => {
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

  placeDuplicate: flowPosition => {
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

  selectComponent: component => {
    const { edges, components } = get();

    const getComponentTypeColor = (comp: VectorComponent) => {
      switch (comp.type) {
        case 'source':
          return 'rgb(76, 175, 80)'; // Green
        case 'transform':
          return comp.subtype === 'route' ? 'rgb(156, 39, 176)' : 'rgb(255, 152, 0)'; // Purple for routes, Orange for transforms
        case 'sink':
          return 'rgb(33, 150, 243)'; // Blue
        default:
          return '#ffffff';
      }
    };

    const updatedEdges = edges.map(edge => {
      let newColor = '#ffffff'; // Default white

      if (component) {
        if (edge.source === component.id || edge.target === component.id) {
          const targetComponent = components.find(c => c.id === edge.target);
          if (targetComponent) {
            newColor = getComponentTypeColor(targetComponent);
          }
        }
      }

      return {
        ...edge,
        style: {
          strokeWidth: 2,
          stroke: newColor,
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          width: 20,
          height: 20,
          color: newColor,
        },
      };
    });

    let highlightedNodes = new Set<string>();
    if (component) {
      const connectedNodes = get().getConnectedNodes(component.id);
      highlightedNodes = new Set([...connectedNodes.inputs, ...connectedNodes.outputs]);
    }

    set({
      selectedComponent: component,
      edges: updatedEdges,
      highlightedNodes,
    });
  },

  setHighlightedNodes: nodeIds => {
    set({ highlightedNodes: nodeIds });
  },

  getConnectedNodes: componentId => {
    const { connections } = get();
    const inputs: string[] = [];
    const outputs: string[] = [];

    connections.forEach(connection => {
      if (connection.target === componentId) {
        inputs.push(connection.source);
      }
      if (connection.source === componentId) {
        outputs.push(connection.target);
      }
    });

    return { inputs: [...new Set(inputs)], outputs: [...new Set(outputs)] };
  },

  setGlobalConfig: config => set({ global: config }),

  setAutoLayout: enabled => {
    set({ autoLayout: enabled });
    if (enabled) {
      get().applyAutoLayout();
    }
  },

  applyAutoLayout: async () => {
    const { components, connections, groups, nodes: currentNodes, selectedComponent } = get();
    if (components.length === 0) return;

    try {
      const { arrangeComponentsSimpleGroups } = await import('../utils/simpleGroupLayout');
      const { components: layoutedComponents, groups: layoutedGroups } =
        await arrangeComponentsSimpleGroups(components, connections, groups);

      const updatedComponents = components.map(component => {
        const layouted = layoutedComponents.find(c => c.id === component.id);
        return layouted ? { ...component, position: layouted.position } : component;
      });

      const updatedGroups = groups.map(group => {
        const layouted = layoutedGroups.find(g => g.id === group.id);
        return layouted
          ? {
              ...group,
              position: layouted.position || group.position,
              size: layouted.size || group.size,
            }
          : group;
      });

      const updatedNodes = updatedComponents.map(convertComponentToNode);
      const groupedComponents = groupComponents(updatedComponents, updatedGroups);

      const nodesWithParents = updatedNodes.map(node => {
        const component = updatedComponents.find(c => c.id === node.id);
        if (component) {
          const parentGroup = updatedGroups.find(group => {
            const components = groupedComponents[group.id];
            return components.some(c => c.id === component.id);
          });

          if (parentGroup) {
            return {
              ...node,
              parentId: `group-${parentGroup.id}`,
              extent: 'parent' as const,
              position: {
                x: component.position.x - (parentGroup.position?.x || 0),
                y: component.position.y - (parentGroup.position?.y || 0),
              },
            };
          }
        }
        return node;
      });

      const groupNodes = updatedGroups.map(convertGroupToNode);
      const allNodes = [...groupNodes, ...nodesWithParents];

      // Preserve selection state from current nodes when possible
      const nodesWithPreservedState = allNodes.map(newNode => {
        const currentNode = currentNodes.find(n => n.id === newNode.id);
        return {
          ...newNode,
          // Preserve React Flow internal state like selection
          selected: currentNode?.selected || false,
        };
      });

      // Update selectedComponent reference if it was moved during layout
      let updatedSelectedComponent = selectedComponent;
      if (selectedComponent) {
        const updatedComp = updatedComponents.find(c => c.id === selectedComponent.id);
        if (updatedComp) {
          updatedSelectedComponent = updatedComp;
        }
      }

      set({
        components: updatedComponents,
        groups: updatedGroups,
        nodes: nodesWithPreservedState,
        selectedComponent: updatedSelectedComponent,
      });
    } catch (error) {}
  },

  loadPipeline: pipeline => {
    const componentNodes = pipeline.components.map(convertComponentToNode);

    const groupNodes = pipeline.groups.map(convertGroupToNode);

    const groupedComponents = groupComponents(pipeline.components, pipeline.groups);

    const nodesWithParents = componentNodes.map(node => {
      const component = pipeline.components.find(c => c.id === node.id);
      if (component) {
        const parentGroup = pipeline.groups.find(group => {
          const components = groupedComponents[group.id];
          return components.some(c => c.id === component.id);
        });

        if (parentGroup) {
          return {
            ...node,
            parentId: `group-${parentGroup.id}`,
            extent: 'parent' as const,
            position: {
              x: component.position.x - (parentGroup.position?.x || 0),
              y: component.position.y - (parentGroup.position?.y || 0),
            },
          };
        }
      }
      return node;
    });

    const connectionsWithHandles = pipeline.connections.map(connection => {
      const targetComponent = pipeline.components.find(c => c.id === connection.target);
      if (targetComponent && targetComponent.inputs && targetComponent.inputs.length > 1) {
        const inputIndex = targetComponent.inputs.findIndex(input => {
          if (input.includes('.')) {
            const [sourceId, sourceHandle] = input.split('.');
            return sourceId === connection.source && sourceHandle === connection.sourceHandle;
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
      highlightedNodes: new Set<string>(),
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
      highlightedNodes: new Set<string>(),
    });

    clearPipelineStorage();
  },

  getComponentGridPosition: (componentId: string) => {
    const { components, groups } = get();
    const component = components.find(c => c.id === componentId);
    if (!component) return { col: 0, row: 0 };

    const groupedComponents = groupComponents(components, groups);
    const componentGroup = groups.find(group => {
      const groupComps = groupedComponents[group.id] || [];
      return groupComps.some(c => c.id === componentId);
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
