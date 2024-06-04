import { describe, test, expect } from 'vitest';
import { arrangeComponentsSimpleGroups } from '../simpleGroupLayout';
import { calculateGlobalDepths } from '../depthBasedLayout';
import type { VectorComponent, VectorConnection, VectorGroup } from '../../types/vector';

describe('Group Positioning', () => {
  const testComponents: VectorComponent[] = [
    {
      id: 'source_global',
      name: 'source_global',
      type: 'source',
      subtype: 'http_server',
      position: { x: 0, y: 0 },
      config: {},
      inputs: [],
    },
    {
      id: 'transform_global',
      name: 'transform_global',
      type: 'transform',
      subtype: 'remap',
      position: { x: 0, y: 0 },
      config: {},
      inputs: ['source_global'],
    },
    {
      id: 'output_labels',
      name: 'output_labels',
      type: 'transform',
      subtype: 'remap',
      position: { x: 0, y: 0 },
      config: {},
      inputs: ['transform_global'],
    },
    {
      id: 'output_labels_debug',
      name: 'output_labels_debug',
      type: 'transform',
      subtype: 'filter',
      position: { x: 0, y: 0 },
      config: {},
      inputs: ['output_labels'], // External input from Global group
    },
    {
      id: 'another_debug',
      name: 'another_debug',
      type: 'transform',
      subtype: 'remap',
      position: { x: 0, y: 0 },
      config: {},
      inputs: ['output_labels_debug'],
    },
  ];

  const testConnections: VectorConnection[] = [
    {
      id: 'source_global-transform_global',
      source: 'source_global',
      target: 'transform_global',
    },
    {
      id: 'transform_global-output_labels',
      source: 'transform_global',
      target: 'output_labels',
    },
    {
      id: 'output_labels-output_labels_debug',
      source: 'output_labels',
      target: 'output_labels_debug',
    },
    {
      id: 'output_labels_debug-another_debug',
      source: 'output_labels_debug',
      target: 'another_debug',
    },
  ];

  const testGroups: VectorGroup[] = [
    {
      id: 'debug_subsystem',
      name: 'debug_subsystem',
      type: 'subsystem',
      match_type: 'source,sink,transform,route',
      match_name: '*debug*',
      description: 'Debug subsystem components',
      position: { x: 0, y: 0 },
      size: { width: 400, height: 300 },
    },
  ];

  test('group X position should equal min(childDepths) * 300 - 50', async () => {
    const result = await arrangeComponentsSimpleGroups(testComponents, testConnections, testGroups);
    const depths = calculateGlobalDepths(testComponents, testConnections, testGroups);

    const globalGroup = result.groups.find(g => g.name === 'Global' || g.id === 'Global');
    const debugGroup = result.groups.find(g => g.name === 'debug_subsystem');

    expect(globalGroup).toBeDefined();
    expect(debugGroup).toBeDefined();

    const globalExpectedX = 0 * 300 - 50;

    const debugExpectedX = 3 * 300 - 50;

    expect(globalGroup!.position!.x).toBe(globalExpectedX);
    expect(debugGroup!.position!.x).toBe(debugExpectedX);

    expect(debugGroup!.position!.x).toBeGreaterThan(globalGroup!.position!.x);
  });

  test('verify component depths are calculated correctly', () => {
    const depths = calculateGlobalDepths(testComponents, testConnections, testGroups);

    expect(depths.get('source_global')).toBe(0);
    expect(depths.get('transform_global')).toBe(1);
    expect(depths.get('output_labels')).toBe(2);
    expect(depths.get('output_labels_debug')).toBe(3); // External input from output_labels
    expect(depths.get('another_debug')).toBe(4);
  });
});
