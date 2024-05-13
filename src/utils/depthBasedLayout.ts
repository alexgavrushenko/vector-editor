import type { VectorComponent, VectorConnection, VectorGroup } from '../types/vector';
import { groupComponents } from './groupUtils';

/**
 * Calculate global depths first for cross-group relationships
 */
export const calculateGlobalDepths = (
  components: VectorComponent[],
  connections: VectorConnection[],
  groups: VectorGroup[] = []
): Map<string, number> => {
  const globalDepths = new Map<string, number>();
  const visited = new Set<string>();

  const groupLinkConnections: VectorConnection[] = [];
  for (const group of groups) {
    if (group.links) {
      for (const link of group.links) {
        groupLinkConnections.push({
          id: `group-link-${link.from}-${link.to}`,
          source: link.from,
          target: link.to,
          sourceHandle: 'output',
          targetHandle: 'input',
        });
      }
    }
  }

  const allConnections = [...connections, ...groupLinkConnections];

  const componentIds = new Set(components.map(c => c.id));
  const sources = components.filter(
    comp => !allConnections.some(conn => conn.target === comp.id && componentIds.has(conn.source))
  );

  const queue: { id: string; depth: number }[] = sources.map(s => ({
    id: s.id,
    depth: 0,
  }));

  while (queue.length > 0) {
    const { id, depth } = queue.shift()!;

    const currentDepth = globalDepths.get(id) || 0;
    const newDepth = Math.max(currentDepth, depth);

    if (visited.has(id) && globalDepths.get(id)! >= newDepth) {
      continue;
    }

    visited.add(id);
    globalDepths.set(id, newDepth);

    const outputConnections = allConnections.filter(conn => conn.source === id);
    for (const conn of outputConnections) {
      const targetCurrentDepth = globalDepths.get(conn.target) || 0;
      const targetNewDepth = newDepth + 1;

      if (targetNewDepth > targetCurrentDepth) {
        queue.push({ id: conn.target, depth: targetNewDepth });
      }
    }
  }

  components.forEach(comp => {
    if (!globalDepths.has(comp.id)) {
      globalDepths.set(comp.id, 0);
    }
  });

  return globalDepths;
};

/**
 * Calculate group depths based on minimum external input depth + 1
 */
export const calculateGroupDepths = (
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

    const groupComponentIds = new Set(groupComps.map(c => c.id));
    const externalInputs = connections.filter(
      conn => !groupComponentIds.has(conn.source) && groupComponentIds.has(conn.target)
    );

    let hasExternalPipelineLinks = false;
    if (group.links) {
      for (const link of group.links) {
        if (link.type === 'external pipeline') {
          hasExternalPipelineLinks = true;

          const toComponent = groupComps.find(c => c.id === link.to);
          if (toComponent) {
          }
        }
      }
    }

    if (externalInputs.length === 0 && !hasExternalPipelineLinks) {
      groupDepths.set(group.id, 0);
    } else {
      let minExternalDepth = 0;

      if (externalInputs.length > 0) {
        const externalSourceDepths = externalInputs.map(conn => globalDepths.get(conn.source) || 0);
        minExternalDepth = Math.min(...externalSourceDepths);
      }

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
    }
  }

  return groupDepths;
};

/**
 * Calculate local depths within each group
 */
export const calculateLocalDepths = (
  _components: VectorComponent[],
  connections: VectorConnection[],
  groups: VectorGroup[],
  groupedComponents: { [groupId: string]: VectorComponent[] }
): Map<string, number> => {
  const localDepths = new Map<string, number>();

  for (const group of groups) {
    const groupComps = groupedComponents[group.id] || [];
    if (groupComps.length === 0) continue;

    const groupComponentIds = new Set(groupComps.map(c => c.id));
    const internalConnections = connections.filter(
      conn => groupComponentIds.has(conn.source) && groupComponentIds.has(conn.target)
    );

    const groupInternalLinks: VectorConnection[] = [];
    if (group.links) {
      for (const link of group.links) {
        if (groupComponentIds.has(link.from) && groupComponentIds.has(link.to)) {
          groupInternalLinks.push({
            id: `group-link-${link.from}-${link.to}`,
            source: link.from,
            target: link.to,
            sourceHandle: 'output',
            targetHandle: 'input',
          });
        }
      }
    }

    const allInternalConnections = [...internalConnections, ...groupInternalLinks];

    const externalInputs = connections.filter(
      conn => !groupComponentIds.has(conn.source) && groupComponentIds.has(conn.target)
    );

    const groupSources = groupComps.filter(
      comp => !allInternalConnections.some(conn => conn.target === comp.id)
    );

    const visited = new Set<string>();
    const queue: { id: string; depth: number }[] = groupSources.map(s => ({
      id: s.id,
      depth: 0,
    }));

    const componentsWithExternalInputs = new Set(externalInputs.map(c => c.target));

    while (queue.length > 0) {
      const { id, depth } = queue.shift()!;

      const currentDepth = localDepths.get(id) || 0;
      const newDepth = Math.max(currentDepth, depth);

      if (visited.has(id) && localDepths.get(id)! >= newDepth) {
        continue;
      }

      visited.add(id);
      localDepths.set(id, newDepth);

      const internalOutputs = allInternalConnections.filter(conn => conn.source === id);
      for (const conn of internalOutputs) {
        const targetCurrentDepth = localDepths.get(conn.target) || 0;
        const targetNewDepth = newDepth + 1;

        if (targetNewDepth > targetCurrentDepth) {
          queue.push({ id: conn.target, depth: targetNewDepth });
        }
      }
    }

    groupComps.forEach(comp => {
      if (!localDepths.has(comp.id)) {
        localDepths.set(comp.id, 0);
      }

      if (componentsWithExternalInputs.has(comp.id)) {
        const currentLocalDepth = localDepths.get(comp.id) || 0;
        const internalPredecessors = allInternalConnections
          .filter(conn => conn.target === comp.id)
          .map(conn => localDepths.get(conn.source) || 0);

        if (internalPredecessors.length > 0) {
          const maxPredecessorDepth = Math.max(...internalPredecessors);
          const adjustedDepth = Math.max(currentLocalDepth, maxPredecessorDepth + 1);
          localDepths.set(comp.id, adjustedDepth);
        }
      }
    });
  }

  return localDepths;
};

/**
 * Calculate z-index for vertical positioning within groups
 * New rule: if multiple components have same local depth within group, increment z
 */
export const calculateZ = (
  components: VectorComponent[],
  connections: VectorConnection[],
  localDepths: Map<string, number>,
  groups: VectorGroup[],
  groupedComponents: { [groupId: string]: VectorComponent[] }
): Map<string, number> => {
  const zValues = new Map<string, number>();

  for (const group of groups) {
    const groupComps = groupedComponents[group.id] || [];
    if (groupComps.length === 0) continue;

    const groupComponentIds = new Set(groupComps.map(c => c.id));

    const externalInputCounts = new Map<string, number>();
    groupComps.forEach(comp => {
      const externalInputs = connections.filter(
        conn => conn.target === comp.id && !groupComponentIds.has(conn.source)
      );
      externalInputCounts.set(comp.id, externalInputs.length);
    });

    if (group.type === 'service') {
      const serviceDepthGroups = new Map<number, VectorComponent[]>();
      groupComps.forEach(comp => {
        const depth = localDepths.get(comp.id) || 0;
        if (!serviceDepthGroups.has(depth)) {
          serviceDepthGroups.set(depth, []);
        }
        serviceDepthGroups.get(depth)!.push(comp);
      });

      const sortedServiceDepths = Array.from(serviceDepthGroups.keys()).sort((a, b) => a - b);

      sortedServiceDepths.forEach(currentDepth => {
        const componentsAtDepth = serviceDepthGroups.get(currentDepth)!;

        const sortedComponents = componentsAtDepth.sort((a, b) => {
          const aExternalInputs = externalInputCounts.get(a.id) || 0;
          const bExternalInputs = externalInputCounts.get(b.id) || 0;
          if (aExternalInputs !== bExternalInputs) {
            return aExternalInputs - bExternalInputs;
          }
          return a.name.localeCompare(b.name);
        });

        const usedServiceLocalZ = new Set<number>();

        sortedComponents.forEach(comp => {
          const externalInputs = externalInputCounts.get(comp.id) || 0;
          const totalInputs = comp.inputs?.length || 0;
          const internalInputs = totalInputs - externalInputs;

          let baseLocalZ: number;
          if (externalInputs > 0 && internalInputs > 0) {
            baseLocalZ = 1; // Both external and internal inputs
          } else {
            baseLocalZ = 0; // Only external inputs, only internal inputs, or no inputs
          }

          let assignedLocalZ = baseLocalZ;
          while (usedServiceLocalZ.has(assignedLocalZ)) {
            assignedLocalZ++;
          }

          usedServiceLocalZ.add(assignedLocalZ);
          zValues.set(comp.id, assignedLocalZ);
        });
      });
    } else {
      const depthGroups = new Map<number, VectorComponent[]>();
      groupComps.forEach(comp => {
        const depth = localDepths.get(comp.id) || 0;
        if (!depthGroups.has(depth)) {
          depthGroups.set(depth, []);
        }
        depthGroups.get(depth)!.push(comp);
      });

      const sortedDepths = Array.from(depthGroups.keys()).sort((a, b) => a - b);

      sortedDepths.forEach((currentDepth, depthIndex) => {
        const componentsAtDepth = depthGroups.get(currentDepth)!;

        const sortedComponents = componentsAtDepth.sort((a, b) => {
          const aExternalInputs = externalInputCounts.get(a.id) || 0;
          const bExternalInputs = externalInputCounts.get(b.id) || 0;
          if (aExternalInputs !== bExternalInputs) {
            return aExternalInputs - bExternalInputs; // ASC by external inputs
          }
          return a.name.localeCompare(b.name); // Secondary sort by name
        });

        let localZ = 0;

        if (depthIndex > 0) {
          if (sortedComponents.length === 1) {
            const singleComp = sortedComponents[0];
            const totalInputs = singleComp.inputs?.length || 0;
            const externalInputs = externalInputCounts.get(singleComp.id) || 0;

            if (totalInputs === 1 && externalInputs === 0) {
              const internalConnections = connections.filter(
                conn => groupComponentIds.has(conn.source) && conn.target === singleComp.id
              );

              if (internalConnections.length === 1) {
                const sourceId = internalConnections[0].source;
                const sourceZ = zValues.get(sourceId);
                if (sourceZ !== undefined) {
                  localZ = sourceZ;
                } else {
                  localZ = 0; // No external inputs, so start from 0
                }
              } else {
                localZ = 0; // No external inputs, so start from 0
              }
            } else {
              const totalInputs = singleComp.inputs?.length || 0;
              const internalInputs = totalInputs - externalInputs;
              localZ = externalInputs > 0 && internalInputs > 0 ? 1 : 0;
            }
          } else {
            const firstComponent = sortedComponents[0];
            const firstExternalInputs = externalInputCounts.get(firstComponent.id) || 0;
            const firstTotalInputs = firstComponent.inputs?.length || 0;
            const firstInternalInputs = firstTotalInputs - firstExternalInputs;
            localZ = firstExternalInputs > 0 && firstInternalInputs > 0 ? 1 : 0;
          }
        } else {
          const firstComponent = sortedComponents[0];
          const firstExternalInputs = externalInputCounts.get(firstComponent.id) || 0;
          const firstTotalInputs = firstComponent.inputs?.length || 0;
          const firstInternalInputs = firstTotalInputs - firstExternalInputs;
          localZ = firstExternalInputs > 0 && firstInternalInputs > 0 ? 1 : 0;
        }

        const usedLocalZAtThisDepth = new Set<number>();

        sortedComponents.forEach((comp, index) => {
          let assignedLocalZ: number;

          const totalInputs = comp.inputs?.length || 0;
          const externalInputs = externalInputCounts.get(comp.id) || 0;

          if (totalInputs === 1 && externalInputs === 0) {
            const internalConnections = connections.filter(
              conn => groupComponentIds.has(conn.source) && conn.target === comp.id
            );

            if (internalConnections.length === 1) {
              const sourceId = internalConnections[0].source;
              const sourceZ = zValues.get(sourceId);
              if (sourceZ !== undefined) {
                let candidateLocalZ = sourceZ;

                while (usedLocalZAtThisDepth.has(candidateLocalZ)) {
                  candidateLocalZ++;
                }

                assignedLocalZ = candidateLocalZ;
                zValues.set(comp.id, assignedLocalZ);
                usedLocalZAtThisDepth.add(assignedLocalZ);
                return; // Skip the default assignment
              }
            }
          }

          if (index === 0) {
            assignedLocalZ = localZ;
            while (usedLocalZAtThisDepth.has(assignedLocalZ)) {
              assignedLocalZ++;
            }
            localZ = assignedLocalZ; // Update localZ for subsequent components
          } else {
            localZ++;
            while (usedLocalZAtThisDepth.has(localZ)) {
              localZ++;
            }
            assignedLocalZ = localZ;
          }

          zValues.set(comp.id, assignedLocalZ);
          usedLocalZAtThisDepth.add(assignedLocalZ);
        });
      });
    }
  }

  const ungroupedComponents = components.filter(
    component =>
      !groups.some(group => {
        const groupComps = groupedComponents[group.id];
        return groupComps && groupComps.some(c => c.id === component.id);
      })
  );

  if (ungroupedComponents.length > 0) {
    const externalInputCounts = new Map<string, number>();
    ungroupedComponents.forEach(comp => {
      const externalInputs = connections.filter(
        conn =>
          conn.target === comp.id &&
          groups.some(group => groupedComponents[group.id]?.some(c => c.id === conn.source))
      );
      externalInputCounts.set(comp.id, externalInputs.length);
    });

    const depthGroups = new Map<number, VectorComponent[]>();
    ungroupedComponents.forEach(comp => {
      const depth = localDepths.get(comp.id) || 0;
      if (!depthGroups.has(depth)) {
        depthGroups.set(depth, []);
      }
      depthGroups.get(depth)!.push(comp);
    });

    const sortedDepths = Array.from(depthGroups.keys()).sort((a, b) => a - b);

    sortedDepths.forEach((currentDepth, depthIndex) => {
      const componentsAtDepth = depthGroups.get(currentDepth)!;

      const sortedComponents = componentsAtDepth.sort((a, b) => {
        const aExternalInputs = externalInputCounts.get(a.id) || 0;
        const bExternalInputs = externalInputCounts.get(b.id) || 0;
        if (aExternalInputs !== bExternalInputs) {
          return aExternalInputs - bExternalInputs;
        }
        return a.name.localeCompare(b.name);
      });

      let localZ = 0;

      if (depthIndex > 0) {
        if (sortedComponents.length === 1) {
          const singleComp = sortedComponents[0];
          const totalInputs = singleComp.inputs?.length || 0;
          const externalInputs = externalInputCounts.get(singleComp.id) || 0;

          if (totalInputs === 1 && externalInputs === 0) {
            const ungroupedIds = new Set(ungroupedComponents.map(c => c.id));
            const internalConnections = connections.filter(
              conn => ungroupedIds.has(conn.source) && conn.target === singleComp.id
            );

            if (internalConnections.length === 1) {
              const sourceId = internalConnections[0].source;
              const sourceZ = zValues.get(sourceId);
              if (sourceZ !== undefined) {
                localZ = sourceZ;
              } else {
                localZ = 0; // No external inputs, so start from 0
              }
            } else {
              localZ = 0; // No external inputs, so start from 0
            }
          } else {
            const totalInputs = singleComp.inputs?.length || 0;
            const internalInputs = totalInputs - externalInputs;
            localZ = externalInputs > 0 && internalInputs > 0 ? 1 : 0;
          }
        } else {
          const firstComponent = sortedComponents[0];
          const firstExternalInputs = externalInputCounts.get(firstComponent.id) || 0;
          const firstTotalInputs = firstComponent.inputs?.length || 0;
          const firstInternalInputs = firstTotalInputs - firstExternalInputs;
          localZ = firstExternalInputs > 0 && firstInternalInputs > 0 ? 1 : 0;
        }
      } else {
        const firstComponent = sortedComponents[0];
        const firstExternalInputs = externalInputCounts.get(firstComponent.id) || 0;
        const firstTotalInputs = firstComponent.inputs?.length || 0;
        const firstInternalInputs = firstTotalInputs - firstExternalInputs;
        localZ = firstExternalInputs > 0 && firstInternalInputs > 0 ? 1 : 0;
      }

      const usedLocalZAtThisDepth = new Set<number>();

      sortedComponents.forEach((comp, index) => {
        let assignedLocalZ: number;

        const totalInputs = comp.inputs?.length || 0;
        const externalInputs = externalInputCounts.get(comp.id) || 0;

        if (totalInputs === 1 && externalInputs === 0) {
          const ungroupedIds = new Set(ungroupedComponents.map(c => c.id));
          const internalConnections = connections.filter(
            conn => ungroupedIds.has(conn.source) && conn.target === comp.id
          );

          if (internalConnections.length === 1) {
            const sourceId = internalConnections[0].source;
            const sourceZ = zValues.get(sourceId);
            if (sourceZ !== undefined) {
              let candidateLocalZ = sourceZ;

              while (usedLocalZAtThisDepth.has(candidateLocalZ)) {
                candidateLocalZ++;
              }

              assignedLocalZ = candidateLocalZ;
              zValues.set(comp.id, assignedLocalZ);
              usedLocalZAtThisDepth.add(assignedLocalZ);
              return; // Skip the default assignment
            }
          }
        }

        if (index === 0) {
          assignedLocalZ = localZ;
          while (usedLocalZAtThisDepth.has(assignedLocalZ)) {
            assignedLocalZ++;
          }
          localZ = assignedLocalZ; // Update localZ for subsequent components
        } else {
          localZ++;
          while (usedLocalZAtThisDepth.has(localZ)) {
            localZ++;
          }
          assignedLocalZ = localZ;
        }

        zValues.set(comp.id, assignedLocalZ);
        usedLocalZAtThisDepth.add(assignedLocalZ);
      });
    });
  }

  return zValues;
};

/**
 * Create layout nodes with both local and global depth information
 */

/**
 * Calculate group grid dimensions (rows x columns)
 * Special handling for service groups which should be 1 row high
 */
const calculateGroupGridSize = (
  groupComponents: VectorComponent[],
  groupInfo: VectorGroup
): { rows: number; cols: number } => {
  if (groupComponents.length === 0) return { rows: 0, cols: 0 };

  if (groupInfo.type === 'service') {
    const gridPositions = groupComponents.map(c => ({
      x: Math.floor(c.position.x / 300),
      y: Math.floor(c.position.y / 150),
    }));

    const uniqueCols = [...new Set(gridPositions.map(p => p.x))].sort((a, b) => a - b);
    const uniqueRows = [...new Set(gridPositions.map(p => p.y))].sort((a, b) => a - b);

    const cols = uniqueCols.length > 0 ? Math.max(...uniqueCols) + 1 : groupComponents.length;
    const rows = uniqueRows.length > 0 ? Math.max(...uniqueRows) + 1 : 1;

    return { rows, cols };
  }

  const gridPositions = groupComponents.map(c => ({
    x: Math.floor(c.position.x / 300),
    y: Math.floor(c.position.y / 150),
  }));

  const uniqueCols = [...new Set(gridPositions.map(p => p.x))].sort((a, b) => a - b);
  const uniqueRows = [...new Set(gridPositions.map(p => p.y))].sort((a, b) => a - b);

  const cols = uniqueCols.length;
  const rows = uniqueRows.length;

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
  return connections.filter(
    conn => groupComponentIds.has(conn.source) && !groupComponentIds.has(conn.target)
  ).length;
};

/**
 * Align groups vertically based on type and outgoing connections
 */
const alignGroups = (
  groups: VectorGroup[],
  groupedComponents: { [groupId: string]: VectorComponent[] },
  connections: VectorConnection[],
  _groupDepths: Map<string, number>,
  globalDepths: Map<string, number>
): VectorGroup[] => {
  const GROUP_VERTICAL_SPACING = 200;
  const DEPTH_SPACING = 300; // Same as component positioning spacing
  const GROUP_PADDING = 50; // Padding for group positioning

  const calculateGroupX = (groupId: string): number => {
    const groupComps = groupedComponents[groupId] || [];
    if (groupComps.length === 0) return 0;

    const childDepths = groupComps.map(comp => globalDepths.get(comp.id) || 0);
    const minDepth = Math.min(...childDepths);
    return minDepth * DEPTH_SPACING - GROUP_PADDING;
  };

  const globalGroup = groups.find(g => g.name === 'Global' || g.id === 'Global');
  const serviceGroups = groups.filter(g => g.type === 'service');
  const otherGroups = groups.filter(
    g => g.type !== 'service' && g.name !== 'Global' && g.id !== 'Global'
  );

  const sortedServiceGroups = serviceGroups.sort((a, b) => {
    const aOutgoing = countGroupOutgoingConnections(groupedComponents[a.id] || [], connections);
    const bOutgoing = countGroupOutgoingConnections(groupedComponents[b.id] || [], connections);
    return aOutgoing - bOutgoing;
  });

  const sortedOtherGroups = otherGroups.sort((a, b) => {
    const aOutgoing = countGroupOutgoingConnections(groupedComponents[a.id] || [], connections);
    const bOutgoing = countGroupOutgoingConnections(groupedComponents[b.id] || [], connections);
    return aOutgoing - bOutgoing;
  });

  const alignedGroups: VectorGroup[] = [];
  let currentY = 0;

  if (globalGroup) {
    const groupX = calculateGroupX(globalGroup.id);
    alignedGroups.push({
      ...globalGroup,
      position: { x: groupX, y: currentY },
    });

    const groupHeight = globalGroup.size?.height || 180;
    currentY += groupHeight + GROUP_VERTICAL_SPACING;
  }

  for (const group of sortedServiceGroups) {
    const groupX = calculateGroupX(group.id);
    alignedGroups.push({
      ...group,
      position: { x: groupX, y: currentY },
    });

    const groupHeight = group.size?.height || 180;
    currentY += groupHeight + GROUP_VERTICAL_SPACING;
  }

  for (const group of sortedOtherGroups) {
    const groupX = calculateGroupX(group.id);
    alignedGroups.push({
      ...group,
      position: { x: groupX, y: currentY },
    });

    const groupHeight = group.size?.height || 180;
    currentY += groupHeight + GROUP_VERTICAL_SPACING;
  }

  return alignedGroups;
};

/**
 * Layout components within a single group using global depths
 */
const layoutGroupComponents = async (
  groupComponents: VectorComponent[],
  _connections: VectorConnection[],
  _groupInfo: VectorGroup,
  _localDepths: Map<string, number>,
  globalDepths: Map<string, number>,
  zValues: Map<string, number>,
  _groupDepths: Map<string, number>
): Promise<VectorComponent[]> => {
  if (groupComponents.length === 0) return [];

  const sortedComponents = groupComponents.sort((a, b) => {
    const aDepth = globalDepths.get(a.id) || 0;
    const bDepth = globalDepths.get(b.id) || 0;
    return aDepth - bDepth;
  });

  const positionedComponents = sortedComponents.map(component => {
    const componentGlobalDepth = globalDepths.get(component.id) || 0;
    const componentLocalZ = zValues.get(component.id) || 0;
    return {
      ...component,
      position: {
        x: componentGlobalDepth * 300,
        y: componentLocalZ * 150,
      },
    };
  });

  return positionedComponents;
};

/**
 * Depth-based layout algorithm
 */
export const arrangeComponentsDepthBased = async (
  components: VectorComponent[],
  connections: VectorConnection[],
  groups: VectorGroup[]
): Promise<{ components: VectorComponent[]; groups: VectorGroup[] }> => {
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
      size: { width: 400, height: 300 },
    });
  }

  const globalDepths = calculateGlobalDepths(components, connections, extendedGroups);
  const groupedComponents = groupComponents(components, extendedGroups);
  const groupDepths = calculateGroupDepths(
    components,
    connections,
    extendedGroups,
    globalDepths,
    groupedComponents
  );
  const localDepths = calculateLocalDepths(
    components,
    connections,
    extendedGroups,
    groupedComponents
  );
  const zValues = calculateZ(
    components,
    connections,
    localDepths,
    extendedGroups,
    groupedComponents
  );

  const allLayoutedComponents: VectorComponent[] = [];
  const layoutedGroupInfo: VectorGroup[] = [];

  for (const group of extendedGroups) {
    const groupComponents = groupedComponents[group.id] || [];
    if (groupComponents.length === 0) {
      continue;
    }

    const layoutedGroupComponents = await layoutGroupComponents(
      groupComponents,
      connections,
      group,
      localDepths,
      globalDepths,
      zValues,
      groupDepths
    );

    const gridSize = calculateGroupGridSize(layoutedGroupComponents, group);

    layoutedGroupInfo.push({
      ...group,
      position: { x: 0, y: 0 },
      size: {
        width: Math.max(gridSize.cols * 300, 400),
        height: Math.max(gridSize.rows * 150, 200),
      },
    });

    allLayoutedComponents.push(...layoutedGroupComponents);
  }

  const alignedGroups = alignGroups(
    layoutedGroupInfo,
    groupedComponents,
    connections,
    groupDepths,
    globalDepths
  );

  const finalComponents: VectorComponent[] = [];
  const finalGroups: VectorGroup[] = [];
  const GROUP_PADDING = 50; // Padding inside groups
  const GROUP_TOP_PADDING = 50; // Space from group border to first row of children
  const GROUP_VERTICAL_SPACING = 50; // Space between groups

  const sortedAlignedGroups = [...alignedGroups].sort((a, b) => {
    if (a.name === 'Global') return -1;
    if (b.name === 'Global') return 1;

    return a.position!.y - b.position!.y;
  });

  let cumulativeGroupZ = 0; // Start with no initial offset

  for (const group of sortedAlignedGroups) {
    const groupComponents = groupedComponents[group.id] || [];
    const groupLayoutedComponents = allLayoutedComponents.filter(c =>
      groupComponents.some(gc => gc.id === c.id)
    );

    if (groupLayoutedComponents.length > 0) {
      const componentsWithGroupZ = groupLayoutedComponents.map(comp => ({
        ...comp,
        position: {
          x: comp.position.x, // Use only the global depth-based X position, no group offset
          y: comp.position.y + cumulativeGroupZ + GROUP_TOP_PADDING,
        },
      }));

      finalComponents.push(...componentsWithGroupZ);

      const nodeWidth = 200;
      const nodeHeight = 80;

      const finalPositions = componentsWithGroupZ.map(c => c.position);
      const minX = Math.min(...finalPositions.map(p => p.x));
      const minY = Math.min(...finalPositions.map(p => p.y));
      const maxX = Math.max(...finalPositions.map(p => p.x + nodeWidth));
      const maxY = Math.max(...finalPositions.map(p => p.y + nodeHeight));

      const groupBounds = {
        x: minX - GROUP_PADDING,
        y: minY - GROUP_PADDING,
        width: maxX - minX + GROUP_PADDING * 2,
        height: maxY - minY + GROUP_PADDING * 2,
      };

      finalGroups.push({
        ...group,
        position: { x: groupBounds.x, y: groupBounds.y },
        size: { width: groupBounds.width, height: groupBounds.height },
      });

      cumulativeGroupZ += groupBounds.height + GROUP_VERTICAL_SPACING;
    } else {
      finalGroups.push(group);
    }
  }

  return {
    components: finalComponents,
    groups: finalGroups,
  };
};
