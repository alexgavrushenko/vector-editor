import { describe, test, expect } from 'vitest';
import { calculateLocalDepths, calculateZ } from '../depthBasedLayout';
import { groupComponents } from '../groupUtils';
import type { VectorComponent, VectorConnection, VectorGroup } from '../../types/vector';

describe('Single External Input Local Z Calculation', () => {
  const testComponents: VectorComponent[] = [
    {
      id: 'send_to_logformatter',
      name: 'send_to_logformatter',
      type: 'sink',
      subtype: 'socket',
      position: { x: 0, y: 0 },
      config: {},
      inputs: ['external_source'], // Single external input only
    },
    {
      id: 'logformatter_output',
      name: 'logformatter_output',
      type: 'source',
      subtype: 'socket',
      position: { x: 0, y: 0 },
      config: {},
      inputs: [], // No inputs at all
    },
    {
      id: 'intermediate_component',
      name: 'intermediate_component',
      type: 'transform',
      subtype: 'remap',
      position: { x: 0, y: 0 },
      config: {},
      inputs: ['logformatter_output'], // Internal input from logformatter_output
    },
  ];

  const testConnections: VectorConnection[] = [
    {
      id: 'external_source-send_to_logformatter',
      source: 'external_source', // External source (not in service group)
      target: 'send_to_logformatter',
    },
    {
      id: 'logformatter_output-intermediate_component',
      source: 'logformatter_output',
      target: 'intermediate_component',
    },
  ];

  const testGroups: VectorGroup[] = [
    {
      id: 'service',
      name: 'service',
      type: 'service',
      match_type: 'source,sink,transform,route',
      match_name: '*',
      description: 'Logformatter service group',
      position: { x: 0, y: 0 },
      size: { width: 400, height: 300 },
    },
  ];

  test('components with different input characteristics should get appropriate localZ values', () => {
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

    const sendToLogformatterZ = zValues.get('send_to_logformatter') ?? -1;
    const logformatterOutputZ = zValues.get('logformatter_output') ?? -1;
    const sendDepth = localDepths.get('send_to_logformatter') ?? -1;
    const outputDepth = localDepths.get('logformatter_output') ?? -1;

    expect(sendDepth).toBe(outputDepth);

    expect(sendToLogformatterZ).toBe(0);
    expect(logformatterOutputZ).toBe(0);
  });

  test('logformatter_output with no inputs should have localZ = 0', () => {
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

    const logformatterOutputZ = zValues.get('logformatter_output') ?? -1;

    expect(logformatterOutputZ).toBe(0);
  });

  test('send_to_logformatter alone at its depth should have localZ = 0', () => {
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

    const sendToLogformatterZ = zValues.get('send_to_logformatter') ?? -1;
    const logformatterOutputZ = zValues.get('logformatter_output') ?? -1;
    const intermediateZ = zValues.get('intermediate_component') ?? -1;

    const sendToLogformatterDepth = localDepths.get('send_to_logformatter') ?? -1;
    const logformatterOutputDepth = localDepths.get('logformatter_output') ?? -1;
    const intermediateDepth = localDepths.get('intermediate_component') ?? -1;

    expect(logformatterOutputDepth).toBe(0);
    expect(intermediateDepth).toBe(1);

    expect(sendToLogformatterDepth).toBe(0);

    expect(sendToLogformatterZ).toBeGreaterThanOrEqual(0);
    expect(logformatterOutputZ).toBeGreaterThanOrEqual(0);

    expect(intermediateZ).toBe(0);
  });
});
