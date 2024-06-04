import { describe, test, expect } from 'vitest';
import { calculateLocalDepths, calculateZ } from '../depthBasedLayout';
import { groupComponents } from '../groupUtils';
import type { VectorComponent, VectorConnection, VectorGroup } from '../../types/vector';

describe('Local Z Calculation', () => {
  const testComponents: VectorComponent[] = [
    {
      id: 'collect_debug',
      name: 'collect_debug',
      type: 'transform',
      subtype: 'remap',
      position: { x: 0, y: 0 },
      config: {},
      inputs: ['external_source'], // External input from outside debug group
    },
    {
      id: 'set_debug_sink_type',
      name: 'set_debug_sink_type',
      type: 'transform',
      subtype: 'remap',
      position: { x: 0, y: 0 },
      config: { source: '.sink_type = "loki_debug"' },
      inputs: ['collect_debug'], // Internal input from collect_debug
    },
    {
      id: 'prepare_debug_labels',
      name: 'prepare_debug_labels',
      type: 'transform',
      subtype: 'remap',
      position: { x: 0, y: 0 },
      config: {},
      inputs: ['set_debug_sink_type'], // Internal input from set_debug_sink_type
    },
  ];

  const testConnections: VectorConnection[] = [
    {
      id: 'external_source-collect_debug',
      source: 'external_source', // This is external to debug group
      target: 'collect_debug',
    },
    {
      id: 'collect_debug-set_debug_sink_type',
      source: 'collect_debug',
      target: 'set_debug_sink_type',
    },
    {
      id: 'set_debug_sink_type-prepare_debug_labels',
      source: 'set_debug_sink_type',
      target: 'prepare_debug_labels',
    },
  ];

  const testGroups: VectorGroup[] = [
    {
      id: 'debug_subsystem',
      name: 'debug_subsystem',
      type: 'subsystem',
      match_type: 'source,sink,transform,route',
      match_name: '*debug*',
      description: 'Debug and troubleshooting pipeline components',
      position: { x: 0, y: 0 },
      size: { width: 400, height: 300 },
    },
  ];

  test('should calculate correct Local Z for components with external inputs', () => {
    const extendedGroups = [
      ...testGroups,
      {
        id: 'Global',
        name: 'Global',
        type: 'subsystem' as const,
        match_type: 'source,sink,transform,route',
        match_name: '*',
        description: 'Global group for all ungrouped components',
        position: { x: 0, y: 0 },
        size: { width: 400, height: 300 },
      },
    ];

    const groupedComponents = groupComponents(testComponents, extendedGroups);
    const localDepths = calculateLocalDepths(
      testComponents,
      testConnections,
      extendedGroups,
      groupedComponents
    );
    const zValues = calculateZ(
      testComponents,
      testConnections,
      localDepths,
      extendedGroups,
      groupedComponents
    );

    const collectDebugZ = zValues.get('collect_debug') ?? -1;
    const setDebugSinkTypeZ = zValues.get('set_debug_sink_type') ?? -1;
    const prepareDebugLabelsZ = zValues.get('prepare_debug_labels') ?? -1;

    expect(collectDebugZ).toBe(0);

    expect(setDebugSinkTypeZ).toBe(0);

    expect(prepareDebugLabelsZ).toBe(0);

    expect(collectDebugZ).toBe(setDebugSinkTypeZ);
    expect(collectDebugZ).toBe(prepareDebugLabelsZ);
  });

  test('should handle multiple components with external inputs', () => {
    const multiExternalComponents = [
      ...testComponents,
      {
        id: 'another_debug_with_external',
        name: 'another_debug_with_external',
        type: 'transform' as const,
        subtype: 'filter',
        position: { x: 0, y: 0 },
        config: {},
        inputs: ['another_external_source'], // Different external input
      },
    ];

    const multiExternalConnections = [
      ...testConnections,
      {
        id: 'another_external_source-another_debug_with_external',
        source: 'another_external_source', // Another external source
        target: 'another_debug_with_external',
      },
    ];

    const extendedGroups = [
      ...testGroups,
      {
        id: 'Global',
        name: 'Global',
        type: 'subsystem' as const,
        match_type: 'source,sink,transform,route',
        match_name: '*',
        description: 'Global group for all ungrouped components',
        position: { x: 0, y: 0 },
        size: { width: 400, height: 300 },
      },
    ];

    const groupedComponents = groupComponents(multiExternalComponents, extendedGroups);
    const localDepths = calculateLocalDepths(
      multiExternalComponents,
      multiExternalConnections,
      extendedGroups,
      groupedComponents
    );
    const zValues = calculateZ(
      multiExternalComponents,
      multiExternalConnections,
      localDepths,
      extendedGroups,
      groupedComponents
    );

    const collectDebugZ = zValues.get('collect_debug') ?? -1;
    const anotherDebugZ = zValues.get('another_debug_with_external') ?? -1;

    expect(collectDebugZ).toBeGreaterThanOrEqual(0);
    expect(anotherDebugZ).toBeGreaterThanOrEqual(0);

    if (localDepths.get('collect_debug') === localDepths.get('another_debug_with_external')) {
      expect(anotherDebugZ).toBeLessThanOrEqual(collectDebugZ);
    }
  });

  test('should group components correctly', () => {
    const extendedGroups = [
      ...testGroups,
      {
        id: 'Global',
        name: 'Global',
        type: 'subsystem' as const,
        match_type: 'source,sink,transform,route',
        match_name: '*',
        description: 'Global group for all ungrouped components',
        position: { x: 0, y: 0 },
        size: { width: 400, height: 300 },
      },
    ];

    const groupedComponents = groupComponents(testComponents, extendedGroups);

    const debugGroupComps = groupedComponents.debug_subsystem;
    expect(debugGroupComps).toBeDefined();
    expect(debugGroupComps.length).toBe(3);

    const componentIds = debugGroupComps.map(c => c.id);
    expect(componentIds).toContain('collect_debug');
    expect(componentIds).toContain('set_debug_sink_type');
    expect(componentIds).toContain('prepare_debug_labels');
  });
});
