import { describe, it, expect, beforeEach } from 'vitest';
import type { VectorComponent, VectorConnection, VectorGroup } from '../../types/vector';
import { arrangeComponentsDepthBased } from '../depthBasedLayout';
import { groupComponents } from '../groupUtils';

describe('Depth-Based Layout', () => {
  let mockComponents: VectorComponent[];
  let mockConnections: VectorConnection[];
  let mockGroups: VectorGroup[];

  beforeEach(() => {
    mockComponents = [
      {
        id: 'fluent_operator_input',
        name: 'fluent_operator_input',
        type: 'source',
        subtype: 'fluent',
        position: { x: 0, y: 0 },
        inputs: [],
        outputs: ['default'],
        config: {},
      },
      {
        id: 'route_pipeline',
        name: 'route_pipeline',
        type: 'transform',
        subtype: 'route',
        position: { x: 0, y: 0 },
        inputs: ['default'],
        outputs: ['logformatter', 'bypass'],
        config: {},
      },
      {
        id: 'send_to_logformatter',
        name: 'send_to_logformatter',
        type: 'sink',
        subtype: 'socket',
        position: { x: 0, y: 0 },
        inputs: ['default'],
        outputs: [],
        config: {},
      },
      {
        id: 'logformatter_output',
        name: 'logformatter_output',
        type: 'source',
        subtype: 'socket',
        position: { x: 0, y: 0 },
        inputs: [],
        outputs: ['default'],
        config: {},
      },
      {
        id: 'logformatter_output_debug',
        name: 'logformatter_output_debug',
        type: 'transform',
        subtype: 'filter',
        position: { x: 0, y: 0 },
        inputs: ['default'],
        outputs: ['default'],
        config: {},
      },
      {
        id: 'tag_debug_from_logformatter_output_debug',
        name: 'tag_debug_from_logformatter_output_debug',
        type: 'transform',
        subtype: 'remap',
        position: { x: 0, y: 0 },
        inputs: ['default'],
        outputs: ['default'],
        config: {},
      },
      {
        id: 'loki_debug',
        name: 'loki_debug',
        type: 'sink',
        subtype: 'loki',
        position: { x: 0, y: 0 },
        inputs: ['default'],
        outputs: [],
        config: {},
      },
    ];

    mockConnections = [
      {
        id: 'conn1',
        source: 'fluent_operator_input',
        target: 'route_pipeline',
        sourceHandle: 'default',
        targetHandle: 'default',
      },
      {
        id: 'conn2',
        source: 'route_pipeline',
        target: 'send_to_logformatter',
        sourceHandle: 'logformatter',
        targetHandle: 'default',
      },
      {
        id: 'conn3',
        source: 'logformatter_output',
        target: 'logformatter_output_debug',
        sourceHandle: 'default',
        targetHandle: 'default',
      },
      {
        id: 'conn4',
        source: 'logformatter_output_debug',
        target: 'tag_debug_from_logformatter_output_debug',
        sourceHandle: 'default',
        targetHandle: 'default',
      },
      {
        id: 'conn5',
        source: 'tag_debug_from_logformatter_output_debug',
        target: 'loki_debug',
        sourceHandle: 'default',
        targetHandle: 'default',
      },
    ];

    mockGroups = [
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
  });

  describe('Component Grouping', () => {
    it('should assign components to correct groups based on pattern matching', () => {
      const groupedComponents = groupComponents(mockComponents, mockGroups);

      const debugNames = groupedComponents.debug_subsystem.map(c => c.name);
      expect(debugNames).toContain('logformatter_output_debug');
      expect(debugNames).toContain('tag_debug_from_logformatter_output_debug');
      expect(debugNames).toContain('loki_debug');

      const logformatterNames = groupedComponents.logformatter.map(c => c.name);
      expect(logformatterNames).toContain('send_to_logformatter');
      expect(logformatterNames).toContain('logformatter_output');

      expect(logformatterNames).not.toContain('logformatter_output_debug');
    });

    it('should create Global group for ungrouped components', () => {
      const result = groupComponents(mockComponents, mockGroups);

      expect(result.Global).toBeDefined();
      const globalNames = result.Global.map(c => c.name);
      expect(globalNames).toContain('fluent_operator_input');
      expect(globalNames).toContain('route_pipeline');
    });

    it('should handle components that match multiple groups', () => {
      const testComponent = {
        id: 'test_logformatter_debug_component',
        name: 'test_logformatter_debug_component',
        type: 'transform' as const,
        subtype: 'remap',
        position: { x: 0, y: 0 },
        inputs: ['default'],
        outputs: ['default'],
        config: {},
      };

      const testComponents = [...mockComponents, testComponent];
      const groupedComponents = groupComponents(testComponents, mockGroups);

      const debugNames = groupedComponents.debug_subsystem.map(c => c.name);
      const logformatterNames = groupedComponents.logformatter.map(c => c.name);
      expect(debugNames).toContain('test_logformatter_debug_component');
      expect(logformatterNames).not.toContain('test_logformatter_debug_component');
    });
  });

  describe('Layout Positioning', () => {
    it('should position groups horizontally based on depth with proper spacing', async () => {
      const result = await arrangeComponentsDepthBased(mockComponents, mockConnections, mockGroups);

      const globalGroup = result.groups.find(g => g.name === 'Global');
      const debugGroup = result.groups.find(g => g.name === 'debug_subsystem');
      const logformatterGroup = result.groups.find(g => g.name === 'logformatter');

      expect(globalGroup).toBeDefined();
      expect(debugGroup).toBeDefined();
      expect(logformatterGroup).toBeDefined();

      expect(globalGroup!.position!.x).toBe(0);

      expect(logformatterGroup!.position!.x).toBeGreaterThan(globalGroup!.position!.x);

      expect(debugGroup!.position!.x).toBeGreaterThan(logformatterGroup!.position!.x);

      const globalToLogformatterSpacing = logformatterGroup!.position!.x - globalGroup!.position!.x;
      const logformatterToDebugSpacing = debugGroup!.position!.x - logformatterGroup!.position!.x;

      expect(globalToLogformatterSpacing).toBeGreaterThanOrEqual(400);
      expect(logformatterToDebugSpacing).toBeGreaterThanOrEqual(400);
    });

    it('should position logformatter group horizontally after global group based on min child depth', async () => {
      const result = await arrangeComponentsDepthBased(mockComponents, mockConnections, mockGroups);

      const globalGroup = result.groups.find(g => g.name === 'Global');
      const logformatterGroup = result.groups.find(g => g.name === 'logformatter');

      expect(globalGroup).toBeDefined();
      expect(logformatterGroup).toBeDefined();

      const globalComponents = result.components.filter(c =>
        ['fluent_operator_input', 'route_pipeline'].includes(c.name)
      );
      const logformatterComponents = result.components.filter(c =>
        ['send_to_logformatter', 'logformatter_output'].includes(c.name)
      );

      const globalMinX = Math.min(...globalComponents.map(c => c.position.x));
      const logformatterMinX = Math.min(...logformatterComponents.map(c => c.position.x));

      expect(logformatterGroup!.position!.x).toBeGreaterThanOrEqual(globalGroup!.position!.x);
    });

    it('should position groups vertically in correct order', async () => {
      const result = await arrangeComponentsDepthBased(mockComponents, mockConnections, mockGroups);

      const globalGroup = result.groups.find(g => g.name === 'Global');
      const debugGroup = result.groups.find(g => g.name === 'debug_subsystem');
      const logformatterGroup = result.groups.find(g => g.name === 'logformatter');

      expect(globalGroup!.position!.y).toBe(-50);

      expect(logformatterGroup!.position!.y).toBeGreaterThan(globalGroup!.position!.y);

      expect(debugGroup!.position!.y).toBeGreaterThan(logformatterGroup!.position!.y);

      const globalToLogformatterSpacing = logformatterGroup!.position!.y - globalGroup!.position!.y;
      const logformatterToDebugSpacing = debugGroup!.position!.y - logformatterGroup!.position!.y;

      expect(globalToLogformatterSpacing).toBeGreaterThanOrEqual(180);
      expect(logformatterToDebugSpacing).toBeGreaterThanOrEqual(180);
    });

    it('should create groups with proper bounds and verify horizontal positioning', async () => {
      const result = await arrangeComponentsDepthBased(mockComponents, mockConnections, mockGroups);

      const globalGroup = result.groups.find(g => g.name === 'Global');
      const logformatterGroup = result.groups.find(g => g.name === 'logformatter');

      expect(globalGroup).toBeDefined();
      expect(logformatterGroup).toBeDefined();

      expect(globalGroup!.size!.width).toBeGreaterThan(400);
      expect(globalGroup!.size!.height).toBeGreaterThan(100);
      expect(logformatterGroup!.size!.width).toBeGreaterThan(400);
      expect(logformatterGroup!.size!.height).toBeGreaterThan(100);

      expect(logformatterGroup!.position!.x).toBe(600);
      expect(globalGroup!.position!.x).toBe(0);
      expect(logformatterGroup!.position!.x).toBeGreaterThan(globalGroup!.position!.x);
    });

    it('should create proper component depth progression within groups', async () => {
      const result = await arrangeComponentsDepthBased(mockComponents, mockConnections, mockGroups);

      const sourceComponent = result.components.find(c => c.name === 'fluent_operator_input');
      const routeComponent = result.components.find(c => c.name === 'route_pipeline');
      const logformatterSink = result.components.find(c => c.name === 'send_to_logformatter');
      const logformatterSource = result.components.find(c => c.name === 'logformatter_output');

      expect(sourceComponent).toBeDefined();
      expect(routeComponent).toBeDefined();
      expect(logformatterSink).toBeDefined();
      expect(logformatterSource).toBeDefined();

      expect(sourceComponent!.position.x).toBeLessThan(routeComponent!.position.x);

      expect(logformatterSink!.position.x).toBeLessThan(logformatterSource!.position.x);

      const sourceToRouteSpacing = routeComponent!.position.x - sourceComponent!.position.x;
      expect(sourceToRouteSpacing).toBeGreaterThanOrEqual(100);
    });

    it('should place service group components horizontally in same row', async () => {
      const result = await arrangeComponentsDepthBased(mockComponents, mockConnections, mockGroups);

      const logformatterSink = result.components.find(c => c.name === 'send_to_logformatter');
      const logformatterSource = result.components.find(c => c.name === 'logformatter_output');

      expect(logformatterSink).toBeDefined();
      expect(logformatterSource).toBeDefined();

      const logformatterGroup = result.groups.find(g => g.name === 'logformatter');
      expect(logformatterGroup).toBeDefined();

      const sinkRelativeY = logformatterSink!.position.y - logformatterGroup!.position!.y;
      const sourceRelativeY = logformatterSource!.position.y - logformatterGroup!.position!.y;

      expect(Math.abs(sinkRelativeY - sourceRelativeY)).toBeLessThan(150);

      expect(logformatterSink!.position.x).toBeLessThan(logformatterSource!.position.x);
    });

    it('should have dynamic group sizing based on content', async () => {
      const result = await arrangeComponentsDepthBased(mockComponents, mockConnections, mockGroups);

      const debugGroup = result.groups.find(g => g.name === 'debug_subsystem');
      const logformatterGroup = result.groups.find(g => g.name === 'logformatter');

      expect(debugGroup).toBeDefined();
      expect(logformatterGroup).toBeDefined();

      expect(debugGroup!.size!.width).toBeGreaterThanOrEqual(logformatterGroup!.size!.width);

      expect(debugGroup!.size!.width).toBeGreaterThan(200);
      expect(debugGroup!.size!.height).toBeGreaterThan(100);
      expect(logformatterGroup!.size!.width).toBeGreaterThan(200);
      expect(logformatterGroup!.size!.height).toBeGreaterThan(100);
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty groups gracefully', async () => {
      const emptyGroups = [
        {
          id: 'empty_group',
          name: 'empty_group',
          type: 'subsystem' as const,
          match_type: 'source,sink,transform,route',
          match_name: '*nonexistent*',
          description: 'Empty group',
          position: { x: 0, y: 0 },
          size: { width: 400, height: 300 },
        },
      ];

      const result = await arrangeComponentsDepthBased(
        mockComponents,
        mockConnections,
        emptyGroups
      );

      expect(result.groups.some(g => g.name === 'Global')).toBe(true);
      expect(result.components.length).toBe(mockComponents.length);
    });

    it('should handle components with no connections', async () => {
      const isolatedComponent = {
        id: 'isolated_debug_component',
        name: 'isolated_debug_component',
        type: 'transform' as const,
        subtype: 'remap',
        position: { x: 0, y: 0 },
        inputs: ['default'],
        outputs: ['default'],
        config: {},
      };

      const testComponents = [...mockComponents, isolatedComponent];
      const result = await arrangeComponentsDepthBased(testComponents, mockConnections, mockGroups);

      const isolatedResult = result.components.find(c => c.name === 'isolated_debug_component');
      expect(isolatedResult).toBeDefined();

      const debugGroup = result.groups.find(g => g.name === 'debug_subsystem');
      expect(debugGroup).toBeDefined();
    });
  });
});
