import type { VectorComponent, VectorConnection, VectorGroup } from '../types/vector';
import { groupComponents } from './groupUtils';

interface LayoutNode {
  component: VectorComponent;
  localDepth: number;  // Depth within group (group-local)
  globalDepth: number; // Global depth for cross-group positioning
  z: number;           // Z-index within group
}

/**
 * Calculate global depths first for cross-group relationships
 */
const calculateGlobalDepths = (
  components: VectorComponent[],
  connections: VectorConnection[],
  groups: VectorGroup[] = []
): Map<string, number> => {
  const globalDepths = new Map<string, number>();
  const visited = new Set<string>();

  // Create additional connections from group links
  const groupLinkConnections: VectorConnection[] = [];
  for (const group of groups) {
    if (group.links) {
      for (const link of group.links) {
        groupLinkConnections.push({
          id: `group-link-${link.from}-${link.to}`,
          source: link.from,
          target: link.to,
          sourceHandle: 'output',
          targetHandle: 'input'
        });
        console.log(`Global depth: Added group link ${link.from} -> ${link.to}`);
      }
    }
  }

  // Combine regular connections with group links
  const allConnections = [...connections, ...groupLinkConnections];

  // Find sources (components with no inputs from either regular connections or group links)
  const sources = components.filter(comp =>
    !allConnections.some(conn => conn.target === comp.id)
  );

  console.log('=== GLOBAL DEPTH CALCULATION ===');
  console.log('Sources found:', sources.map(s => s.name));

  // BFS to calculate global depths
  const queue: { id: string; depth: number }[] = sources.map(s => ({ id: s.id, depth: 0 }));

  while (queue.length > 0) {
    const { id, depth } = queue.shift()!;

    const currentDepth = globalDepths.get(id) || 0;
    const newDepth = Math.max(currentDepth, depth);

    if (visited.has(id) && globalDepths.get(id)! >= newDepth) {
      continue;
    }

    visited.add(id);
    globalDepths.set(id, newDepth);
    console.log(`Global depth: ${id} = ${newDepth}`);

    // Find all components that this one outputs to
    const outputConnections = allConnections.filter(conn => conn.source === id);
    for (const conn of outputConnections) {
      const targetCurrentDepth = globalDepths.get(conn.target) || 0;
      const targetNewDepth = newDepth + 1;

      if (targetNewDepth > targetCurrentDepth) {
        queue.push({ id: conn.target, depth: targetNewDepth });
      }
    }
  }

  // Handle any unconnected components
  components.forEach(comp => {
    if (!globalDepths.has(comp.id)) {
      globalDepths.set(comp.id, 0);
    }
  });

  // Process group links (external pipeline links) - TODO: Re-implement with proper types
  // This is temporarily disabled to fix the immediate error
  // External pipeline links will be handled by group depth calculation instead

  console.log('Global depths calculated:', Array.from(globalDepths.entries()));
  return globalDepths;
};

/**
 * Calculate group depths based on minimum external input depth + 1
 */
const calculateGroupDepths = (
  _components: VectorComponent[],
  connections: VectorConnection[],
  groups: VectorGroup[],
  globalDepths: Map<string, number>,
  groupedComponents: { [groupId: string]: VectorComponent[] }
): Map<string, number> => {
  const groupDepths = new Map<string, number>();

  console.log('=== GROUP DEPTH CALCULATION ===');

  for (const group of groups) {
    const groupComps = groupedComponents[group.id] || [];
    if (groupComps.length === 0) continue;

    // Find external inputs to this group
    const groupComponentIds = new Set(groupComps.map(c => c.id));
    const externalInputs = connections.filter(conn => 
      !groupComponentIds.has(conn.source) && groupComponentIds.has(conn.target)
    );
    
    // Also check for external pipeline links in group definition
    let hasExternalPipelineLinks = false;
    if (group.links) {
      for (const link of group.links) {
        if (link.type === 'external pipeline') {
          hasExternalPipelineLinks = true;
          // Find the 'from' component depth and ensure 'to' component is at from+1
          const fromDepth = globalDepths.get(link.from) || 0;
          const toComponent = groupComps.find(c => c.id === link.to);
          if (toComponent) {
            const requiredGroupDepth = fromDepth + 1;
            console.log(`External pipeline link: ${link.from}(${fromDepth}) -> ${link.to}, requiring group depth ${requiredGroupDepth}`);
            // This will influence the final group depth calculation
          }
        }
      }
    }

    if (externalInputs.length === 0 && !hasExternalPipelineLinks) {
      // No external inputs - this is a source group
      groupDepths.set(group.id, 0);
      console.log(`Group ${group.name}: depth=0 (source group)`);
    } else {
      // Find minimum depth of external input sources + 1
      let minExternalDepth = 0;
      
      if (externalInputs.length > 0) {
        const externalSourceDepths = externalInputs.map(conn => globalDepths.get(conn.source) || 0);
        minExternalDepth = Math.min(...externalSourceDepths);
      }
      
      // Also consider external pipeline links
      if (group.links) {
        for (const link of group.links) {
          if (link.type === 'external pipeline') {
            const fromDepth = globalDepths.get(link.from) || 0;
            minExternalDepth = Math.max(minExternalDepth, fromDepth);
          }
        }
      }
      
      const groupDepth = minExternalDepth + 1;
      
      groupDepths.set(group.id, groupDepth);
      console.log(`Group ${group.name}: depth=${groupDepth} (min external input: ${minExternalDepth})`);
      console.log(`  External inputs:`, externalInputs.map(conn => `${conn.source}(${globalDepths.get(conn.source)})->${conn.target}`));
    }
  }

  return groupDepths;
};

/**
 * Calculate local depths within each group
 */
const calculateLocalDepths = (
  _components: VectorComponent[],
  connections: VectorConnection[],
  groups: VectorGroup[],
  groupedComponents: { [groupId: string]: VectorComponent[] }
): Map<string, number> => {
  const localDepths = new Map<string, number>();

  console.log('=== LOCAL DEPTH CALCULATION ===');

  // Process each group separately
  for (const group of groups) {
    const groupComps = groupedComponents[group.id] || [];
    if (groupComps.length === 0) continue;

    console.log(`Processing group ${group.name} with ${groupComps.length} components`);

    // Find internal connections within this group
    const groupComponentIds = new Set(groupComps.map(c => c.id));
    const internalConnections = connections.filter(conn => 
      groupComponentIds.has(conn.source) && groupComponentIds.has(conn.target)
    );
    
    // Add group internal links as additional connections
    // But exclude "external pipeline" links as they represent connections outside Vector
    const groupInternalLinks: VectorConnection[] = [];
    if (group.links) {
      for (const link of group.links) {
        // Only process truly internal links (both components in group AND not external pipeline)
        if (groupComponentIds.has(link.from) && 
            groupComponentIds.has(link.to) && 
            link.type !== 'external pipeline') {
          groupInternalLinks.push({
            id: `group-link-${link.from}-${link.to}`,
            source: link.from,
            target: link.to,
            sourceHandle: 'output',
            targetHandle: 'input'
          });
          console.log(`  Added group internal link: ${link.from} -> ${link.to} (type: ${link.type})`);
        } else if (link.type === 'external pipeline') {
          console.log(`  Skipping external pipeline link: ${link.from} -> ${link.to} (handled at global level)`);
        }
      }
    }
    
    // Combine regular connections with group internal links
    const allInternalConnections = [...internalConnections, ...groupInternalLinks];

    // Find group sources (components with no internal inputs)
    const groupSources = groupComps.filter(comp => 
      !allInternalConnections.some(conn => conn.target === comp.id)
    );

    console.log(`  Group sources:`, groupSources.map(s => s.name));

    // BFS within group to calculate local depths
    const visited = new Set<string>();
    const queue: { id: string; depth: number }[] = groupSources.map(s => ({ id: s.id, depth: 0 }));

    while (queue.length > 0) {
      const { id, depth } = queue.shift()!;

      const currentDepth = localDepths.get(id) || 0;
      const newDepth = Math.max(currentDepth, depth);

      if (visited.has(id) && localDepths.get(id)! >= newDepth) {
        continue;
      }

      visited.add(id);
      localDepths.set(id, newDepth);
      console.log(`  Local depth: ${id} = ${newDepth}`);

      // Find internal outputs from this component
      const internalOutputs = allInternalConnections.filter(conn => conn.source === id);
      for (const conn of internalOutputs) {
        const targetCurrentDepth = localDepths.get(conn.target) || 0;
        const targetNewDepth = newDepth + 1;

        if (targetNewDepth > targetCurrentDepth) {
          queue.push({ id: conn.target, depth: targetNewDepth });
        }
      }
    }

    // Handle any unconnected components within group
    groupComps.forEach(comp => {
      if (!localDepths.has(comp.id)) {
        localDepths.set(comp.id, 0);
        console.log(`  Local depth: ${comp.id} = 0 (unconnected)`);
      }
    });
  }

  return localDepths;
};

/**
 * Calculate z-index for vertical positioning within groups
 * New rule: if multiple components have same local depth within group, increment z
 */
const calculateZ = (
  components: VectorComponent[],
  _connections: VectorConnection[],
  localDepths: Map<string, number>,
  groups: VectorGroup[],
  groupedComponents: { [groupId: string]: VectorComponent[] }
): Map<string, number> => {
  const zValues = new Map<string, number>();

  console.log('=== Z-INDEX CALCULATION ===');

  // Process each group separately
  for (const group of groups) {
    const groupComps = groupedComponents[group.id] || [];
    if (groupComps.length === 0) continue;

    console.log(`Processing Z for group ${group.name}`);

      // Group components by their local depth within the group
    const depthGroups = new Map<number, VectorComponent[]>();
    groupComps.forEach(comp => {
      const localDepth = localDepths.get(comp.id) || 0;
      if (!depthGroups.has(localDepth)) {
        depthGroups.set(localDepth, []);
      }
      depthGroups.get(localDepth)!.push(comp);
    });

    console.log(`  Depth groups:`, Array.from(depthGroups.entries()).map(([localDepth, comps]) => 
      `depth ${localDepth}: [${comps.map(c => c.name).join(', ')}]`
    ));

    // Calculate z for each depth group
    depthGroups.forEach((comps, depth) => {
      if (comps.length === 1) {
        // Single component at this depth - z = 0
        zValues.set(comps[0].id, 0);
        console.log(`  ${comps[0].name}: z=0 (single at depth ${depth})`);
      } else {
        // Multiple components at same depth - assign incrementing z values
        // Sort by some deterministic order (e.g., name)
        const sortedComps = comps.sort((a, b) => a.name.localeCompare(b.name));
        sortedComps.forEach((comp, index) => {
          zValues.set(comp.id, index);
          console.log(`  ${comp.name}: z=${index} (${index + 1}/${comps.length} at depth ${depth})`);
        });
      }
    });
  }

  // Handle ungrouped components
  const ungroupedComponents = components.filter(component =>
    !groups.some(group => {
      const groupComps = groupedComponents[group.id];
      return groupComps && groupComps.some(c => c.id === component.id);
    })
  );

  if (ungroupedComponents.length > 0) {
    console.log('Processing Z for ungrouped components');
    // Group by local depth
    const depthGroups = new Map<number, VectorComponent[]>();
    ungroupedComponents.forEach(comp => {
      const localDepth = localDepths.get(comp.id) || 0;
      if (!depthGroups.has(localDepth)) {
        depthGroups.set(localDepth, []);
      }
      depthGroups.get(localDepth)!.push(comp);
    });

    depthGroups.forEach((comps) => {
      if (comps.length === 1) {
        zValues.set(comps[0].id, 0);
      } else {
        const sortedComps = comps.sort((a, b) => a.name.localeCompare(b.name));
        sortedComps.forEach((comp, index) => {
          zValues.set(comp.id, index);
        });
      }
    });
  }

  console.log('Final Z values:', Array.from(zValues.entries()));
  return zValues;
};

/**
 * Create layout nodes with both local and global depth information
 */
const createLayoutNodes = (
  components: VectorComponent[],
  localDepths: Map<string, number>,
  globalDepths: Map<string, number>,
  zValues: Map<string, number>
): LayoutNode[] => {
  const nodes: LayoutNode[] = [];

  console.log('=== CREATING LAYOUT NODES ===');

  components.forEach(comp => {
    const localDepth = localDepths.get(comp.id) || 0;
    const globalDepth = globalDepths.get(comp.id) || 0;
    const z = zValues.get(comp.id) || 0;

    nodes.push({
      component: comp,
      localDepth,
      globalDepth,
      z
    });

    console.log(`${comp.name}: localDepth=${localDepth}, globalDepth=${globalDepth}, z=${z}`);
  });

  return nodes;
};


/**
 * Convert layout nodes to positioned components using local depths within groups
 */
const positionComponents = (
  nodes: LayoutNode[],
  groups: VectorGroup[],
  groupedComponents: { [groupId: string]: VectorComponent[] },
  groupDepths: Map<string, number>
): VectorComponent[] => {
  const COLUMN_WIDTH = 300;
  const ROW_HEIGHT = 150;

  console.log('=== POSITIONING COMPONENTS ===');

  return nodes.map(node => {
    // Find which group this component belongs to
    const componentGroup = groups.find(group => {
      const groupComps = groupedComponents[group.id] || [];
      return groupComps.some(c => c.id === node.component.id);
    });

    let x, y;

    if (componentGroup) {
      // Component is in a group - use group depth + local depth
      const groupDepth = groupDepths.get(componentGroup.id) || 0;
      x = (groupDepth + node.localDepth) * COLUMN_WIDTH;
      y = node.z * ROW_HEIGHT;
      console.log(`${node.component.name}: group=${componentGroup.name}, groupDepth=${groupDepth}, localDepth=${node.localDepth}, x=${x}, y=${y}`);
    } else {
      // Ungrouped component - use global depth
      x = node.globalDepth * COLUMN_WIDTH;
      y = node.z * ROW_HEIGHT;
      console.log(`${node.component.name}: ungrouped, globalDepth=${node.globalDepth}, x=${x}, y=${y}`);
    }

    return {
      ...node.component,
      position: { x, y }
    };
  });
};

/**
 * Calculate group grid dimensions (rows x columns)
 * Special handling for service groups which should be 1 row high
 */
const calculateGroupGridSize = (
  groupComponents: VectorComponent[],
  groupInfo: VectorGroup
): { rows: number; cols: number } => {
  if (groupComponents.length === 0) return { rows: 0, cols: 0 };

  console.log('Calculating grid size for components:', groupComponents.map(c => ({
    name: c.name,
    pos: c.position,
    gridX: Math.floor(c.position.x / 300),
    gridY: Math.floor(c.position.y / 150)
  })));

  // For service groups, calculate based on actual positions (1 row, but columns based on actual spread)
  if (groupInfo.type === 'service') {
    const gridPositions = groupComponents.map(c => ({
      x: Math.floor(c.position.x / 300),
      y: Math.floor(c.position.y / 150)
    }));

    const uniqueCols = [...new Set(gridPositions.map(p => p.x))].sort((a, b) => a - b);
    const cols = uniqueCols.length > 0 ? Math.max(...uniqueCols) + 1 : groupComponents.length;
    const rows = 1;

    console.log(`Service group grid size: ${rows}x${cols} (${groupComponents.length} components, columns: [${uniqueCols.join(', ')}])`);
    return { rows, cols };
  }

  // Find unique grid positions for non-service groups
  const gridPositions = groupComponents.map(c => ({
    x: Math.floor(c.position.x / 300),
    y: Math.floor(c.position.y / 150)
  }));

  // Get unique columns and rows
  const uniqueCols = [...new Set(gridPositions.map(p => p.x))].sort((a, b) => a - b);
  const uniqueRows = [...new Set(gridPositions.map(p => p.y))].sort((a, b) => a - b);

  const cols = uniqueCols.length;
  const rows = uniqueRows.length;

  console.log(`Unique columns: [${uniqueCols.join(', ')}] → ${cols} cols`);
  console.log(`Unique rows: [${uniqueRows.join(', ')}] → ${rows} rows`);
  console.log(`Group grid size calculated: ${rows}x${cols} (${groupComponents.length} components)`);

  return { rows, cols };
};

/**
 * Count outgoing connections from a group
 */
const countGroupOutgoingConnections = (
  groupComponents: VectorComponent[],
  connections: VectorConnection[]
): number => {
  const groupComponentIds = new Set(groupComponents.map(c => c.id));
  return connections.filter(conn =>
    groupComponentIds.has(conn.source) && !groupComponentIds.has(conn.target)
  ).length;
};


/**
 * Align groups vertically based on type and outgoing connections
 */
const alignGroups = (
  groups: VectorGroup[],
  groupedComponents: { [groupId: string]: VectorComponent[] },
  connections: VectorConnection[],
  groupDepths: Map<string, number>
): VectorGroup[] => {
  const GROUP_VERTICAL_SPACING = 200;
  const DEPTH_HORIZONTAL_SPACING = 300;

  console.log('=== ALIGNING GROUPS ===');

  // Categorize groups
  const globalGroup = groups.find(g => g.name === 'Global' || g.id === 'Global');
  const serviceGroups = groups.filter(g => g.type === 'service');
  const otherGroups = groups.filter(g => g.type !== 'service' && g.name !== 'Global' && g.id !== 'Global');

  // Sort service groups by outgoing connections (ascending)
  const sortedServiceGroups = serviceGroups.sort((a, b) => {
    const aOutgoing = countGroupOutgoingConnections(groupedComponents[a.id] || [], connections);
    const bOutgoing = countGroupOutgoingConnections(groupedComponents[b.id] || [], connections);
    return aOutgoing - bOutgoing;
  });

  // Sort other groups by outgoing connections (ascending)
  const sortedOtherGroups = otherGroups.sort((a, b) => {
    const aOutgoing = countGroupOutgoingConnections(groupedComponents[a.id] || [], connections);
    const bOutgoing = countGroupOutgoingConnections(groupedComponents[b.id] || [], connections);
    return aOutgoing - bOutgoing;
  });

  const alignedGroups: VectorGroup[] = [];
  let currentY = 0;

  // Global group at the top/center
  if (globalGroup) {
    const groupDepth = groupDepths.get(globalGroup.id) || 0;
    const groupX = groupDepth * DEPTH_HORIZONTAL_SPACING;
    const outgoing = countGroupOutgoingConnections(groupedComponents[globalGroup.id] || [], connections);

    alignedGroups.push({
      ...globalGroup,
      position: { x: groupX, y: currentY }
    });

    const groupHeight = globalGroup.size?.height || 150;
    currentY += groupHeight + GROUP_VERTICAL_SPACING;
    console.log(`Global group positioned at (${groupX}, 0), depth: ${groupDepth}, outgoing: ${outgoing}`);
  }

  // Service groups below Global
  for (const group of sortedServiceGroups) {
    const groupDepth = groupDepths.get(group.id) || 0;
    const groupX = groupDepth * DEPTH_HORIZONTAL_SPACING;
    const outgoing = countGroupOutgoingConnections(groupedComponents[group.id] || [], connections);

    // Debug logformatter group positioning
    if (group.name === 'logformatter') {
      console.log(`=== LOGFORMATTER GROUP DEBUG ===`);
      console.log('Group depth:', groupDepth);
      console.log('DEPTH_HORIZONTAL_SPACING:', DEPTH_HORIZONTAL_SPACING);
      console.log('Calculated groupX:', groupX);
      console.log('Expected column (groupX/300):', groupX / 300);
    }

    alignedGroups.push({
      ...group,
      position: { x: groupX, y: currentY }
    });

    const groupHeight = group.size?.height || 150;
    currentY += groupHeight + GROUP_VERTICAL_SPACING;
    console.log(`Service group ${group.name} positioned at (${groupX}, ${currentY - groupHeight - GROUP_VERTICAL_SPACING}), depth: ${groupDepth}, outgoing: ${outgoing}`);
  }

  // Other groups below services
  for (const group of sortedOtherGroups) {
    const groupDepth = groupDepths.get(group.id) || 0;
    const groupX = groupDepth * DEPTH_HORIZONTAL_SPACING;
    const outgoing = countGroupOutgoingConnections(groupedComponents[group.id] || [], connections);

    alignedGroups.push({
      ...group,
      position: { x: groupX, y: currentY }
    });

    const groupHeight = group.size?.height || 150;
    currentY += groupHeight + GROUP_VERTICAL_SPACING;
    console.log(`Other group ${group.name} positioned at (${groupX}, ${currentY - groupHeight - GROUP_VERTICAL_SPACING}), depth: ${groupDepth}, outgoing: ${outgoing}`);
  }

  return alignedGroups;
};

/**
 * Layout components within a single group using global depths
 */
const layoutGroupComponents = async (
  groupComponents: VectorComponent[],
  connections: VectorConnection[],
  groupInfo: VectorGroup,
  localDepths: Map<string, number>,
  globalDepths: Map<string, number>,
  zValues: Map<string, number>,
  _groupDepths: Map<string, number>
): Promise<VectorComponent[]> => {
  if (groupComponents.length === 0) return [];

  console.log(`=== LAYING OUT GROUP: ${groupInfo.name} ===`);
  console.log('Components:', groupComponents.map(c => c.name));

  // Filter connections to only those within this group
  const groupComponentIds = new Set(groupComponents.map(c => c.id));
  const _groupConnections = connections.filter(conn =>
    groupComponentIds.has(conn.source) && groupComponentIds.has(conn.target)
  );

  console.log('Group internal connections:', _groupConnections.length);

  // For service groups, use relative positioning within the group
  if (groupInfo.type === 'service') {
    console.log('Service group - using relative positioning within group');

    // Sort components by their global depth to maintain pipeline order
    const sortedComponents = groupComponents.sort((a, b) => {
      const aDepth = globalDepths.get(a.id) || 0;
      const bDepth = globalDepths.get(b.id) || 0;
      return aDepth - bDepth;
    });

    // Position components horizontally with relative spacing
    const positionedComponents = sortedComponents.map((component, index) => ({
      ...component,
      position: {
        x: index * 300,
        y: 0
      }
    }));

    console.log(`Service group ${groupInfo.name} positioned components:`,
      positionedComponents.map(c => ({ name: c.name, pos: c.position, globalDepth: globalDepths.get(c.id) }))
    );

    return positionedComponents;
  }

  // Use new depth system for non-service groups
  console.log('Using new depth system for group layout:',
    groupComponents.map(c => ({ 
      name: c.name, 
      localDepth: localDepths.get(c.id) || 0,
      globalDepth: globalDepths.get(c.id) || 0,
      z: zValues.get(c.id) || 0
    }))
  );

  // Create layout nodes for this group
  const layoutNodes = createLayoutNodes(groupComponents, localDepths, globalDepths, zValues);

  // Position components within group (starting from 0,0) - use empty group depths for relative positioning
  const tempGroupDepths = new Map<string, number>();
  tempGroupDepths.set(groupInfo.id, 0); // Start from 0 for relative positioning within group
  const positionedComponents = positionComponents(layoutNodes, [groupInfo], { [groupInfo.id]: groupComponents }, tempGroupDepths);

  console.log(`Group ${groupInfo.name} positioned components:`,
    positionedComponents.map(c => ({ name: c.name, pos: c.position }))
  );

  return positionedComponents;
};

/**
 * Depth-based layout algorithm
 */
export const arrangeComponentsDepthBased = async (
  components: VectorComponent[],
  connections: VectorConnection[],
  groups: VectorGroup[]
): Promise<{ components: VectorComponent[], groups: VectorGroup[] }> => {

  console.log('=== DEPTH-BASED LAYOUT ===');
  console.log('Total components:', components.length);
  console.log('Total connections:', connections.length);
  console.log('Groups:', groups.length);

  // Step 1: Add Global group for ungrouped components
  const extendedGroups = [...groups];
  const hasGlobalGroup = groups.some(g => g.name === 'Global' || g.id === 'Global');
  if (!hasGlobalGroup) {
    extendedGroups.push({
      id: 'Global',
      name: 'Global',
      type: 'subsystem' as const,
      match_type: 'source,sink,transform,route',
      match_name: '*',
      description: 'Global group for all ungrouped components',
      position: { x: 0, y: 0 },
      size: { width: 400, height: 300 }
    });
  }

  // Step 2: Calculate depths using new system
  const globalDepths = calculateGlobalDepths(components, connections, extendedGroups);
  const groupedComponents = groupComponents(components, extendedGroups);
  const groupDepths = calculateGroupDepths(components, connections, extendedGroups, globalDepths, groupedComponents);
  const localDepths = calculateLocalDepths(components, connections, extendedGroups, groupedComponents);
  const zValues = calculateZ(components, connections, localDepths, extendedGroups, groupedComponents);

  console.log('Depth calculation complete:');
  console.log('- Global depths:', Array.from(globalDepths.entries()));
  console.log('- Group depths:', Array.from(groupDepths.entries()));
  console.log('- Local depths:', Array.from(localDepths.entries()));
  console.log('- Z values:', Array.from(zValues.entries()));

  console.log('Components grouped:');
  Object.entries(groupedComponents).forEach(([groupId, comps]) => {
    console.log(`  ${groupId}: [${comps.map(c => c.name).join(', ')}]`);
  });

  // Step 3: Layout each group separately
  const allLayoutedComponents: VectorComponent[] = [];
  const layoutedGroupInfo: VectorGroup[] = [];

  for (const group of extendedGroups) {
    const groupComponents = groupedComponents[group.id] || [];
    if (groupComponents.length === 0) {
      console.log(`Skipping empty group: ${group.name}`);
      continue;
    }

    // Layout components within this group using new depth system
    const layoutedGroupComponents = await layoutGroupComponents(groupComponents, connections, group, localDepths, globalDepths, zValues, groupDepths);

    // Calculate group grid size
    const gridSize = calculateGroupGridSize(layoutedGroupComponents, group);

    // Store group info with grid-based size
    layoutedGroupInfo.push({
      ...group,
      position: { x: 0, y: 0 },
      size: {
        width: Math.max(gridSize.cols * 300, 400),
        height: Math.max(gridSize.rows * 150, 200)
      }
    });

    allLayoutedComponents.push(...layoutedGroupComponents);

    console.log(`Group ${group.name} layout complete: ${layoutedGroupComponents.length} components, size: ${gridSize.rows}x${gridSize.cols}`);
  }

  // Step 4: Align groups vertically and horizontally based on group depths
  const alignedGroups = alignGroups(layoutedGroupInfo, groupedComponents, connections, groupDepths);

  // Step 6: Adjust component positions based on group positions and recalculate group sizes
  const finalComponents: VectorComponent[] = [];
  const finalGroups: VectorGroup[] = [];
  const GROUP_PADDING = 50;

  for (const group of alignedGroups) {
    const groupComponents = groupedComponents[group.id] || [];
    const layoutedGroupComponents = allLayoutedComponents.filter(c =>
      groupComponents.some(gc => gc.id === c.id)
    );

    // Offset components by group position plus padding
    const offsetComponents = layoutedGroupComponents.map(comp => ({
      ...comp,
      position: {
        x: comp.position.x + (group.position?.x || 0) + GROUP_PADDING,
        y: comp.position.y + (group.position?.y || 0) + GROUP_PADDING
      }
    }));

    finalComponents.push(...offsetComponents);

    // Recalculate group bounds based on actual component positions (including padding)
    if (offsetComponents.length > 0) {
      const nodeWidth = 200;
      const nodeHeight = 80;
      const minX = Math.min(...offsetComponents.map(c => c.position.x));
      const minY = Math.min(...offsetComponents.map(c => c.position.y));
      const maxX = Math.max(...offsetComponents.map(c => c.position.x + nodeWidth));
      const maxY = Math.max(...offsetComponents.map(c => c.position.y + nodeHeight));

      // Add padding to group bounds
      const groupBounds = {
        x: minX - GROUP_PADDING,
        y: minY - GROUP_PADDING,
        width: (maxX - minX) + (GROUP_PADDING * 2),
        height: (maxY - minY) + (GROUP_PADDING * 2)
      };

      finalGroups.push({
        ...group,
        position: { x: groupBounds.x, y: groupBounds.y },
        size: { width: groupBounds.width, height: groupBounds.height }
      });

      console.log(`Group ${group.name} final position: (${groupBounds.x}, ${groupBounds.y})`);
      console.log(`  Dynamic size: ${groupBounds.width}x${groupBounds.height}`);
      console.log(`  Components:`, offsetComponents.map(c => ({ name: c.name, pos: c.position })));
    } else {
      // Keep original group if no components
      finalGroups.push(group);
    }
  }

  console.log('=== DEPTH LAYOUT COMPLETE ===');
  console.log('Final component positions:');
  finalComponents.forEach(c =>
    console.log(`  ${c.name}: (${c.position.x}, ${c.position.y})`)
  );
  console.log('Groups positioned:', finalGroups.length);

  return {
    components: finalComponents,
    groups: finalGroups
  };
};
