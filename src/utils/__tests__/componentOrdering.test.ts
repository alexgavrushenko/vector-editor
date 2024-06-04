import { describe, test, expect } from 'vitest';
import { calculateGlobalDepths } from '../depthBasedLayout';
import { arrangeComponentsSimpleGroups } from '../simpleGroupLayout';
import type { VectorComponent, VectorConnection, VectorGroup } from '../../types/vector';

describe('Component Ordering and Positioning', () => {
  const testComponents: VectorComponent[] = [
    {
      id: 'prepare_output',
      name: 'prepare_output',
      type: 'source',
      subtype: 'fluent',
      position: { x: 0, y: 0 },
      config: {},
      inputs: [],
    },
    {
      id: 'set_output_sink_type',
      name: 'set_output_sink_type',
      type: 'transform',
      subtype: 'remap',
      position: { x: 0, y: 0 },
      config: { source: '.sink_type = "loki"' },
      inputs: ['prepare_output'],
    },
    {
      id: 'output_labels',
      name: 'output_labels',
      type: 'transform',
      subtype: 'remap',
      position: { x: 0, y: 0 },
      config: { file: '/vrl/labels.vrl' },
      inputs: ['set_output_sink_type'],
    },
    {
      id: 'output_labels_debug',
      name: 'output_labels_debug',
      type: 'transform',
      subtype: 'filter',
      position: { x: 0, y: 0 },
      config: { condition: '.kubernetes.labels."logs.wargaming.io/debug" == "true"' },
      inputs: ['output_labels'],
    },
  ];

  const testConnections: VectorConnection[] = [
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
    {
      id: 'output_labels-output_labels_debug',
      source: 'output_labels',
      target: 'output_labels_debug',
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

  test('calculateGlobalDepths should assign correct depths', () => {
    const depths = calculateGlobalDepths(testComponents, testConnections, testGroups);

    const prepareOutputDepth = depths.get('prepare_output') ?? -1;
    const setOutputSinkTypeDepth = depths.get('set_output_sink_type') ?? -1;
    const outputLabelsDepth = depths.get('output_labels') ?? -1;
    const outputLabelsDebugDepth = depths.get('output_labels_debug') ?? -1;

    expect(prepareOutputDepth).toBe(0);
    expect(setOutputSinkTypeDepth).toBe(1);
    expect(outputLabelsDepth).toBe(2);
    expect(outputLabelsDebugDepth).toBe(3);

    expect(setOutputSinkTypeDepth).toBeGreaterThan(prepareOutputDepth);
    expect(outputLabelsDepth).toBeGreaterThan(setOutputSinkTypeDepth);
    expect(outputLabelsDebugDepth).toBeGreaterThan(outputLabelsDepth);
  });

  test('arrangeComponentsSimpleGroups should position components correctly', async () => {
    const result = await arrangeComponentsSimpleGroups(testComponents, testConnections, testGroups);

    const prepareOutput = result.components.find(c => c.id === 'prepare_output');
    const setOutputSinkType = result.components.find(c => c.id === 'set_output_sink_type');
    const outputLabels = result.components.find(c => c.id === 'output_labels');
    const outputLabelsDebug = result.components.find(c => c.id === 'output_labels_debug');

    expect(prepareOutput).toBeDefined();
    expect(setOutputSinkType).toBeDefined();
    expect(outputLabels).toBeDefined();
    expect(outputLabelsDebug).toBeDefined();

    expect(setOutputSinkType!.position.x).toBeGreaterThan(prepareOutput!.position.x);
    expect(outputLabels!.position.x).toBeGreaterThan(setOutputSinkType!.position.x);
    expect(outputLabelsDebug!.position.x).toBeGreaterThan(outputLabels!.position.x);
  });

  test('depth calculation should match X positioning', async () => {
    const depths = calculateGlobalDepths(testComponents, testConnections, testGroups);

    const result = await arrangeComponentsSimpleGroups(testComponents, testConnections, testGroups);

    const componentsByDepth = result.components
      .map(c => ({
        id: c.id,
        depth: depths.get(c.id) ?? 0,
        x: c.position.x,
      }))
      .sort((a, b) => a.depth - b.depth);

    for (let i = 1; i < componentsByDepth.length; i++) {
      const prev = componentsByDepth[i - 1];
      const curr = componentsByDepth[i];

      if (curr.depth > prev.depth) {
        expect(curr.x).toBeGreaterThan(prev.x);
      }
    }
  });

  test('demo issue: output_labels_debug should be positioned right of output_labels', async () => {
    const result = await arrangeComponentsSimpleGroups(testComponents, testConnections, testGroups);
    const depths = calculateGlobalDepths(testComponents, testConnections, testGroups);

    const outputLabels = result.components.find(c => c.id === 'output_labels');
    const outputLabelsDebug = result.components.find(c => c.id === 'output_labels_debug');

    const outputLabelsDepth = depths.get('output_labels') ?? 0;
    const outputLabelsDebugDepth = depths.get('output_labels_debug') ?? 0;

    expect(outputLabelsDebugDepth).toBeGreaterThan(outputLabelsDepth);

    expect(outputLabelsDebug!.position.x).toBeGreaterThan(outputLabels!.position.x);
  });
});
