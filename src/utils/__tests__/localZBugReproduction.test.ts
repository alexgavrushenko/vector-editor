import { describe, test, expect } from 'vitest';
import { calculateGlobalDepths, calculateLocalDepths, calculateZ } from '../depthBasedLayout';
import { groupComponents } from '../groupUtils';
import type { VectorComponent, VectorConnection, VectorGroup } from '../../types/vector';

describe('Local Z Bug Reproduction', () => {
  const mockComponents: VectorComponent[] = [
    {
      id: 'fluent_operator_input',
      name: 'fluent_operator_input',
      type: 'source',
      subtype: 'http_server',
      position: { x: 0, y: 0 },
      config: {},
      inputs: [],
    },
    {
      id: 'fluent_operator_remap',
      name: 'fluent_operator_remap',
      type: 'transform',
      subtype: 'remap',
      position: { x: 0, y: 0 },
      config: {},
      inputs: ['fluent_operator_input'],
    },
    {
      id: 'route_pipeline',
      name: 'route_pipeline',
      type: 'transform',
      subtype: 'route',
      position: { x: 0, y: 0 },
      config: {
        logformatter: '.kubernetes.labels."logs.wargaming.io/logformatter" == "true"',
        bypass: '.kubernetes.labels."logs.wargaming.io/logformatter" != "true"',
      },
      inputs: ['fluent_operator_remap'],
      outputs: ['logformatter', 'bypass'],
    },
    {
      id: 'tag_dropped_logs',
      name: 'tag_dropped_logs',
      type: 'transform',
      subtype: 'remap',
      position: { x: 0, y: 0 },
      config: {},
      inputs: ['*.dropped'], // This creates a wildcard connection
    },
  ];

  const mockConnections: VectorConnection[] = [
    {
      id: 'fluent_operator_input-fluent_operator_remap',
      source: 'fluent_operator_input',
      target: 'fluent_operator_remap',
    },
    {
      id: 'fluent_operator_remap-route_pipeline',
      source: 'fluent_operator_remap',
      target: 'route_pipeline',
    },
    {
      id: 'fluent_operator_remap.dropped-tag_dropped_logs',
      source: 'fluent_operator_remap',
      target: 'tag_dropped_logs',
      sourceHandle: 'dropped',
    },
  ];

  const groups: VectorGroup[] = [
    {
      id: 'Global',
      name: 'Global',
      type: 'subsystem',
      match_type: 'source,sink,transform,route',
      match_name: '*',
      description: 'Global group for all ungrouped components',
      position: { x: 0, y: 0 },
      size: { width: 400, height: 300 },
    },
  ];

  test('reproduces the Local Z bug where two components at same depth have same localZ', () => {
    const groupedComponents = groupComponents(mockComponents, groups);

    const globalDepths = calculateGlobalDepths(mockComponents, mockConnections, groups);
    const localDepths = calculateLocalDepths(
      mockComponents,
      mockConnections,
      groups,
      groupedComponents
    );
    const zValues = calculateZ(
      mockComponents,
      mockConnections,
      localDepths,
      groups,
      groupedComponents
    );

    const routePipelineGlobalDepth = globalDepths.get('route_pipeline') ?? -1;
    const tagDroppedLogsGlobalDepth = globalDepths.get('tag_dropped_logs') ?? -1;

    const routePipelineLocalDepth = localDepths.get('route_pipeline') ?? -1;
    const tagDroppedLogsLocalDepth = localDepths.get('tag_dropped_logs') ?? -1;

    const routePipelineLocalZ = zValues.get('route_pipeline') ?? -1;
    const tagDroppedLogsLocalZ = zValues.get('tag_dropped_logs') ?? -1;

    expect(routePipelineGlobalDepth).toBe(2); // After fluent_operator_input (0) -> fluent_operator_remap (1)
    expect(tagDroppedLogsGlobalDepth).toBe(2); // Receives from fluent_operator_remap.dropped which is at depth 1

    if (
      routePipelineLocalZ === tagDroppedLogsLocalZ &&
      routePipelineLocalDepth === tagDroppedLogsLocalDepth
    ) {
      expect(routePipelineLocalZ).not.toBe(tagDroppedLogsLocalZ);
    } else {
    }
  });

  test('components at same depth should have incrementally different localZ values', () => {
    const groupedComponents = groupComponents(mockComponents, groups);
    const localDepths = calculateLocalDepths(
      mockComponents,
      mockConnections,
      groups,
      groupedComponents
    );
    const zValues = calculateZ(
      mockComponents,
      mockConnections,
      localDepths,
      groups,
      groupedComponents
    );

    const depthGroups = new Map<number, string[]>();
    for (const [componentId, depth] of localDepths) {
      if (!depthGroups.has(depth)) {
        depthGroups.set(depth, []);
      }
      depthGroups.get(depth)!.push(componentId);
    }

    for (const [depth, componentIds] of depthGroups) {
      if (componentIds.length > 1) {
        const localZValues = componentIds.map(id => zValues.get(id) ?? -1);
        const uniqueLocalZValues = new Set(localZValues);
        expect(uniqueLocalZValues.size).toBe(componentIds.length);
      }
    }
  });
});
