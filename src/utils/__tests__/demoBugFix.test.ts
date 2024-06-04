import { describe, test, expect } from 'vitest';
import { parseVectorToml } from '../tomlParser';
import { calculateGlobalDepths, calculateLocalDepths, calculateZ } from '../depthBasedLayout';
import { groupComponents } from '../groupUtils';
import * as fs from 'fs';
import * as path from 'path';

describe('Demo Data Bug Fix', () => {
  test('should fix Local Z conflicts in demo vector.toml', async () => {
    const demoPath = path.join(process.cwd(), 'public', 'vector.toml');
    const demoContent = fs.readFileSync(demoPath, 'utf8');

    const pipeline = await parseVectorToml(demoContent);

    const groupedComponents = groupComponents(pipeline.components, pipeline.groups);
    const globalDepths = calculateGlobalDepths(
      pipeline.components,
      pipeline.connections,
      pipeline.groups
    );
    const localDepths = calculateLocalDepths(
      pipeline.components,
      pipeline.connections,
      pipeline.groups,
      groupedComponents
    );
    const zValues = calculateZ(
      pipeline.components,
      pipeline.connections,
      localDepths,
      pipeline.groups,
      groupedComponents
    );

    const componentsWithDetails = pipeline.components.map(comp => ({
      id: comp.id,
      name: comp.name,
      globalDepth: globalDepths.get(comp.id) ?? -1,
      localDepth: localDepths.get(comp.id) ?? -1,
      localZ: zValues.get(comp.id) ?? -1,
      inputs: comp.inputs?.length || 0,
    }));

    const depthGroups = new Map<number, typeof componentsWithDetails>();
    componentsWithDetails.forEach(comp => {
      const depth = comp.localDepth;
      if (!depthGroups.has(depth)) {
        depthGroups.set(depth, []);
      }
      depthGroups.get(depth)!.push(comp);
    });

    for (const [depth, components] of depthGroups) {
      if (components.length > 1) {
      }
    }

    const routePipeline = componentsWithDetails.find(c => c.name === 'route_pipeline');
    const tagDroppedLogs = componentsWithDetails.find(c => c.name === 'tag_dropped_logs');

    if (routePipeline && tagDroppedLogs) {
      if (routePipeline.localDepth === tagDroppedLogs.localDepth) {
        expect(routePipeline.localZ).not.toBe(tagDroppedLogs.localZ);
      }
    }

    const componentsByGroup = new Map<string, typeof componentsWithDetails>();

    for (const comp of componentsWithDetails) {
      let componentGroup = 'Global'; // Default group

      for (const group of pipeline.groups) {
        const groupComps = groupedComponents[group.id] || [];
        if (groupComps.some(gc => gc.id === comp.id)) {
          componentGroup = group.id;
          break;
        }
      }

      if (!componentsByGroup.has(componentGroup)) {
        componentsByGroup.set(componentGroup, []);
      }
      componentsByGroup.get(componentGroup)!.push(comp);
    }

    for (const [groupId, groupComponents] of componentsByGroup) {
      const depthGroupsInGroup = new Map<number, typeof componentsWithDetails>();
      groupComponents.forEach(comp => {
        const depth = comp.localDepth;
        if (!depthGroupsInGroup.has(depth)) {
          depthGroupsInGroup.set(depth, []);
        }
        depthGroupsInGroup.get(depth)!.push(comp);
      });

      for (const [depth, components] of depthGroupsInGroup) {
        if (components.length > 1) {
          const localZValues = components.map(c => c.localZ);
          const uniqueLocalZValues = new Set(localZValues);

          if (uniqueLocalZValues.size !== components.length) {
            const localZCounts = new Map<number, string[]>();
            components.forEach(comp => {
              if (!localZCounts.has(comp.localZ)) {
                localZCounts.set(comp.localZ, []);
              }
              localZCounts.get(comp.localZ)!.push(comp.name);
            });
          }

          expect(uniqueLocalZValues.size).toBe(components.length);
        }
      }
    }
  });
});
