import { describe, test, expect } from 'vitest';
import { calculateGlobalDepths, calculateZ, calculateLocalDepths } from '../depthBasedLayout';
import { groupComponents } from '../groupUtils';
import type { VectorComponent, VectorConnection, VectorGroup } from '../../types/vector';

describe('Group Links Depth Calculation', () => {
  const testComponents: VectorComponent[] = [
    {
      id: 'send_to_logformatter',
      name: 'send_to_logformatter',
      type: 'sink',
      subtype: 'socket',
      position: { x: 0, y: 0 },
      config: {},
      inputs: ['route_pipeline.logformatter'], // Input from outside the group
    },
    {
      id: 'logformatter_output',
      name: 'logformatter_output',
      type: 'source',
      subtype: 'socket',
      position: { x: 0, y: 0 },
      config: {},
      inputs: [], // No regular inputs - gets input via group link
    },
  ];

  const testConnections: VectorConnection[] = [
    {
      id: 'route_pipeline.logformatter-send_to_logformatter',
      source: 'route_pipeline.logformatter', // External source
      target: 'send_to_logformatter',
    },
  ];

  const testGroups: VectorGroup[] = [
    {
      id: 'logformatter',
      name: 'logformatter',
      type: 'service',
      match_type: 'source,sink,transform,route',
      match_name: '*logformatter*',
      description: 'External logformatter service with input sink and output source',
      position: { x: 0, y: 0 },
      size: { width: 400, height: 300 },
      links: [
        {
          from: 'send_to_logformatter',
          to: 'logformatter_output',
          type: 'external pipeline',
        },
      ],
    },
  ];

  test('logformatter_output should have deeper depth than send_to_logformatter due to group link', () => {
    const globalDepths = calculateGlobalDepths(testComponents, testConnections, testGroups);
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

    const sendToLogformatterDepth = globalDepths.get('send_to_logformatter') ?? -1;
    const logformatterOutputDepth = globalDepths.get('logformatter_output') ?? -1;
    const sendToLogformatterLocalDepth = localDepths.get('send_to_logformatter') ?? -1;
    const logformatterOutputLocalDepth = localDepths.get('logformatter_output') ?? -1;
    const sendToLogformatterZ = zValues.get('send_to_logformatter') ?? -1;
    const logformatterOutputZ = zValues.get('logformatter_output') ?? -1;

    expect(sendToLogformatterDepth).toBeGreaterThanOrEqual(0);

    expect(logformatterOutputDepth).toBeGreaterThan(sendToLogformatterDepth);

    expect(sendToLogformatterZ).toBe(0);

    expect(logformatterOutputZ).toBe(0);
  });

  test('group link should be processed correctly in depth calculation', () => {
    const groupLinkConnections: any[] = [];
    for (const group of testGroups) {
      if (group.links) {
        for (const link of group.links) {
          const groupLinkConn = {
            id: `group-link-${link.from}-${link.to}`,
            source: link.from,
            target: link.to,
            sourceHandle: 'output',
            targetHandle: 'input',
          };
          groupLinkConnections.push(groupLinkConn);
        }
      }
    }

    const allConnections = [...testConnections, ...groupLinkConnections];

    const oldSources = testComponents.filter(
      comp => !allConnections.some(conn => conn.target === comp.id)
    );

    const componentIds = new Set(testComponents.map(c => c.id));
    const newSources = testComponents.filter(
      comp => !allConnections.some(conn => conn.target === comp.id && componentIds.has(conn.source))
    );

    const globalDepths = calculateGlobalDepths(testComponents, testConnections, testGroups);

    const sendToLogformatterDepth = globalDepths.get('send_to_logformatter') ?? -1;
    const logformatterOutputDepth = globalDepths.get('logformatter_output') ?? -1;

    expect(logformatterOutputDepth).toBe(sendToLogformatterDepth + 1);
  });
});
