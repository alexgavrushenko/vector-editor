import { describe, test, expect } from 'vitest';
import { calculateLocalDepths, calculateZ } from '../depthBasedLayout';
import { groupComponents } from '../groupUtils';
import type { VectorComponent, VectorConnection, VectorGroup } from '../../types/vector';

describe('Isolated Component Local Z Calculation', () => {
  const testComponents: VectorComponent[] = [
    {
      id: 'logformatter_output',
      name: 'logformatter_output',
      type: 'source',
      subtype: 'socket',
      position: { x: 0, y: 0 },
      config: {},
      inputs: [], // No inputs - should be at depth 0
    },
    {
      id: 'some_transform',
      name: 'some_transform',
      type: 'transform',
      subtype: 'remap',
      position: { x: 0, y: 0 },
      config: {},
      inputs: ['logformatter_output'], // Internal input - should be at depth 1
    },
    {
      id: 'another_transform',
      name: 'another_transform',
      type: 'transform',
      subtype: 'filter',
      position: { x: 0, y: 0 },
      config: {},
      inputs: ['some_transform'], // Internal input - should be at depth 2
    },
    {
      id: 'send_to_logformatter',
      name: 'send_to_logformatter',
      type: 'sink',
      subtype: 'socket',
      position: { x: 0, y: 0 },
      config: {},
      inputs: ['another_transform'], // Internal input - should be at depth 3
    },
  ];

  const testConnections: VectorConnection[] = [
    {
      id: 'logformatter_output-some_transform',
      source: 'logformatter_output',
      target: 'some_transform',
    },
    {
      id: 'some_transform-another_transform',
      source: 'some_transform',
      target: 'another_transform',
    },
    {
      id: 'another_transform-send_to_logformatter',
      source: 'another_transform',
      target: 'send_to_logformatter',
    },
  ];

  const testGroups: VectorGroup[] = [
    {
      id: 'service',
      name: 'service',
      type: 'service',
      match_type: 'source,sink,transform,route',
      match_name: '*',
      description: 'Service group',
      position: { x: 0, y: 0 },
      size: { width: 400, height: 300 },
    },
  ];

  test('each component alone at its depth should have localZ = 0', () => {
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
    const someTransformZ = zValues.get('some_transform') ?? -1;
    const anotherTransformZ = zValues.get('another_transform') ?? -1;
    const sendToLogformatterZ = zValues.get('send_to_logformatter') ?? -1;

    const logformatterOutputDepth = localDepths.get('logformatter_output') ?? -1;
    const someTransformDepth = localDepths.get('some_transform') ?? -1;
    const anotherTransformDepth = localDepths.get('another_transform') ?? -1;
    const sendToLogformatterDepth = localDepths.get('send_to_logformatter') ?? -1;

    expect(logformatterOutputDepth).toBe(0);
    expect(someTransformDepth).toBe(1);
    expect(anotherTransformDepth).toBe(2);
    expect(sendToLogformatterDepth).toBe(3);

    expect(logformatterOutputZ).toBe(0);
    expect(someTransformZ).toBe(0);
    expect(anotherTransformZ).toBe(0);
    expect(sendToLogformatterZ).toBe(0);
  });

  test('component with single external input alone at depth should have localZ = 0', () => {
    const testComponentsWithExternal: VectorComponent[] = [
      ...testComponents,
      {
        id: 'external_sink',
        name: 'external_sink',
        type: 'sink',
        subtype: 'loki',
        position: { x: 0, y: 0 },
        config: {},
        inputs: ['external_source'], // External input only - should be at depth 0 but different position
      },
    ];

    const testConnectionsWithExternal: VectorConnection[] = [
      ...testConnections,
      {
        id: 'external_source-external_sink',
        source: 'external_source', // External source
        target: 'external_sink',
      },
    ];

    const groupedComponents = groupComponents(testComponentsWithExternal, testGroups);
    const localDepths = calculateLocalDepths(
      testComponentsWithExternal,
      testConnectionsWithExternal,
      testGroups,
      groupedComponents
    );
    const zValues = calculateZ(
      testComponentsWithExternal,
      testConnectionsWithExternal,
      localDepths,
      testGroups,
      groupedComponents
    );

    const externalSinkZ = zValues.get('external_sink') ?? -1;
    const externalSinkDepth = localDepths.get('external_sink') ?? -1;
    const logformatterOutputZ = zValues.get('logformatter_output') ?? -1;
    const logformatterOutputDepth = localDepths.get('logformatter_output') ?? -1;

    expect(externalSinkDepth).toBe(0);
    expect(logformatterOutputDepth).toBe(0);

    expect(externalSinkZ).toBe(0);
    expect(logformatterOutputZ).toBe(0);
  });
});
