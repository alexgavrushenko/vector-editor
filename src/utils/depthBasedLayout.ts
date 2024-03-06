import type { VectorComponent, VectorConnection, VectorGroup } from '../types/vector';
import { groupComponents } from './groupUtils';

interface LayoutNode {
  component: VectorComponent;
  depth: number;
  row: number;
  column: number;
}

/**
 * Calculate depth based on inputs - how many steps from sources
 */
const calculateDepth = (
  components: VectorComponent[],
  connections: VectorConnection[],
  groups: VectorGroup[] = []
): Map<string, number> => {
  const depths = new Map<string, number>();
  const visited = new Set<string>();
  
  // Find sources (components with no inputs)
  const sources = components.filter(comp => 
    !connections.some(conn => conn.target === comp.id)
  );
  
  console.log('Sources found:', sources.map(s => s.name));
  
  // BFS to calculate depths
  const queue: { id: string; depth: number }[] = sources.map(s => ({ id: s.id, depth: 0 }));
  console.log('Starting BFS with sources:', sources.map(s => `${s.name}:0`));
  
  while (queue.length > 0) {
    const { id, depth } = queue.shift()!;
    
    // Always update depth to maximum seen so far (to handle components with multiple inputs)
    const currentDepth = depths.get(id) || 0;
    const newDepth = Math.max(currentDepth, depth);
    
    if (visited.has(id) && depths.get(id)! >= newDepth) {
      continue; // Skip if already processed with higher or equal depth
    }
    
    visited.add(id);
    depths.set(id, newDepth);
    console.log(`Set depth: ${id} = ${newDepth} (was ${currentDepth})`);
    
    // Find all components that this one outputs to
    const outputConnections = connections.filter(conn => conn.source === id);
    console.log(`  Output connections from ${id}:`, outputConnections.map(c => `${c.source}->${c.target}${c.sourceHandle ? '.' + c.sourceHandle : ''}`));
    
    for (const conn of outputConnections) {
      const targetCurrentDepth = depths.get(conn.target) || 0;
      const targetNewDepth = newDepth + 1;
      
      // Always add to queue if we can increase the target's depth
      if (targetNewDepth > targetCurrentDepth) {
        console.log(`  Queuing: ${conn.target} with depth ${targetNewDepth} (current: ${targetCurrentDepth})`);
        queue.push({ id: conn.target, depth: targetNewDepth });
      } else {
        console.log(`  Skipping: ${conn.target} already has depth ${targetCurrentDepth} >= ${targetNewDepth}`);
      }
    }
  }
  
  // Handle any unconnected components
  components.forEach(comp => {
    if (!depths.has(comp.id)) {
      depths.set(comp.id, 0);
    }
  });
  
  // Process group links (external pipeline links)
  groups.forEach(group => {
    if (group.links) {
      group.links.forEach(link => {
        if (link.type === 'external pipeline') {
          console.log(`Processing external pipeline link: ${link.from} -> ${link.to}`);
          
          const fromDepth = depths.get(link.from);
          const toDepth = depths.get(link.to);
          
          if (fromDepth !== undefined) {
            const requiredToDepth = fromDepth + 1;
            
            if (toDepth === undefined || toDepth < requiredToDepth) {
              console.log(`Setting ${link.to} depth to ${requiredToDepth} (was ${toDepth})`);
              depths.set(link.to, requiredToDepth);
              
              // Propagate depth changes to components that depend on this one
              const queue: { id: string; depth: number }[] = [{ id: link.to, depth: requiredToDepth }];
              const propagationVisited = new Set<string>();
              
              while (queue.length > 0) {
                const { id, depth } = queue.shift()!;
                
                if (propagationVisited.has(id)) continue;
                propagationVisited.add(id);
                
                const outputConnections = connections.filter(conn => conn.source === id);
                for (const conn of outputConnections) {
                  const currentTargetDepth = depths.get(conn.target) || 0;
                  const newTargetDepth = depth + 1;
                  
                  // Always propagate if new depth is higher
                  if (newTargetDepth > currentTargetDepth) {
                    console.log(`  Propagating depth: ${conn.target} from ${currentTargetDepth} to ${newTargetDepth}`);
                    depths.set(conn.target, newTargetDepth);
                    queue.push({ id: conn.target, depth: newTargetDepth });
                  }
                }
              }
            } else {
              console.log(`${link.to} already has correct depth ${toDepth} >= ${requiredToDepth}`);
            }
          } else {
            console.log(`Warning: External pipeline link source ${link.from} not found in depths`);
          }
        }
      });
    }
  });
  
  console.log('Final calculated depths after group links:', Array.from(depths.entries()));
  
  // Debug specific components
  const debugComponents = ['prepare_output', 'logformatter_output', 'send_to_logformatter'];
  debugComponents.forEach(comp => {
    if (depths.has(comp)) {
      console.log(`Depth debug - ${comp}: ${depths.get(comp)}`);
    }
  });
  
  return depths;
};

/**
 * Calculate row based on output index for components with multiple outputs
 */
const calculateRows = (
  components: VectorComponent[],
  connections: VectorConnection[],
  depths: Map<string, number>,
  groups: VectorGroup[]
): LayoutNode[] => {
  const nodes: LayoutNode[] = [];
  
  // Group by depth (column)
  const depthGroups = new Map<number, VectorComponent[]>();
  components.forEach(comp => {
    const depth = depths.get(comp.id) || 0;
    if (!depthGroups.has(depth)) {
      depthGroups.set(depth, []);
    }
    depthGroups.get(depth)!.push(comp);
  });
  
  console.log('Components by depth:', Array.from(depthGroups.entries()).map(([depth, comps]) => 
    [depth, comps.map(c => c.name)]
  ));
  
  // Assign rows within each depth
  depthGroups.forEach((comps, depth) => {
    let currentRow = 0;
    
    // Sort components within each depth - service groups get special sorting
    const sortedComps = comps.sort((a, b) => {
      // Find which groups these components belong to
      const aGroup = groups.find(g => {
        const pattern = g.match_name.replace(/\*/g, '.*');
        const regex = new RegExp(pattern, 'i');
        return g.match_type.split(',').map(t => t.trim()).includes(a.type) && 
               (regex.test(a.name) || regex.test(a.id));
      });
      
      const bGroup = groups.find(g => {
        const pattern = g.match_name.replace(/\*/g, '.*');
        const regex = new RegExp(pattern, 'i');
        return g.match_type.split(',').map(t => t.trim()).includes(b.type) && 
               (regex.test(b.name) || regex.test(b.id));
      });
      
      // If both are in service groups, sink comes before source
      if (aGroup?.type === 'service' && bGroup?.type === 'service') {
        if (a.type === 'sink' && b.type === 'source') return -1;
        if (a.type === 'source' && b.type === 'sink') return 1;
      }
      
      return 0;
    });
    
    // Check if this is a service group (all components in same group and it's a service)
    const firstGroup = groups.find(g => {
      const pattern = g.match_name.replace(/\*/g, '.*');
      const regex = new RegExp(pattern, 'i');
      return g.match_type.split(',').map(t => t.trim()).includes(sortedComps[0]?.type) && 
             (regex.test(sortedComps[0]?.name) || regex.test(sortedComps[0]?.id));
    });
    
    const isServiceGroup = firstGroup?.type === 'service' && 
      sortedComps.every(comp => {
        const pattern = firstGroup.match_name.replace(/\*/g, '.*');
        const regex = new RegExp(pattern, 'i');
        return firstGroup.match_type.split(',').map(t => t.trim()).includes(comp.type) && 
               (regex.test(comp.name) || regex.test(comp.id));
      });
    
    if (isServiceGroup) {
      // For service groups, maintain global depth but ensure sink comes before source visually
      sortedComps.forEach((comp) => {
        const globalDepth = depths.get(comp.id) || 0;
        nodes.push({
          component: comp,
          depth: globalDepth,
          row: currentRow,
          column: globalDepth
        });
      });
      currentRow++;
    } else {
      // Standard layout for non-service groups
      sortedComps.forEach(comp => {
        // Find how many different targets this component outputs to
        const outputConnections = connections.filter(conn => conn.source === comp.id);
        const uniqueTargets = new Set(outputConnections.map(conn => conn.target));
        
        if (uniqueTargets.size <= 1) {
          // Single or no output - use current row
          nodes.push({
            component: comp,
            depth,
            row: currentRow,
            column: depth
          });
          currentRow++;
        } else {
          // Multiple outputs - create multiple entries
          Array.from(uniqueTargets).forEach((_, outputIndex) => {
            nodes.push({
              component: comp,
              depth,
              row: currentRow + outputIndex,
              column: depth
            });
          });
          currentRow += uniqueTargets.size;
        }
      });
    }
  });
  
  console.log('Initial layout nodes:', nodes.map(n => ({
    name: n.component.name,
    depth: n.depth,
    row: n.row,
    column: n.column
  })));
  
  return nodes;
};

/**
 * Sort rows by number of elements (descending) and reassign row indices
 */
const optimizeRows = (nodes: LayoutNode[]): LayoutNode[] => {
  // Group by row
  const rowGroups = new Map<number, LayoutNode[]>();
  nodes.forEach(node => {
    if (!rowGroups.has(node.row)) {
      rowGroups.set(node.row, []);
    }
    rowGroups.get(node.row)!.push(node);
  });
  
  // Sort rows by element count (descending)
  const sortedRows = Array.from(rowGroups.entries())
    .sort(([, a], [, b]) => b.length - a.length);
  
  console.log('Row sizes before optimization:', Array.from(rowGroups.entries()).map(([row, nodes]) => 
    [row, nodes.length, nodes.map(n => n.component.name)]
  ));
  
  // Reassign row indices
  const optimizedNodes: LayoutNode[] = [];
  sortedRows.forEach(([, rowNodes], newRowIndex) => {
    rowNodes.forEach(node => {
      optimizedNodes.push({
        ...node,
        row: newRowIndex
      });
    });
  });
  
  console.log('Optimized layout nodes:', optimizedNodes.map(n => ({
    name: n.component.name,
    depth: n.depth,
    row: n.row,
    column: n.column
  })));
  
  return optimizedNodes;
};

/**
 * Convert layout nodes to positioned components
 */
const positionComponents = (nodes: LayoutNode[]): VectorComponent[] => {
  const COLUMN_WIDTH = 300;
  const ROW_HEIGHT = 150;
  
  return nodes.map(node => ({
    ...node.component,
    position: {
      x: node.column * COLUMN_WIDTH,
      y: node.row * ROW_HEIGHT
    }
  }));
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
 * Calculate minimum depth of components in a group using global depths
 * For service groups, use the sink depth as the group's base depth
 */
const calculateGroupMinDepth = (
  groupComponents: VectorComponent[],
  globalDepths: Map<string, number>,
  groupType: 'service' | 'subsystem'
): number => {
  if (groupComponents.length === 0) return 0;
  
  // Get component depths
  const componentDepths = groupComponents.map(c => ({ 
    component: c, 
    depth: globalDepths.get(c.id) || 0 
  }));
  
  if (groupType === 'service') {
    // For service groups, use the sink depth as the base depth (where the service receives input)
    const sinks = componentDepths.filter(cd => cd.component.type === 'sink');
    
    if (sinks.length > 0) {
      const minSinkDepth = Math.min(...sinks.map(cd => cd.depth));
      
      console.log(`Service group depth calculation:`, {
        sinks: sinks.map(cd => ({ name: cd.component.name, depth: cd.depth })),
        minSinkDepth,
        selectedDepth: minSinkDepth
      });
      
      console.log(`Service group min depth calculation:`, {
        components: groupComponents.map(c => c.name),
        finalMinDepth: minSinkDepth
      });
      
      return minSinkDepth;
    }
  }
  
  // Default calculation for non-service groups
  const groupDepths = componentDepths.map(cd => cd.depth);
  const minDepth = Math.min(...groupDepths);
  
  console.log(`Group min depth calculation:`, {
    type: groupType,
    components: groupComponents.map(c => c.name),
    depths: componentDepths.map(cd => ({ name: cd.component.name, depth: cd.depth })),
    minDepth
  });
  
  return minDepth;
};

/**
 * Align groups vertically based on type and outgoing connections
 */
const alignGroups = (
  groups: VectorGroup[],
  groupedComponents: { [groupId: string]: VectorComponent[] },
  connections: VectorConnection[],
  globalDepths: Map<string, number>
): VectorGroup[] => {
  const GROUP_VERTICAL_SPACING = 200;
  const DEPTH_HORIZONTAL_SPACING = 300; // Match component COLUMN_WIDTH
  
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
    const globalComponents = groupedComponents[globalGroup.id] || [];
    const minDepth = calculateGroupMinDepth(globalComponents, globalDepths, globalGroup.type);
    const groupX = minDepth * DEPTH_HORIZONTAL_SPACING;
    const outgoing = countGroupOutgoingConnections(globalComponents, connections);
    
    alignedGroups.push({
      ...globalGroup,
      position: { x: groupX, y: currentY }
    });
    
    const groupHeight = globalGroup.size?.height || 150;
    currentY += groupHeight + GROUP_VERTICAL_SPACING;
    console.log(`Global group positioned at (${groupX}, 0), size: ${globalGroup.size?.height}x${globalGroup.size?.width}, minDepth: ${minDepth}, outgoing: ${outgoing}`);
  }
  
  // Service groups below Global
  for (const group of sortedServiceGroups) {
    const groupComponents = groupedComponents[group.id] || [];
    const minDepth = calculateGroupMinDepth(groupComponents, globalDepths, group.type);
    const groupX = minDepth * DEPTH_HORIZONTAL_SPACING;
    const outgoing = countGroupOutgoingConnections(groupComponents, connections);
    
    // Debug logformatter group positioning
    if (group.name === 'logformatter') {
      console.log(`=== LOGFORMATTER GROUP DEBUG ===`);
      console.log('Group components:', groupComponents.map(c => ({ 
        name: c.name, 
        type: c.type, 
        depth: globalDepths.get(c.id) 
      })));
      console.log('Calculated minDepth:', minDepth);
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
    console.log(`Service group ${group.name} positioned at (${groupX}, ${currentY - groupHeight - GROUP_VERTICAL_SPACING}), size: ${group.size?.height}x${group.size?.width}, minDepth: ${minDepth}, outgoing: ${outgoing}`);
  }
  
  // Other groups below services
  for (const group of sortedOtherGroups) {
    const groupComponents = groupedComponents[group.id] || [];
    const minDepth = calculateGroupMinDepth(groupComponents, globalDepths, group.type);
    const groupX = minDepth * DEPTH_HORIZONTAL_SPACING;
    const outgoing = countGroupOutgoingConnections(groupComponents, connections);
    
    alignedGroups.push({
      ...group,
      position: { x: groupX, y: currentY }
    });
    
    const groupHeight = group.size?.height || 150;
    currentY += groupHeight + GROUP_VERTICAL_SPACING;
    console.log(`Other group ${group.name} positioned at (${groupX}, ${currentY - groupHeight - GROUP_VERTICAL_SPACING}), size: ${group.size?.height}x${group.size?.width}, minDepth: ${minDepth}, outgoing: ${outgoing}`);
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
  globalDepths: Map<string, number>
): Promise<VectorComponent[]> => {
  if (groupComponents.length === 0) return [];
  
  console.log(`=== LAYING OUT GROUP: ${groupInfo.name} ===`);
  console.log('Components:', groupComponents.map(c => c.name));
  
  // Filter connections to only those within this group
  const groupComponentIds = new Set(groupComponents.map(c => c.id));
  const groupConnections = connections.filter(conn => 
    groupComponentIds.has(conn.source) && groupComponentIds.has(conn.target)
  );
  
  console.log('Group internal connections:', groupConnections.length);
  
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
        x: index * 300, // 300px spacing between components
        y: 0 // All at same Y level for service groups
      }
    }));
    
    console.log(`Service group ${groupInfo.name} positioned components:`, 
      positionedComponents.map(c => ({ name: c.name, pos: c.position, globalDepth: globalDepths.get(c.id) }))
    );
    
    return positionedComponents;
  }
  
  // Use global depths for non-service groups
  console.log('Using global depths for group layout:', 
    groupComponents.map(c => ({ name: c.name, globalDepth: globalDepths.get(c.id) || 0 }))
  );
  
  // Calculate layout nodes for this group using global depths
  const layoutNodes = calculateRows(groupComponents, groupConnections, globalDepths, [groupInfo]);
  
  // Optimize rows within group
  const optimizedNodes = optimizeRows(layoutNodes);
  
  // Position components within group (starting from 0,0)
  const positionedComponents = positionComponents(optimizedNodes);
  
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

  // Step 2: Calculate global depths before grouping
  const globalDepths = calculateDepth(components, connections, extendedGroups);
  console.log('Global depths calculated:', Array.from(globalDepths.entries()));

  // Step 3: Group components first
  const groupedComponents = groupComponents(components, extendedGroups);
  
  console.log('Components grouped:');
  Object.entries(groupedComponents).forEach(([groupId, comps]) => {
    console.log(`  ${groupId}: [${comps.map(c => c.name).join(', ')}]`);
  });

  // Step 4: Layout each group separately
  const allLayoutedComponents: VectorComponent[] = [];
  const layoutedGroupInfo: VectorGroup[] = [];
  
  for (const group of extendedGroups) {
    const groupComponents = groupedComponents[group.id] || [];
    if (groupComponents.length === 0) {
      console.log(`Skipping empty group: ${group.name}`);
      continue;
    }
    
    // Layout components within this group using global depths
    const layoutedGroupComponents = await layoutGroupComponents(groupComponents, connections, group, globalDepths);
    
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

  // Step 5: Align groups vertically and horizontally based on global depths
  const alignedGroups = alignGroups(layoutedGroupInfo, groupedComponents, connections, globalDepths);
  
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