import { create } from 'zustand';
import type { VectorComponent, VectorConnection, VectorPipeline, GlobalConfig, VectorGroup } from '../types/vector';
import { Node, Edge, addEdge, Connection, applyNodeChanges, applyEdgeChanges, NodeChange, EdgeChange, MarkerType } from 'reactflow';
import { groupComponents } from '../utils/groupUtils';

interface PipelineState {
  // React Flow state
  nodes: Node[];
  edges: Edge[];
  
  // Vector pipeline state
  components: VectorComponent[];
  connections: VectorConnection[];
  groups: VectorGroup[];
  global: GlobalConfig;
  
  // UI state
  selectedComponent: VectorComponent | null;
  
  // Actions
  setNodes: (nodes: Node[]) => void;
  setEdges: (edges: Edge[]) => void;
  onNodesChange: (changes: NodeChange[]) => void;
  onEdgesChange: (changes: EdgeChange[]) => void;
  onConnect: (connection: Connection) => void;
  
  addComponent: (component: VectorComponent) => void;
  updateComponent: (id: string, updates: Partial<VectorComponent>) => void;
  deleteComponent: (id: string) => void;
  selectComponent: (component: VectorComponent | null) => void;
  
  setGlobalConfig: (config: GlobalConfig) => void;
  
  // Pipeline operations
  loadPipeline: (pipeline: VectorPipeline) => void;
  exportPipeline: () => VectorPipeline;
  clearPipeline: () => void;
  
  // Utility functions
  getComponentDepth: (componentId: string) => number;
  getComponentZ: (componentId: string) => number;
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
    outputs: component.outputs
  }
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
    color: '#374151',
  },
  style: {
    strokeWidth: 2,
    stroke: '#374151',
  }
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

export const usePipelineStore = create<PipelineState>((set, get) => ({
  // Initial state
  nodes: [],
  edges: [],
  components: [],
  connections: [],
  groups: [],
  global: {},
  selectedComponent: null,

  // React Flow actions
  setNodes: (nodes) => set({ nodes }),
  setEdges: (edges) => set({ edges }),
  
  onNodesChange: (changes) => {
    const { nodes, components } = get();
    const updatedNodes = applyNodeChanges(changes, nodes);
    
    // Sync position changes back to components
    const updatedComponents = components.map(component => {
      const node = updatedNodes.find(n => n.id === component.id);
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
      type: 'smoothstep',
      markerEnd: {
        type: MarkerType.ArrowClosed,
        width: 20,
        height: 20,
        color: '#374151',
      },
      style: {
        strokeWidth: 2,
        stroke: '#374151',
      }
    } as Edge;
    
    const updatedEdges = addEdge(newEdge, edges);
    
    // Create vector connection
    const vectorConnection: VectorConnection = {
      id: newEdge.id,
      source: connection.source!,
      target: connection.target!,
      sourceHandle: connection.sourceHandle || undefined,
      targetHandle: connection.targetHandle || undefined
    };
    
    const { connections } = get();
    set({ 
      edges: updatedEdges,
      connections: [...connections, vectorConnection]
    });
  },

  // Component management
  addComponent: (component) => {
    const { components, nodes } = get();
    const newComponents = [...components, component];
    const newNodes = [...nodes, convertComponentToNode(component)];
    
    set({ 
      components: newComponents,
      nodes: newNodes
    });
  },

  updateComponent: (id, updates) => {
    const { components, nodes } = get();
    const updatedComponents = components.map(c => 
      c.id === id ? { ...c, ...updates } : c
    );
    const updatedNodes = nodes.map(n => 
      n.id === id ? { ...n, data: { ...n.data, component: { ...n.data.component, ...updates } } } : n
    );
    
    set({ 
      components: updatedComponents,
      nodes: updatedNodes
    });
  },

  deleteComponent: (id) => {
    const { components, nodes, edges, connections } = get();
    const filteredComponents = components.filter(c => c.id !== id);
    const filteredNodes = nodes.filter(n => n.id !== id);
    const filteredEdges = edges.filter(e => e.source !== id && e.target !== id);
    const filteredConnections = connections.filter(c => c.source !== id && c.target !== id);
    
    set({ 
      components: filteredComponents,
      nodes: filteredNodes,
      edges: filteredEdges,
      connections: filteredConnections,
      selectedComponent: null
    });
  },

  selectComponent: (component) => set({ selectedComponent: component }),

  setGlobalConfig: (config) => set({ global: config }),

  // Pipeline operations
  loadPipeline: (pipeline) => {
    // Create component nodes (positions are already calculated by layout algorithm)
    const componentNodes = pipeline.components.map(convertComponentToNode);
    
    // Create group nodes (positions and sizes are already calculated by layout algorithm)
    const groupNodes = pipeline.groups.map(convertGroupToNode);
    
    // Re-group components to find parent relationships
    const groupedComponents = groupComponents(pipeline.components, pipeline.groups);
    
    // Set parent-child relationships for grouped components
    const nodesWithParents = componentNodes.map(node => {
      const component = pipeline.components.find(c => c.id === node.id);
      if (component) {
        // Find which group this component belongs to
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
              y: component.position.y - (parentGroup.position?.y || 0)
            }
          };
        }
      }
      return node;
    });
    
    // Assign target handles for multiple input components
    const connectionsWithHandles = pipeline.connections.map(connection => {
      const targetComponent = pipeline.components.find(c => c.id === connection.target);
      if (targetComponent && targetComponent.inputs && targetComponent.inputs.length > 1) {
        // Find the index of this connection's source in the target's inputs array
        const inputIndex = targetComponent.inputs.findIndex(input => {
          // Handle route connections (e.g., "route_pipeline.bypass")
          if (input.includes('.')) {
            const [sourceId, sourceHandle] = input.split('.');
            return sourceId === connection.source && sourceHandle === connection.sourceHandle;
          }
          // Handle regular connections
          return input === connection.source;
        });
        
        if (inputIndex >= 0) {
          return {
            ...connection,
            targetHandle: `input-${inputIndex}`
          };
        }
      }
      return connection;
    });
    
    const edges = connectionsWithHandles.map(convertConnectionToEdge);
    const allNodes = [...groupNodes, ...nodesWithParents];
    
    console.log('=== PIPELINE STORE LOADING ===');
    console.log('Components loaded:', pipeline.components.length);
    console.log('Groups loaded:', pipeline.groups.length);
    console.log('Total React Flow nodes:', allNodes.length);
    
    set({
      components: pipeline.components,
      connections: pipeline.connections,
      groups: pipeline.groups,
      global: pipeline.global,
      nodes: allNodes,
      edges,
      selectedComponent: null
    });
  },

  exportPipeline: () => {
    const { components, connections, groups, global } = get();
    return {
      components,
      connections,
      groups,
      global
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
      selectedComponent: null
    });
  },

  getComponentDepth: (componentId: string) => {
    const { components, connections, groups } = get();
    
    // Simple BFS depth calculation
    const depths = new Map<string, number>();
    const visited = new Set<string>();
    
    // Find sources (components with no inputs)
    const sources = components.filter(comp => 
      !connections.some(conn => conn.target === comp.id)
    );
    
    // BFS to calculate depths
    const queue: { id: string; depth: number }[] = sources.map(s => ({ id: s.id, depth: 0 }));
    
    while (queue.length > 0) {
      const { id, depth } = queue.shift()!;
      
      const currentDepth = depths.get(id) || 0;
      const newDepth = Math.max(currentDepth, depth);
      
      if (visited.has(id) && depths.get(id)! >= newDepth) {
        continue;
      }
      
      visited.add(id);
      depths.set(id, newDepth);
      
      // Find all components that this one outputs to
      const outputConnections = connections.filter(conn => conn.source === id);
      for (const conn of outputConnections) {
        const targetCurrentDepth = depths.get(conn.target) || 0;
        const targetNewDepth = newDepth + 1;
        
        if (targetNewDepth > targetCurrentDepth) {
          queue.push({ id: conn.target, depth: targetNewDepth });
        }
      }
    }
    
    // Handle external pipeline links with propagation
    groups.forEach(group => {
      if (group.links) {
        group.links.forEach(link => {
          if (link.type === 'external pipeline') {
            const fromDepth = depths.get(link.from);
            if (fromDepth !== undefined) {
              const requiredToDepth = fromDepth + 1;
              const toDepth = depths.get(link.to) || 0;
              if (requiredToDepth > toDepth) {
                depths.set(link.to, requiredToDepth);
                
                // Propagate depth changes to components that depend on this one
                const propagationQueue: { id: string; depth: number }[] = [{ id: link.to, depth: requiredToDepth }];
                const propagationVisited = new Set<string>();
                
                while (propagationQueue.length > 0) {
                  const { id, depth } = propagationQueue.shift()!;
                  
                  if (propagationVisited.has(id)) continue;
                  propagationVisited.add(id);
                  
                  const outputConnections = connections.filter(conn => conn.source === id);
                  for (const conn of outputConnections) {
                    const currentTargetDepth = depths.get(conn.target) || 0;
                    const newTargetDepth = depth + 1;
                    
                    if (newTargetDepth > currentTargetDepth) {
                      depths.set(conn.target, newTargetDepth);
                      propagationQueue.push({ id: conn.target, depth: newTargetDepth });
                    }
                  }
                }
              }
            }
          }
        });
      }
    });
    
    return depths.get(componentId) || 0;
  },

  getComponentZ: (componentId: string) => {
    const { components, connections, groups } = get();
    
    // Calculate depths first (needed for z calculation)
    const depths = new Map<string, number>();
    const visited = new Set<string>();
    
    const sources = components.filter(comp => 
      !connections.some(conn => conn.target === comp.id)
    );
    
    console.log('=== DEPTH CALCULATION DEBUG ===');
    console.log('Sources found:', sources.map(s => s.name));
    console.log('Total components:', components.length);
    console.log('Total connections:', connections.length);
    
    const queue: { id: string; depth: number }[] = sources.map(s => ({ id: s.id, depth: 0 }));
    
    while (queue.length > 0) {
      const { id, depth } = queue.shift()!;
      
      const currentDepth = depths.get(id) || 0;
      const newDepth = Math.max(currentDepth, depth);
      
      if (visited.has(id) && depths.get(id)! >= newDepth) {
        continue;
      }
      
      visited.add(id);
      depths.set(id, newDepth);
      
      const outputConnections = connections.filter(conn => conn.source === id);
      for (const conn of outputConnections) {
        const targetCurrentDepth = depths.get(conn.target) || 0;
        const targetNewDepth = newDepth + 1;
        
        if (targetNewDepth > targetCurrentDepth) {
          queue.push({ id: conn.target, depth: targetNewDepth });
        }
      }
    }
    
    // Handle external pipeline links
    groups.forEach(group => {
      if (group.links) {
        group.links.forEach(link => {
          if (link.type === 'external pipeline') {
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
    
    // Calculate z-values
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
      
      const component = components.find(c => c.id === compId);
      if (!component) {
        zValues.set(compId, 0);
        return 0;
      }
      
      const componentDepth = depths.get(compId) || 0;
      const inputConnections = connections.filter(conn => conn.target === compId);
      
      if (inputConnections.length === 0) {
        zValues.set(compId, 0);
        return 0;
      }
      
      const inputZValues = inputConnections.map(conn => calculateZRecursive(conn.source));
      const maxInputZ = Math.max(...inputZValues, 0);
      
      // Check if any input has depth < (component depth - 1) - indicates skipping pipeline stages
      const hasSkippedInput = inputConnections.some(conn => {
        const inputDepth = depths.get(conn.source) || 0;
        return inputDepth < (componentDepth - 1);
      });
      
      const z = maxInputZ + (hasSkippedInput ? 1 : 0);
      
      zValues.set(compId, z);
      return z;
    };
    
    componentsByDepth.forEach(component => {
      calculateZRecursive(component.id);
    });
    
    return zValues.get(componentId) || 0;
  }
}));