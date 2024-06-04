import { describe, test, expect } from 'vitest';
import { calculateLocalDepths, calculateZ } from '../depthBasedLayout';
import { groupComponents } from '../groupUtils';
import type { VectorComponent, VectorConnection, VectorGroup } from '../../types/vector';

describe('Output Local Z Calculation', () => {
  const testComponents: VectorComponent[] = [
    {
      id: 'prepare_output',
      name: 'prepare_output',
      type: 'transform',
      subtype: 'remap',
      position: { x: 0, y: 0 },
      config: {},
      inputs: ['route_pipeline.bypass', 'logformatter_output'], // External inputs from other groups
    },
    {
      id: 'set_output_sink_type',
      name: 'set_output_sink_type',
      type: 'transform',
      subtype: 'remap',
      position: { x: 0, y: 0 },
      config: { source: '.sink_type = "loki"' },
      inputs: ['prepare_output'], // Internal input only
    },
    {
      id: 'output_labels',
      name: 'output_labels',
      type: 'transform',
      subtype: 'remap',
      position: { x: 0, y: 0 },
      config: { file: '/vrl/labels.vrl' },
      inputs: ['set_output_sink_type'], // Internal input only
    },
  ];

  const testConnections: VectorConnection[] = [
    {
      id: 'route_pipeline.bypass-prepare_output',
      source: 'route_pipeline.bypass', // External source
      target: 'prepare_output',
    },
    {
      id: 'logformatter_output-prepare_output',
      source: 'logformatter_output', // External source
      target: 'prepare_output',
    },
    {
      id: 'prepare_output-set_output_sink_type',
      source: 'prepare_output',
      target: 'set_output_sink_type',
    },
    {
      id: 'set_output_sink_type-output_labels',
      source: 'set_output_sink_type',
      target: 'output_labels',
    },
  ];

  const testGroups: VectorGroup[] = [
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

  test('set_output_sink_type localZ should equal prepare_output localZ', () => {
    const groupedComponents = groupComponents(testComponents, testGroups);
    const localDepths = calculateLocalDepths(
      testComponents,
      testConnections,
      testGroups,
      groupedComponents
    );
    const zValues = calculateZ(
      testComponents,
      testConnections,
      localDepths,
      testGroups,
      groupedComponents
    );

    const prepareOutputZ = zValues.get('prepare_output') ?? -1;
    const setOutputSinkTypeZ = zValues.get('set_output_sink_type') ?? -1;
    const outputLabelsZ = zValues.get('output_labels') ?? -1;

    expect(prepareOutputZ).toBe(0);

    expect(setOutputSinkTypeZ).toBe(0);

    expect(outputLabelsZ).toBe(0);

    expect(setOutputSinkTypeZ).toBe(prepareOutputZ);
    expect(outputLabelsZ).toBe(prepareOutputZ);

    expect(setOutputSinkTypeZ).toBe(outputLabelsZ);
  });

  test('components should be grouped in Global group', () => {
    const groupedComponents = groupComponents(testComponents, testGroups);

    const globalGroupComps = groupedComponents.Global;
    expect(globalGroupComps).toBeDefined();
    expect(globalGroupComps.length).toBe(3);

    const componentIds = globalGroupComps.map(c => c.id);
    expect(componentIds).toContain('prepare_output');
    expect(componentIds).toContain('set_output_sink_type');
    expect(componentIds).toContain('output_labels');
  });
});
