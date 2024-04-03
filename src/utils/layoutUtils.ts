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
      'elk.spacing.edgeEdge': '30',
    },
    children: components.map(component => ({
      id: component.id,
      width: layoutConfig.nodeWidth,
      height: layoutConfig.nodeHeight,
      labels: [{ text: component.name }],
    })),
    edges: connections.map(connection => ({
      id: connection.id,
      sources: [connection.source],
      targets: [connection.target],
    })),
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
            y: elkNode.y || 0,
          },
        };
      }

      return component;
    });
  } catch (error) {
    return components;
  }
};

const arrangeComponentsFlat = async (
  components: VectorComponent[],
  connections: VectorConnection[],
  groups: VectorGroup[],
  algorithm: string,
  config: Partial<LayoutConfig> = {}
): Promise<{ components: VectorComponent[]; groups: VectorGroup[] }> => {
  const layoutConfig = { ...defaultLayoutConfig, ...config };
  const elk = new ELK();

  const elkGraph = {
    id: 'root',
    layoutOptions: {
      'elk.algorithm': algorithm,
      'elk.direction': 'RIGHT',
      'elk.spacing.nodeNode': '100',
      'elk.spacing.edgeNode': '50',
      'elk.spacing.edgeEdge': '30',
    },
    children: components.map(component => ({
      id: component.id,
      width: layoutConfig.nodeWidth,
      height: layoutConfig.nodeHeight,
    })),
    edges: connections.map(conn => ({
      id: conn.id,
      sources: [conn.source],
      targets: [conn.target],
    })),
  };

  try {
    const layoutedGraph = await elk.layout(elkGraph);

    const positionedComponents = components.map(component => {
      const elkNode = layoutedGraph.children?.find(child => child.id === component.id);
      if (elkNode && 'x' in elkNode && 'y' in elkNode) {
        return {
          ...component,
          position: {
            x: ((elkNode as Record<string, unknown>).x as number) || 0,
            y: ((elkNode as Record<string, unknown>).y as number) || 0,
          },
        };
      }
      return component;
    });

    const groupedComponents = groupComponents(components, groups);
    const ungroupedComponents = components.filter(
      component =>
        !groups.some(group => {
          const groupComps = groupedComponents[group.id];
          return groupComps.some(c => c.id === component.id);
        })
    );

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
        size: { width: maxX - minX, height: maxY - minY },
      };
    });

    if (ungroupedComponents.length > 0) {
      const ungroupedPositions = ungroupedComponents
        .map(comp => positionedComponents.find(pc => pc.id === comp.id)?.position)
        .filter(pos => pos !== undefined);

      if (ungroupedPositions.length > 0) {
        const minX = Math.min(...ungroupedPositions.map(pos => pos!.x)) - 50;
        const minY = Math.min(...ungroupedPositions.map(pos => pos!.y)) - 50;
        const maxX =
          Math.max(...ungroupedPositions.map(pos => pos!.x + layoutConfig.nodeWidth)) + 50;
        const maxY =
          Math.max(...ungroupedPositions.map(pos => pos!.y + layoutConfig.nodeHeight)) + 50;

        const globalGroup = {
          id: 'Global',
          name: 'Global',
          type: 'subsystem' as const,
          match_type: '',
          match_name: '',
          description: 'Global pipeline components',
          position: { x: minX, y: minY },
          size: { width: maxX - minX, height: maxY - minY },
        };

        positionedGroups.push(globalGroup);
      }
    }

    return {
      components: positionedComponents,
      groups: positionedGroups,
    };
  } catch (error) {
    return { components, groups };
  }
};

export const arrangeComponentsWithGroupsAndAlgorithm = async (
  components: VectorComponent[],
  connections: VectorConnection[],
  groups: VectorGroup[],
  algorithm: string = 'layered',
  config: Partial<LayoutConfig> = {}
): Promise<{ components: VectorComponent[]; groups: VectorGroup[] }> => {
  const layoutConfig = { ...defaultLayoutConfig, ...config };

  if (components.length === 0) {
    return { components, groups };
  }

  if (groups.length === 0) {
    const arrangedComponents = await arrangeComponentsWithAlgorithm(
      components,
      connections,
      algorithm,
      config
    );
    return { components: arrangedComponents, groups };
  }

  if (algorithm === 'force' || algorithm === 'stress') {
    return arrangeComponentsFlat(components, connections, groups, algorithm, config);
  }

  const groupedComponents = groupComponents(components, groups);
  const ungroupedComponents = components.filter(
    component =>
      !groups.some(group => {
        const groupComps = groupedComponents[group.id];
        return groupComps.some(c => c.id === component.id);
      })
  );

  const globalGroup: VectorGroup = {
    id: 'Global',
    name: 'Global',
    type: 'subsystem',
    match_type: '',
    match_name: '',
    description: 'Global pipeline components',
    position: { x: 0, y: 0 },
    size: { width: 400, height: 300 },
  };

  const elk = new ELK();

  const elkChildren = [];
  const allGroups = ungroupedComponents.length > 0 ? [...groups, globalGroup] : groups;

  for (const group of allGroups) {
    const groupComps = group.id === 'Global' ? ungroupedComponents : groupedComponents[group.id];
    if (groupComps.length === 0) continue;

    const isService = group.type === 'service';
    const nodeSpacing = isService ? '30' : '80';
    const layerSpacing = isService ? '80' : '150';

    const elkChild = {
      id: `group-${group.id}`,
      layoutOptions: {
        'elk.algorithm': algorithm,
        'elk.direction': 'RIGHT',
        'elk.spacing.nodeNode': nodeSpacing,
        'elk.layered.spacing.nodeNodeBetweenLayers': layerSpacing,
        'elk.spacing.edgeNode': '20',
        'elk.spacing.edgeEdge': '15',
        'elk.padding': '[top=50,left=50,bottom=50,right=50]',
      },
      children: groupComps.map(component => ({
        id: component.id,
        width: layoutConfig.nodeWidth,
        height: layoutConfig.nodeHeight,
      })),
      edges: connections
        .filter(
          conn =>
            groupComps.some(c => c.id === conn.source) && groupComps.some(c => c.id === conn.target)
        )
        .map(conn => ({
          id: conn.id,
          sources: [conn.source],
          targets: [conn.target],
        })),
    };

    elkChildren.push(elkChild);
  }

  const elkGraph = {
    id: 'root',
    layoutOptions: {
      'elk.algorithm': algorithm,
      'elk.direction': 'RIGHT',
      'elk.spacing.nodeNode': '200',
      'elk.layered.spacing.nodeNodeBetweenLayers': '300',
      'elk.spacing.edgeNode': '50',
      'elk.spacing.edgeEdge': '30',
    },
    children: elkChildren,
    edges: connections
      .filter(conn => {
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
        }

        return isCrossGroup;
      })
      .map(conn => ({
        id: conn.id,
        sources: [conn.source],
        targets: [conn.target],
      })),
  };

  try {
    const layoutedGraph = await elk.layout(elkGraph);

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

      elkChild.children?.forEach(elkNode => {
        const component = groupComps.find(c => c.id === elkNode.id);
        if (component && 'x' in elkNode && 'y' in elkNode) {
          positionedComponents.push({
            ...component,
            position: {
              x: groupX + (((elkNode as Record<string, unknown>).x as number) || 0),
              y: groupY + (((elkNode as Record<string, unknown>).y as number) || 0),
            },
          });
        }
      });

      if (group.id !== 'Global') {
        positionedGroups.push({
          ...group,
          position: { x: groupX, y: groupY },
          size: { width: groupWidth, height: groupHeight },
        });
      }
    });

    const positionedComponentIds = new Set(positionedComponents.map(c => c.id));
    const missingComponents = components.filter(c => !positionedComponentIds.has(c.id));

    if (missingComponents.length > 0) {
      positionedComponents.push(...missingComponents);
    }

    return {
      components: positionedComponents,
      groups: positionedGroups,
    };
  } catch (error) {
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

  const elk = new ELK();

  const validNodeIds = new Set(components.map(c => c.id));

  const validConnections = connections.filter(conn => {
    const sourceId = conn.source;
    const targetId = conn.target;

    const sourceExists = validNodeIds.has(sourceId);
    const targetExists = validNodeIds.has(targetId);

    if (!sourceExists || !targetExists) {
      return false;
    }
    return true;
  });

  const elkGraph = {
    id: 'root',
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': 'RIGHT',
      'elk.spacing.nodeNode': layoutConfig.verticalSpacing.toString(),
      'elk.layered.spacing.nodeNodeBetweenLayers': layoutConfig.layerSpacing.toString(),
      'elk.spacing.edgeNode': '50',
      'elk.spacing.edgeEdge': '30',
    },
    children: components.map(component => ({
      id: component.id,
      width: layoutConfig.nodeWidth,
      height: layoutConfig.nodeHeight,
    })),
    edges: validConnections.map(conn => ({
      id: conn.id,
      sources: [conn.source],
      targets: [conn.target],
    })),
  };

  try {
    const layoutedGraph = await elk.layout(elkGraph);
    const positionedComponents = components.map(component => {
      const elkNode = layoutedGraph.children?.find(child => child.id === component.id);
      const originalPos = component.position;
      const newPos = {
        x: elkNode?.x ?? originalPos.x,
        y: elkNode?.y ?? originalPos.y,
      };

      return {
        ...component,
        position: newPos,
      };
    });

    return positionedComponents;
  } catch (error) {
    return arrangeComponentsSimple(components, config);
  }
};

export const arrangeComponentsSimple = (
  components: VectorComponent[],
  config: Partial<LayoutConfig> = {}
): VectorComponent[] => {
  const layoutConfig = { ...defaultLayoutConfig, ...config };

  const sources = components.filter(c => c.type === 'source');
  const transforms = components.filter(c => c.type === 'transform');
  const sinks = components.filter(c => c.type === 'sink');

  const positionedComponents: VectorComponent[] = [];

  sources.forEach((component, index) => {
    positionedComponents.push({
      ...component,
      position: {
        x: 0,
        y: index * (layoutConfig.nodeHeight + layoutConfig.verticalSpacing),
      },
    });
  });

  transforms.forEach((component, index) => {
    positionedComponents.push({
      ...component,
      position: {
        x: layoutConfig.layerSpacing,
        y: index * (layoutConfig.nodeHeight + layoutConfig.verticalSpacing),
      },
    });
  });

  sinks.forEach((component, index) => {
    positionedComponents.push({
      ...component,
      position: {
        x: layoutConfig.layerSpacing * 2,
        y: index * (layoutConfig.nodeHeight + layoutConfig.verticalSpacing),
      },
    });
  });

  return positionedComponents;
};
