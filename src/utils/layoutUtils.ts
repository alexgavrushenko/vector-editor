import type { VectorComponent, VectorConnection } from '../types/vector';
import ELK from 'elkjs/lib/elk.bundled.js';

interface LayoutConfig {
  nodeWidth: number;
  nodeHeight: number;
  horizontalSpacing: number;
  verticalSpacing: number;
  layerSpacing: number;
}

const defaultLayoutConfig: LayoutConfig = {
  nodeWidth: 200,
  nodeHeight: 80,
  horizontalSpacing: 75,
  verticalSpacing: 150,
  layerSpacing: 175,
};


export const arrangeComponents = async (
  components: VectorComponent[],
  connections: VectorConnection[],
  config: Partial<LayoutConfig> = {}
): Promise<VectorComponent[]> => {
  const layoutConfig = { ...defaultLayoutConfig, ...config };
  
  if (components.length === 0) {
    return components;
  }
  
  // Create ELK instance
  const elk = new ELK();

  // Create a set of valid node IDs
  const validNodeIds = new Set(components.map(c => c.id));
  
  // Filter out edges that reference non-existent nodes
  const validConnections = connections.filter(conn => {
    const sourceId = conn.source;
    const targetId = conn.target;
    
    const sourceExists = validNodeIds.has(sourceId);
    const targetExists = validNodeIds.has(targetId);
    
    if (!sourceExists || !targetExists) {
      console.warn(`Filtering out invalid connection: ${conn.source}${conn.sourceHandle ? '.' + conn.sourceHandle : ''} -> ${conn.target} (source exists: ${sourceExists}, target exists: ${targetExists})`);
      return false;
    }
    return true;
  });

  // Convert Vector components and connections to ELK format with proper spacing
  const elkGraph = {
    id: 'root',
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': 'RIGHT',
      'elk.spacing.nodeNode': layoutConfig.verticalSpacing.toString(),
      'elk.layered.spacing.nodeNodeBetweenLayers': layoutConfig.layerSpacing.toString(),
      'elk.spacing.edgeNode': '50',
      'elk.spacing.edgeEdge': '30'
    },
    children: components.map(component => ({
      id: component.id,
      width: layoutConfig.nodeWidth,
      height: layoutConfig.nodeHeight
    })),
    edges: validConnections.map(conn => ({
      id: conn.id,
      sources: [conn.source],
      targets: [conn.target]
    }))
  };
  
  try {
    console.log('=== ELK INPUT ===');
    console.log('Nodes:', elkGraph.children.map(n => ({ id: n.id, w: n.width, h: n.height })));
    console.log('Edges:', elkGraph.edges.map(e => ({ id: e.id, from: e.sources[0], to: e.targets[0] })));
    
    // Calculate layout using ELK
    const layoutedGraph = await elk.layout(elkGraph);
    
    console.log('=== ELK OUTPUT ===');
    console.log('Layouted nodes:', layoutedGraph.children?.map(n => ({ 
      id: n.id, 
      x: n.x, 
      y: n.y, 
      w: n.width, 
      h: n.height 
    })));
    
    // Convert ELK positions back to Vector components
    const positionedComponents = components.map(component => {
      const elkNode = layoutedGraph.children?.find(child => child.id === component.id);
      const originalPos = component.position;
      const newPos = {
        x: elkNode?.x ?? originalPos.x,
        y: elkNode?.y ?? originalPos.y
      };
      
      console.log(`Component ${component.id}: ${originalPos.x},${originalPos.y} -> ${newPos.x},${newPos.y}`);
      
      return {
        ...component,
        position: newPos
      };
    });
    
    return positionedComponents;
  } catch (error) {
    console.error('ELK layout failed, falling back to simple layout:', error);
    return arrangeComponentsSimple(components, config);
  }
};


// Alternative simple layout for when there are no connections
export const arrangeComponentsSimple = (
  components: VectorComponent[],
  config: Partial<LayoutConfig> = {}
): VectorComponent[] => {
  const layoutConfig = { ...defaultLayoutConfig, ...config };
  
  const sources = components.filter(c => c.type === 'source');
  const transforms = components.filter(c => c.type === 'transform');
  const sinks = components.filter(c => c.type === 'sink');
  
  const positionedComponents: VectorComponent[] = [];
  
  // Position sources in first column
  sources.forEach((component, index) => {
    positionedComponents.push({
      ...component,
      position: {
        x: 0,
        y: index * (layoutConfig.nodeHeight + layoutConfig.verticalSpacing)
      }
    });
  });
  
  // Position transforms in second column
  transforms.forEach((component, index) => {
    positionedComponents.push({
      ...component,
      position: {
        x: layoutConfig.layerSpacing,
        y: index * (layoutConfig.nodeHeight + layoutConfig.verticalSpacing)
      }
    });
  });
  
  // Position sinks in third column
  sinks.forEach((component, index) => {
    positionedComponents.push({
      ...component,
      position: {
        x: layoutConfig.layerSpacing * 2,
        y: index * (layoutConfig.nodeHeight + layoutConfig.verticalSpacing)
      }
    });
  });
  
  return positionedComponents;
};