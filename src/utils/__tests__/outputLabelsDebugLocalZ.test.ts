import { describe, test, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { parseVectorToml } from '../tomlParser';
import { calculateLocalDepths, calculateZ } from '../depthBasedLayout';
import { groupComponents } from '../groupUtils';

describe('output_labels_debug Local Z', () => {
  test('output_labels_debug should have Local Z > 0 due to external input', async () => {
    const tomlPath = join(process.cwd(), 'public', 'vector.toml');
    const tomlContent = readFileSync(tomlPath, 'utf-8');
    const pipeline = await parseVectorToml(tomlContent);

    const outputLabels = pipeline.components.find(c => c.id === 'output_labels');
    const outputLabelsDebug = pipeline.components.find(c => c.id === 'output_labels_debug');

    expect(outputLabels).toBeDefined();
    expect(outputLabelsDebug).toBeDefined();

    const extendedGroups = [...pipeline.groups];
    if (!pipeline.groups.some(g => g.name === 'Global' || g.id === 'Global')) {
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

    const groupedComponents = groupComponents(pipeline.components, extendedGroups);

    const outputLabelsGroup = Object.keys(groupedComponents).find(groupId =>
      groupedComponents[groupId]?.some(c => c.id === 'output_labels')
    );
    const outputLabelsDebugGroup = Object.keys(groupedComponents).find(groupId =>
      groupedComponents[groupId]?.some(c => c.id === 'output_labels_debug')
    );

    expect(outputLabelsGroup).toBe('Global');
    expect(outputLabelsDebugGroup).toBe('debug_subsystem');

    const externalConnection = pipeline.connections.find(
      conn => conn.source === 'output_labels' && conn.target === 'output_labels_debug'
    );
    expect(externalConnection).toBeDefined();

    const localDepths = calculateLocalDepths(
      pipeline.components,
      pipeline.connections,
      extendedGroups,
      groupedComponents
    );
    const zValues = calculateZ(
      pipeline.components,
      pipeline.connections,
      localDepths,
      extendedGroups,
      groupedComponents
    );

    const outputLabelsDebugZ = zValues.get('output_labels_debug') ?? -1;

    expect(outputLabelsDebugZ).toBeGreaterThan(0);
  });
});
