import type { VectorComponent, VectorConnection, VectorGroup } from '../types/vector';
import ELK from 'elkjs/lib/elk.bundled.js';
import { groupComponents } from './groupUtils';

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


export const arrangeComponentsWithAlgorithm = async (
  components: VectorComponent[],
  connections: VectorConnection[],
  algorithm: string = 'layered',
  config: Partial<LayoutConfig> = {}
): Promise<VectorComponent[]> => {
  const layoutConfig = { ...defaultLayoutConfig, ...config };
  
  if (components.length === 0) {
    return components;
  }

  const elk = new ELK();

  const elkGraph = {
    id: 'root',
    layoutOptions: {
      'elk.algorithm': algorithm,
      'elk.direction': 'RIGHT',
      'elk.spacing.nodeNode': layoutConfig.verticalSpacing.toString(),
      'elk.layered.spacing.nodeNodeBetweenLayers': layoutConfig.layerSpacing.toString(),
      'elk.spacing.edgeNode': '50',
      'elk.spacing.edgeEdge': '30'
    },
    children: components.map(component => ({
      id: component.id,
      width: layoutConfig.nodeWidth,
      height: layoutConfig.nodeHeight,
      labels: [{ text: component.name }]
    })),
    edges: connections.map(connection => ({
      id: connection.id,
      sources: [connection.source],
      targets: [connection.target]
    }))
  };

  try {
    const layoutedGraph = await elk.layout(elkGraph);
    
    return components.map(component => {
      const elkNode = layoutedGraph.children?.find(child => child.id === component.id);
      
      if (elkNode) {
        return {
          ...component,
          position: {
            x: elkNode.x || 0,
            y: elkNode.y || 0
          }
        };
      }
      
      return component;
    });
  } catch (error) {
    console.error('ELK layout failed:', error);
    return components;
  }
};

const arrangeComponentsFlat = async (
  components: VectorComponent[],
  connections: VectorConnection[],
  groups: VectorGroup[],
  algorithm: string,
  config: Partial<LayoutConfig> = {}
): Promise<{ components: VectorComponent[], groups: VectorGroup[] }> => {
  const layoutConfig = { ...defaultLayoutConfig, ...config };
  const elk = new ELK();

  // Create flat ELK graph with all components at the top level
  const elkGraph = {
    id: 'root',
    layoutOptions: {
      'elk.algorithm': algorithm,
      'elk.direction': 'RIGHT',
      'elk.spacing.nodeNode': '100',
      'elk.spacing.edgeNode': '50',
      'elk.spacing.edgeEdge': '30'
    },
    children: components.map(component => ({
      id: component.id,
      width: layoutConfig.nodeWidth,
      height: layoutConfig.nodeHeight
    })),
    edges: connections.map(conn => ({
      id: conn.id,
      sources: [conn.source],
      targets: [conn.target]
    }))
  };

  try {
    console.log('=== FLAT ELK LAYOUT ===');
    console.log('Algorithm:', algorithm);
    console.log('Components:', components.length);
    console.log('Connections:', connections.length);

    const layoutedGraph = await elk.layout(elkGraph);
    
    // Position components based on ELK results
    const positionedComponents = components.map(component => {
      const elkNode = layoutedGraph.children?.find(child => child.id === component.id);
      if (elkNode && 'x' in elkNode && 'y' in elkNode) {
        return {
          ...component,
          position: {
            x: (elkNode as any).x || 0,
            y: (elkNode as any).y || 0
          }
        };
      }
      return component;
    });

    // Group components to identify ungrouped ones
    const groupedComponents = groupComponents(components, groups);
    const ungroupedComponents = components.filter(component => 
      !groups.some(group => {
        const groupComps = groupedComponents[group.id];
        return groupComps.some(c => c.id === component.id);
      })
    );

    // Calculate group positions based on their components
    const positionedGroups = groups.map(group => {
      const groupComps = groupedComponents[group.id];
      
      if (groupComps.length === 0) return group;

      const groupPositions = groupComps
        .map(comp => positionedComponents.find(pc => pc.id === comp.id)?.position)
        .filter(pos => pos !== undefined);

      if (groupPositions.length === 0) return group;

      const minX = Math.min(...groupPositions.map(pos => pos!.x)) - 50;
      const minY = Math.min(...groupPositions.map(pos => pos!.y)) - 50;
      const maxX = Math.max(...groupPositions.map(pos => pos!.x + layoutConfig.nodeWidth)) + 50;
      const maxY = Math.max(...groupPositions.map(pos => pos!.y + layoutConfig.nodeHeight)) + 50;

      return {
        ...group,
        position: { x: minX, y: minY },
        size: { width: maxX - minX, height: maxY - minY }
      };
    });

    // Create Global group for ungrouped components if any exist
    if (ungroupedComponents.length > 0) {
      const ungroupedPositions = ungroupedComponents
        .map(comp => positionedComponents.find(pc => pc.id === comp.id)?.position)
        .filter(pos => pos !== undefined);

      if (ungroupedPositions.length > 0) {
        const minX = Math.min(...ungroupedPositions.map(pos => pos!.x)) - 50;
        const minY = Math.min(...ungroupedPositions.map(pos => pos!.y)) - 50;
        const maxX = Math.max(...ungroupedPositions.map(pos => pos!.x + layoutConfig.nodeWidth)) + 50;
        const maxY = Math.max(...ungroupedPositions.map(pos => pos!.y + layoutConfig.nodeHeight)) + 50;

        const globalGroup = {
          id: 'Global',
          name: 'Global',
          type: 'subsystem' as const,
          match_type: '',
          match_name: '',
          description: 'Global pipeline components',
          position: { x: minX, y: minY },
          size: { width: maxX - minX, height: maxY - minY }
        };

        positionedGroups.push(globalGroup);
      }
    }

    console.log('Flat layout result:', {
      totalComponents: positionedComponents.length,
      totalGroups: positionedGroups.length
    });

    return {
      components: positionedComponents,
      groups: positionedGroups
    };
  } catch (error) {
    console.error('Flat ELK layout failed:', error);
    return { components, groups };
  }
};

export const arrangeComponentsWithGroupsAndAlgorithm = async (
  components: VectorComponent[],
  connections: VectorConnection[],
  groups: VectorGroup[],
  algorithm: string = 'layered',
  config: Partial<LayoutConfig> = {}
): Promise<{ components: VectorComponent[], groups: VectorGroup[] }> => {
  const layoutConfig = { ...defaultLayoutConfig, ...config };
  
  if (components.length === 0) {
    return { components, groups };
  }

  if (groups.length === 0) {
    // No groups - use standard ELK layout
    const arrangedComponents = await arrangeComponentsWithAlgorithm(components, connections, algorithm, config);
    return { components: arrangedComponents, groups };
  }

  // For non-hierarchical algorithms like force and stress, use flat layout with group constraints
  if (algorithm === 'force' || algorithm === 'stress') {
    return arrangeComponentsFlat(components, connections, groups, algorithm, config);
  }

  // Group components for hierarchical layout
  const groupedComponents = groupComponents(components, groups);
  const ungroupedComponents = components.filter(component => 
    !groups.some(group => {
      const groupComps = groupedComponents[group.id];
      return groupComps.some(c => c.id === component.id);
    })
  );

  // Create Global group for ungrouped components
  const globalGroup: VectorGroup = {
    id: 'Global',
    name: 'Global',
    type: 'subsystem',
    match_type: '',
    match_name: '',
    description: 'Global pipeline components',
    position: { x: 0, y: 0 },
    size: { width: 400, height: 300 }
  };

  // Build ELK hierarchical graph
  const elk = new ELK();
  
  // Create children for each group (including global)
  const elkChildren = [];
  const allGroups = ungroupedComponents.length > 0 ? [...groups, globalGroup] : groups;
  
  for (const group of allGroups) {
    const groupComps = group.id === 'Global' ? ungroupedComponents : groupedComponents[group.id];
    if (groupComps.length === 0) continue;

    // Special handling for service groups - use minimal spacing
    const isService = group.type === 'service';
    const nodeSpacing = isService ? '30' : '80';
    const layerSpacing = isService ? '80' : '150';

    // Create ELK child for this group
    const elkChild = {
      id: `group-${group.id}`,
      layoutOptions: {
        'elk.algorithm': algorithm,
        'elk.direction': 'RIGHT',
        'elk.spacing.nodeNode': nodeSpacing,
        'elk.layered.spacing.nodeNodeBetweenLayers': layerSpacing,
        'elk.spacing.edgeNode': '20',
        'elk.spacing.edgeEdge': '15',
        'elk.padding': '[top=50,left=50,bottom=50,right=50]'
      },
      children: groupComps.map(component => ({
        id: component.id,
        width: layoutConfig.nodeWidth,
        height: layoutConfig.nodeHeight
      })),
      edges: connections
        .filter(conn => 
          groupComps.some(c => c.id === conn.source) && 
          groupComps.some(c => c.id === conn.target)
        )
        .map(conn => ({
          id: conn.id,
          sources: [conn.source],
          targets: [conn.target]
        }))
    };

    elkChildren.push(elkChild);
  }

  // Root layout
  const elkGraph = {
    id: 'root',
    layoutOptions: {
      'elk.algorithm': algorithm,
      'elk.direction': 'RIGHT',
      'elk.spacing.nodeNode': '200',
      'elk.layered.spacing.nodeNodeBetweenLayers': '300',
      'elk.spacing.edgeNode': '50',
      'elk.spacing.edgeEdge': '30'
    },
    children: elkChildren,
    edges: connections
      .filter(conn => {
        // Include all cross-group edges with proper component references
        const sourceGroup = allGroups.find(g => {
          const groupComps = g.id === 'Global' ? ungroupedComponents : groupedComponents[g.id];
          return groupComps.some(c => c.id === conn.source);
        });
        const targetGroup = allGroups.find(g => {
          const groupComps = g.id === 'Global' ? ungroupedComponents : groupedComponents[g.id];
          return groupComps.some(c => c.id === conn.target);
        });
        const isCrossGroup = sourceGroup && targetGroup && sourceGroup.id !== targetGroup.id;
        
        if (isCrossGroup) {
          console.log(`Cross-group connection: ${conn.source} (${sourceGroup.name}) -> ${conn.target} (${targetGroup.name})`);
        }
        
        return isCrossGroup;
      })
      .map(conn => ({
        id: conn.id,
        sources: [conn.source],
        targets: [conn.target]
      }))
  };

  try {
    const layoutedGraph = await elk.layout(elkGraph);
    
    // Extract positioned components
    const positionedComponents: VectorComponent[] = [];
    const positionedGroups: VectorGroup[] = [];

    layoutedGraph.children?.forEach(elkChild => {
      const groupId = elkChild.id?.replace('group-', '') || '';
      const group = allGroups.find(g => g.id === groupId);
      if (!group) return;

      const groupComps = group.id === 'Global' ? ungroupedComponents : groupedComponents[group.id];
      const groupX = elkChild.x || 0;
      const groupY = elkChild.y || 0;
      const groupWidth = elkChild.width || 400;
      const groupHeight = elkChild.height || 300;

      // Position components within the group
      elkChild.children?.forEach(elkNode => {
        const component = groupComps.find(c => c.id === elkNode.id);
        if (component && 'x' in elkNode && 'y' in elkNode) {
          positionedComponents.push({
            ...component,
            position: {
              x: groupX + ((elkNode as any).x || 0),
              y: groupY + ((elkNode as any).y || 0)
            }
          });
        }
      });

      // Position the group
      if (group.id !== 'Global') {
        positionedGroups.push({
          ...group,
          position: { x: groupX, y: groupY },
          size: { width: groupWidth, height: groupHeight }
        });
      }
    });

    // Ensure all components are included (fallback for any missed by ELK)
    const positionedComponentIds = new Set(positionedComponents.map(c => c.id));
    const missingComponents = components.filter(c => !positionedComponentIds.has(c.id));
    
    if (missingComponents.length > 0) {
      console.warn('ELK layout missed some components, adding with original positions:', missingComponents.map(c => c.name));
      positionedComponents.push(...missingComponents);
    }

    console.log('ELK layout result:', {
      totalComponents: positionedComponents.length,
      totalGroups: positionedGroups.length,
      components: positionedComponents.map(c => ({ name: c.name, pos: c.position }))
    });

    return {
      components: positionedComponents,
      groups: positionedGroups
    };
  } catch (error) {
    console.error('ELK group layout failed:', error);
    return { components, groups };
  }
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