import type { VectorComponent, VectorConnection, VectorGroup } from '../types/vector';
import { groupComponents } from './groupUtils';
import ELK from 'elkjs/lib/elk.bundled.js';

/**
 * Enhanced layout algorithm using ELK's hierarchical grouping
 */
export const arrangeComponentsWithGroups = async (
  components: VectorComponent[],
  connections: VectorConnection[],
  groups: VectorGroup[]
): Promise<{ components: VectorComponent[], groups: VectorGroup[] }> => {

  // Separate components by groups
  const groupedComponents = groupComponents(components, groups);
  const ungroupedComponents = components.filter(component =>
    !groups.some(group => {
      const groupComponents = groupedComponents[group.id];
      return groupComponents.some(c => c.id === component.id);
    })
  );

  // Create Core group for ungrouped components
  const coreGroup: VectorGroup = {
    id: 'core',
    name: 'Core',
    type: 'subsystem',
    match_type: '',
    match_name: '',
    description: 'Core pipeline components',
    position: { x: 0, y: 0 },
    size: { width: 400, height: 300 }
  };

  // Build ELK hierarchical graph
  const elk = new ELK();

  // Create children for each group (including core)
  const elkChildren = [];
  const allGroups = [...groups, coreGroup];

  for (const group of allGroups) {
    const groupComponents = group.id === 'core' ? ungroupedComponents : groupedComponents[group.id];
    if (groupComponents.length === 0) continue;

    // Special handling for service groups - use minimal spacing
    const isService = group.type === 'service';
    const nodeSpacing = isService ? '30' : '80';
    const layerSpacing = isService ? '80' : '150';

    // Create ELK child for this group
    const elkChild = {
      id: `group-${group.id}`,
      layoutOptions: {
        'elk.algorithm': 'layered',
        'elk.direction': isService && groupComponents.some(c => c.type === 'sink') ? 'RIGHT' : 'RIGHT',
        'elk.spacing.nodeNode': nodeSpacing,
        'elk.layered.spacing.nodeNodeBetweenLayers': layerSpacing,
        'elk.spacing.edgeNode': '20',
        'elk.spacing.edgeEdge': '15',
        'elk.padding': '[top=20,left=20,bottom=20,right=20]'
      },
      children: groupComponents.map(component => ({
        id: component.id,
        width: 200,
        height: 80
      })),
      edges: connections
        .filter(conn =>
          groupComponents.some(c => c.id === conn.source) &&
          groupComponents.some(c => c.id === conn.target)
        )
        .map(conn => ({
          id: conn.id,
          sources: [conn.source],
          targets: [conn.target]
        }))
    };

    elkChildren.push(elkChild);
  }

  // Create root ELK graph with groups as children
  const elkGraph = {
    id: 'root',
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': 'RIGHT',
      'elk.spacing.nodeNode': '100',
      'elk.layered.spacing.nodeNodeBetweenLayers': '200',
      'elk.spacing.edgeNode': '50',
      'elk.spacing.edgeEdge': '30'
    },
    children: elkChildren,
    edges: connections
      .filter(conn => {
        // Inter-group connections
        const sourceGroup = findComponentGroup(conn.source, groupedComponents, ungroupedComponents);
        const targetGroup = findComponentGroup(conn.target, groupedComponents, ungroupedComponents);
        return sourceGroup !== targetGroup;
      })
      .map(conn => ({
        id: `inter-${conn.id}`,
        sources: [`group-${findComponentGroup(conn.source, groupedComponents, ungroupedComponents)}`],
        targets: [`group-${findComponentGroup(conn.target, groupedComponents, ungroupedComponents)}`]
      }))
  };

  // Run ELK layout
  console.log('=== ELK HIERARCHICAL INPUT ===');
  console.log('Root graph:', JSON.stringify(elkGraph, null, 2));

  const layoutedGraph = await elk.layout(elkGraph);

  console.log('=== ELK HIERARCHICAL OUTPUT ===');
  console.log('Layouted graph:', JSON.stringify(layoutedGraph, null, 2));

  // Extract positioned components and groups
  const positionedComponents: VectorComponent[] = [];
  const positionedGroups: VectorGroup[] = [];

  layoutedGraph.children?.forEach(groupChild => {
    const groupId = groupChild.id.replace('group-', '');
    const originalGroup = groupId === 'core' ? coreGroup : groups.find(g => g.id === groupId);
    if (!originalGroup) return;

    // Create positioned group
    const positionedGroup: VectorGroup = {
      ...originalGroup,
      position: { x: groupChild.x || 0, y: groupChild.y || 0 },
      size: { width: groupChild.width || 400, height: groupChild.height || 300 }
    };

    if (groupId !== 'core') {
      positionedGroups.push(positionedGroup);
    }

    // Extract positioned components
    groupChild.children?.forEach(componentChild => {
      const originalComponent = components.find(c => c.id === componentChild.id);
      if (originalComponent) {
        const childNode = componentChild as Record<string, unknown>;
        positionedComponents.push({
          ...originalComponent,
          position: {
            x: (groupChild.x || 0) + (childNode.x || 0),
            y: (groupChild.y || 0) + (childNode.y || 0)
          }
        });
      }
    });
  });

  return {
    components: positionedComponents,
    groups: positionedGroups
  };
};

/**
 * Helper function to find which group a component belongs to
 */
const findComponentGroup = (
  componentId: string,
  groupedComponents: { [groupId: string]: VectorComponent[] },
  ungroupedComponents: VectorComponent[]
): string => {
  // Check if component is in any group
  for (const [groupId, components] of Object.entries(groupedComponents)) {
    if (components.some(c => c.id === componentId)) {
      return groupId;
    }
  }

  // Check if component is ungrouped
  if (ungroupedComponents.some(c => c.id === componentId)) {
    return 'core';
  }

  return 'core';
};