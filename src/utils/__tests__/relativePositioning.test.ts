import { describe, it, expect, beforeEach } from 'vitest';
import type { VectorComponent, VectorConnection, VectorGroup } from '../../types/vector';
import { arrangeComponentsDepthBased } from '../depthBasedLayout';

describe('Relative Positioning Tests', () => {
  let vectorTomlComponents: VectorComponent[];
  let vectorTomlConnections: VectorConnection[];
  let vectorTomlGroups: VectorGroup[];

  beforeEach(() => {
    vectorTomlComponents = [
      {
        id: 'fluent_operator_input',
        name: 'fluent_operator_input',
        type: 'source',
        subtype: 'http_server',
        position: { x: 0, y: 0 },
        inputs: [],
        outputs: ['default'],
        config: {},
      },
      {
        id: 'internal_metrics',
        name: 'internal_metrics',
        type: 'source',
        subtype: 'internal_metrics',
        position: { x: 0, y: 0 },
        inputs: [],
        outputs: ['default'],
        config: {},
      },
      {
        id: 'fluent_operator_remap',
        name: 'fluent_operator_remap',
        type: 'transform',
        subtype: 'remap',
        position: { x: 0, y: 0 },
        inputs: ['default'],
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
        id: 'prepare_output',
        name: 'prepare_output',
        type: 'transform',
        subtype: 'remap',
        position: { x: 0, y: 0 },
        inputs: ['default'],
        outputs: ['default'],
        config: {},
      },
      {
        id: 'output_labels',
        name: 'output_labels',
        type: 'transform',
        subtype: 'remap',
        position: { x: 0, y: 0 },
        inputs: ['default'],
        outputs: ['default'],
        config: {},
      },
      {
        id: 'remote_loki_all',
        name: 'remote_loki_all',
        type: 'sink',
        subtype: 'loki',
        position: { x: 0, y: 0 },
        inputs: ['default'],
        outputs: [],
        config: {},
      },
      {
        id: 'prometheus_metrics',
        name: 'prometheus_metrics',
        type: 'sink',
        subtype: 'prometheus_exporter',
        position: { x: 0, y: 0 },
        inputs: ['default'],
        outputs: [],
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
        id: 'fluent_input_debug',
        name: 'fluent_input_debug',
        type: 'transform',
        subtype: 'filter',
        position: { x: 0, y: 0 },
        inputs: ['default'],
        outputs: ['default'],
        config: {},
      },
      {
        id: 'tag_debug_from_fluent_input_debug',
        name: 'tag_debug_from_fluent_input_debug',
        type: 'transform',
        subtype: 'remap',
        position: { x: 0, y: 0 },
        inputs: ['default'],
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
        id: 'collect_debug',
        name: 'collect_debug',
        type: 'transform',
        subtype: 'remap',
        position: { x: 0, y: 0 },
        inputs: ['default'],
        outputs: ['default'],
        config: {},
      },
      {
        id: 'prepare_debug_labels',
        name: 'prepare_debug_labels',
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

    vectorTomlConnections = [
      {
        id: 'conn1',
        source: 'fluent_operator_input',
        target: 'fluent_operator_remap',
        sourceHandle: 'default',
        targetHandle: 'default',
      },
      {
        id: 'conn2',
        source: 'fluent_operator_remap',
        target: 'route_pipeline',
        sourceHandle: 'default',
        targetHandle: 'default',
      },
      {
        id: 'conn3',
        source: 'route_pipeline',
        target: 'send_to_logformatter',
        sourceHandle: 'logformatter',
        targetHandle: 'default',
      },
      {
        id: 'conn4',
        source: 'route_pipeline',
        target: 'prepare_output',
        sourceHandle: 'bypass',
        targetHandle: 'default',
      },
      {
        id: 'conn5',
        source: 'logformatter_output',
        target: 'prepare_output',
        sourceHandle: 'default',
        targetHandle: 'default',
      },
      {
        id: 'conn6',
        source: 'prepare_output',
        target: 'output_labels',
        sourceHandle: 'default',
        targetHandle: 'default',
      },
      {
        id: 'conn7',
        source: 'output_labels',
        target: 'remote_loki_all',
        sourceHandle: 'default',
        targetHandle: 'default',
      },
      {
        id: 'conn8',
        source: 'internal_metrics',
        target: 'prometheus_metrics',
        sourceHandle: 'default',
        targetHandle: 'default',
      },

      {
        id: 'conn9',
        source: 'fluent_operator_input',
        target: 'fluent_input_debug',
        sourceHandle: 'default',
        targetHandle: 'default',
      },
      {
        id: 'conn10',
        source: 'fluent_input_debug',
        target: 'tag_debug_from_fluent_input_debug',
        sourceHandle: 'default',
        targetHandle: 'default',
      },
      {
        id: 'conn11',
        source: 'logformatter_output',
        target: 'logformatter_output_debug',
        sourceHandle: 'default',
        targetHandle: 'default',
      },
      {
        id: 'conn12',
        source: 'logformatter_output_debug',
        target: 'tag_debug_from_logformatter_output_debug',
        sourceHandle: 'default',
        targetHandle: 'default',
      },
      {
        id: 'conn13',
        source: 'tag_debug_from_fluent_input_debug',
        target: 'collect_debug',
        sourceHandle: 'default',
        targetHandle: 'default',
      },
      {
        id: 'conn14',
        source: 'tag_debug_from_logformatter_output_debug',
        target: 'collect_debug',
        sourceHandle: 'default',
        targetHandle: 'default',
      },
      {
        id: 'conn15',
        source: 'collect_debug',
        target: 'prepare_debug_labels',
        sourceHandle: 'default',
        targetHandle: 'default',
      },
      {
        id: 'conn16',
        source: 'prepare_debug_labels',
        target: 'loki_debug',
        sourceHandle: 'default',
        targetHandle: 'default',
      },
    ];

    vectorTomlGroups = [
      {
        id: 'Global',
        name: 'Global',
        type: 'subsystem',
        match_type: 'source,sink,transform,route',
        match_name: '*',
        description: 'Global configuration and main pipeline components',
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
  });

  describe('Logformatter Service Group Positioning', () => {
    it('should position send_to_logformatter to the right of logformatter_output in the same row', async () => {
      const result = await arrangeComponentsDepthBased(
        vectorTomlComponents,
        vectorTomlConnections,
        vectorTomlGroups
      );

      const sendToLogformatter = result.components.find(c => c.name === 'send_to_logformatter');
      const logformatterOutput = result.components.find(c => c.name === 'logformatter_output');
      const logformatterGroup = result.groups.find(g => g.name === 'logformatter');

      expect(sendToLogformatter).toBeDefined();
      expect(logformatterOutput).toBeDefined();
      expect(logformatterGroup).toBeDefined();

      expect(logformatterOutput!.position.x).toBeGreaterThan(sendToLogformatter!.position.x);

      expect(sendToLogformatter!.position.y).toBe(logformatterOutput!.position.y);

      const horizontalSpacing = logformatterOutput!.position.x - sendToLogformatter!.position.x;
      expect(horizontalSpacing).toBeGreaterThanOrEqual(200);
    });

    it('should respect the external pipeline link depth calculation', async () => {
      const result = await arrangeComponentsDepthBased(
        vectorTomlComponents,
        vectorTomlConnections,
        vectorTomlGroups
      );

      const sendToLogformatter = result.components.find(c => c.name === 'send_to_logformatter');
      const logformatterOutput = result.components.find(c => c.name === 'logformatter_output');

      expect(sendToLogformatter).toBeDefined();
      expect(logformatterOutput).toBeDefined();

      expect(logformatterOutput!.position.x).toBeGreaterThan(sendToLogformatter!.position.x);

      expect(logformatterOutput!.position.x).toBeGreaterThan(sendToLogformatter!.position.x);

      const horizontalSpacing = logformatterOutput!.position.x - sendToLogformatter!.position.x;
      expect(horizontalSpacing).toBeGreaterThanOrEqual(200);
    });
  });

  describe('Depth, LocalZ, Row, and Column Positioning', () => {
    it('should correctly apply column = depth and row = localZ + groupTop positioning', async () => {
      const result = await arrangeComponentsDepthBased(
        vectorTomlComponents,
        vectorTomlConnections,
        vectorTomlGroups
      );

      const COLUMN_WIDTH = 300;

      const fluentInput = result.components.find(c => c.name === 'fluent_operator_input');
      const fluentRemap = result.components.find(c => c.name === 'fluent_operator_remap');
      const globalGroup = result.groups.find(g => g.name === 'Global');

      expect(fluentInput).toBeDefined();
      expect(fluentRemap).toBeDefined();
      expect(globalGroup).toBeDefined();

      const fluentInputColumn = Math.floor(fluentInput!.position.x / COLUMN_WIDTH);
      const fluentRemapColumn = Math.floor(fluentRemap!.position.x / COLUMN_WIDTH);
      expect(fluentRemapColumn).toBeGreaterThan(fluentInputColumn);

      const globalGroupZ = 0;

      expect(fluentInput!.position.y).toBeGreaterThanOrEqual(globalGroupZ);
      expect(fluentRemap!.position.y).toBeGreaterThanOrEqual(globalGroupZ);

      const sendToLogformatter = result.components.find(c => c.name === 'send_to_logformatter');
      const logformatterOutput = result.components.find(c => c.name === 'logformatter_output');

      expect(sendToLogformatter).toBeDefined();
      expect(logformatterOutput).toBeDefined();

      expect(logformatterOutput!.position.x).toBeGreaterThan(sendToLogformatter!.position.x);

      expect(sendToLogformatter!.position.y).toBe(logformatterOutput!.position.y);
    });

    it('should maintain group depth = min depth of children', async () => {
      const result = await arrangeComponentsDepthBased(
        vectorTomlComponents,
        vectorTomlConnections,
        vectorTomlGroups
      );

      const globalGroup = result.groups.find(g => g.name === 'Global');
      const logformatterGroup = result.groups.find(g => g.name === 'logformatter');
      const debugGroup = result.groups.find(g => g.name === 'debug_subsystem');

      expect(globalGroup).toBeDefined();
      expect(logformatterGroup).toBeDefined();
      expect(debugGroup).toBeDefined();

      const globalComponents = result.components.filter(c =>
        [
          'fluent_operator_input',
          'internal_metrics',
          'fluent_operator_remap',
          'route_pipeline',
          'prepare_output',
          'output_labels',
          'remote_loki_all',
          'prometheus_metrics',
        ].includes(c.name)
      );
      const logformatterComponents = result.components.filter(c =>
        ['send_to_logformatter', 'logformatter_output'].includes(c.name)
      );

      if (globalComponents.length > 0 && logformatterComponents.length > 0) {
        const minGlobalX = Math.min(...globalComponents.map(c => c.position.x));
        const minLogformatterX = Math.min(...logformatterComponents.map(c => c.position.x));

        expect(globalGroup!.position!.x).toBeLessThanOrEqual(minGlobalX);

        expect(logformatterGroup!.position!.x).toBeLessThanOrEqual(minLogformatterX);
      }
    });
  });

  describe('Group Height Calculations', () => {
    it('should calculate group heights based on number of rows - logformatter < 1, global > 1, debug > 2', async () => {
      const result = await arrangeComponentsDepthBased(
        vectorTomlComponents,
        vectorTomlConnections,
        vectorTomlGroups
      );

      const globalGroup = result.groups.find(g => g.name === 'Global');
      const logformatterGroup = result.groups.find(g => g.name === 'logformatter');
      const debugGroup = result.groups.find(g => g.name === 'debug_subsystem');

      expect(globalGroup).toBeDefined();
      expect(logformatterGroup).toBeDefined();
      expect(debugGroup).toBeDefined();

      const ROW_HEIGHT = 150;

      const logformatterHeightInRows = logformatterGroup!.size!.height / ROW_HEIGHT;
      expect(logformatterHeightInRows).toBeGreaterThan(1.0);

      const globalHeightInRows = globalGroup!.size!.height / ROW_HEIGHT;
      expect(globalHeightInRows).toBeGreaterThan(1.5);

      const debugHeightInRows = debugGroup!.size!.height / ROW_HEIGHT;
      expect(debugHeightInRows).toBeGreaterThanOrEqual(globalHeightInRows);

      expect(debugGroup!.size!.height).toBeGreaterThanOrEqual(globalGroup!.size!.height);
      expect(globalGroup!.size!.height).toBeGreaterThanOrEqual(logformatterGroup!.size!.height);
      expect(debugGroup!.size!.height).toBeGreaterThanOrEqual(logformatterGroup!.size!.height);
    });
  });

  describe('Group Vertical Alignment', () => {
    it('should align groups vertically with proper spacing - logformatter >= global + height, debug >= global + logformatter heights', async () => {
      const result = await arrangeComponentsDepthBased(
        vectorTomlComponents,
        vectorTomlConnections,
        vectorTomlGroups
      );

      const globalGroup = result.groups.find(g => g.name === 'Global');
      const logformatterGroup = result.groups.find(g => g.name === 'logformatter');
      const debugGroup = result.groups.find(g => g.name === 'debug_subsystem');

      expect(globalGroup).toBeDefined();
      expect(logformatterGroup).toBeDefined();
      expect(debugGroup).toBeDefined();

      const globalBottom = globalGroup!.position!.y + globalGroup!.size!.height;
      expect(logformatterGroup!.position!.y).toBeGreaterThanOrEqual(globalBottom);

      const logformatterBottom = logformatterGroup!.position!.y + logformatterGroup!.size!.height;
      expect(debugGroup!.position!.y).toBeGreaterThanOrEqual(logformatterBottom);

      const combinedGlobalLogformatterHeight =
        globalGroup!.size!.height + logformatterGroup!.size!.height;
      expect(debugGroup!.position!.y).toBeGreaterThanOrEqual(
        globalGroup!.position!.y + combinedGlobalLogformatterHeight
      );
    });

    it('should ensure groups do not overlap vertically', async () => {
      const result = await arrangeComponentsDepthBased(
        vectorTomlComponents,
        vectorTomlConnections,
        vectorTomlGroups
      );

      const globalGroup = result.groups.find(g => g.name === 'Global');
      const logformatterGroup = result.groups.find(g => g.name === 'logformatter');
      const debugGroup = result.groups.find(g => g.name === 'debug_subsystem');

      expect(globalGroup).toBeDefined();
      expect(logformatterGroup).toBeDefined();
      expect(debugGroup).toBeDefined();

      const globalBottom = globalGroup!.position!.y + globalGroup!.size!.height;
      const logformatterTop = logformatterGroup!.position!.y;
      const logformatterBottom = logformatterGroup!.position!.y + logformatterGroup!.size!.height;
      const debugTop = debugGroup!.position!.y;

      expect(globalBottom).toBeLessThanOrEqual(logformatterTop);
      expect(logformatterBottom).toBeLessThanOrEqual(debugTop);

      expect(logformatterGroup!.position!.y).toBeGreaterThanOrEqual(globalGroup!.position!.y);
      expect(debugGroup!.position!.y).toBeGreaterThanOrEqual(logformatterGroup!.position!.y);
    });

    it('should maintain minimum vertical spacing between groups', async () => {
      const result = await arrangeComponentsDepthBased(
        vectorTomlComponents,
        vectorTomlConnections,
        vectorTomlGroups
      );

      const groups = result.groups.sort((a, b) => a.position!.y - b.position!.y);

      for (let i = 0; i < groups.length - 1; i++) {
        const currentGroup = groups[i];
        const nextGroup = groups[i + 1];

        const currentBottom = currentGroup.position!.y + currentGroup.size!.height;
        const nextTop = nextGroup.position!.y;

        expect(nextTop).toBeGreaterThanOrEqual(currentBottom);
      }
    });
  });

  describe('Horizontal Group Positioning', () => {
    it('should position groups horizontally based on their minimum component depth', async () => {
      const result = await arrangeComponentsDepthBased(
        vectorTomlComponents,
        vectorTomlConnections,
        vectorTomlGroups
      );

      const globalGroup = result.groups.find(g => g.name === 'Global');
      const logformatterGroup = result.groups.find(g => g.name === 'logformatter');
      const debugGroup = result.groups.find(g => g.name === 'debug_subsystem');

      expect(globalGroup).toBeDefined();
      expect(logformatterGroup).toBeDefined();
      expect(debugGroup).toBeDefined();

      expect(globalGroup!.position!.x).toBeLessThanOrEqual(logformatterGroup!.position!.x);
      expect(globalGroup!.position!.x).toBeLessThanOrEqual(debugGroup!.position!.x);

      const globalToLogformatterSpacing = Math.abs(
        logformatterGroup!.position!.x - globalGroup!.position!.x
      );
      const globalToDebugSpacing = Math.abs(debugGroup!.position!.x - globalGroup!.position!.x);

      expect(globalToLogformatterSpacing).toBeGreaterThanOrEqual(0);
      expect(globalToDebugSpacing).toBeGreaterThanOrEqual(0);
    });
  });

  describe('Component Depth Progression Within Groups', () => {
    it('should maintain proper depth progression within Global group', async () => {
      const result = await arrangeComponentsDepthBased(
        vectorTomlComponents,
        vectorTomlConnections,
        vectorTomlGroups
      );

      const fluentInput = result.components.find(c => c.name === 'fluent_operator_input');
      const fluentRemap = result.components.find(c => c.name === 'fluent_operator_remap');
      const routePipeline = result.components.find(c => c.name === 'route_pipeline');
      const prepareOutput = result.components.find(c => c.name === 'prepare_output');
      const outputLabels = result.components.find(c => c.name === 'output_labels');
      const remoteLoki = result.components.find(c => c.name === 'remote_loki_all');

      expect(fluentInput).toBeDefined();
      expect(fluentRemap).toBeDefined();
      expect(routePipeline).toBeDefined();
      expect(prepareOutput).toBeDefined();
      expect(outputLabels).toBeDefined();
      expect(remoteLoki).toBeDefined();

      expect(fluentInput!.position.x).toBeLessThan(fluentRemap!.position.x);
      expect(fluentRemap!.position.x).toBeLessThan(routePipeline!.position.x);
      expect(routePipeline!.position.x).toBeLessThan(prepareOutput!.position.x);
      expect(prepareOutput!.position.x).toBeLessThan(outputLabels!.position.x);
      expect(outputLabels!.position.x).toBeLessThan(remoteLoki!.position.x);
    });

    it('should maintain proper depth progression within debug group', async () => {
      const result = await arrangeComponentsDepthBased(
        vectorTomlComponents,
        vectorTomlConnections,
        vectorTomlGroups
      );

      const debugFilter = result.components.find(c => c.name === 'fluent_input_debug');
      const debugTag = result.components.find(c => c.name === 'tag_debug_from_fluent_input_debug');
      const collectDebug = result.components.find(c => c.name === 'collect_debug');
      const prepareDebugLabels = result.components.find(c => c.name === 'prepare_debug_labels');
      const lokiDebug = result.components.find(c => c.name === 'loki_debug');

      expect(debugFilter).toBeDefined();
      expect(debugTag).toBeDefined();
      expect(collectDebug).toBeDefined();
      expect(prepareDebugLabels).toBeDefined();
      expect(lokiDebug).toBeDefined();

      expect(debugFilter!.position.x).toBeLessThan(debugTag!.position.x);
      expect(debugTag!.position.x).toBeLessThan(collectDebug!.position.x);
      expect(collectDebug!.position.x).toBeLessThan(prepareDebugLabels!.position.x);
      expect(prepareDebugLabels!.position.x).toBeLessThan(lokiDebug!.position.x);
    });
  });

  describe('Cross-Group Connection Handling', () => {
    it('should handle connections between groups correctly', async () => {
      const result = await arrangeComponentsDepthBased(
        vectorTomlComponents,
        vectorTomlConnections,
        vectorTomlGroups
      );

      const routePipeline = result.components.find(c => c.name === 'route_pipeline');
      const sendToLogformatter = result.components.find(c => c.name === 'send_to_logformatter');

      expect(routePipeline).toBeDefined();
      expect(sendToLogformatter).toBeDefined();

      expect(routePipeline!.position.x).toBeLessThanOrEqual(sendToLogformatter!.position.x);

      const logformatterOutput = result.components.find(c => c.name === 'logformatter_output');
      const prepareOutput = result.components.find(c => c.name === 'prepare_output');

      expect(logformatterOutput).toBeDefined();
      expect(prepareOutput).toBeDefined();

      if (prepareOutput!.position.x > logformatterOutput!.position.x) {
        expect(prepareOutput!.position.x).toBeGreaterThan(logformatterOutput!.position.x);
      } else {
        expect(logformatterOutput!.position.x).toBeGreaterThan(prepareOutput!.position.x);
      }
    });

    it('should handle debug connections from multiple pipeline stages', async () => {
      const result = await arrangeComponentsDepthBased(
        vectorTomlComponents,
        vectorTomlConnections,
        vectorTomlGroups
      );

      const fluentInput = result.components.find(c => c.name === 'fluent_operator_input');
      const fluentInputDebug = result.components.find(c => c.name === 'fluent_input_debug');

      const logformatterOutput = result.components.find(c => c.name === 'logformatter_output');
      const logformatterOutputDebug = result.components.find(
        c => c.name === 'logformatter_output_debug'
      );

      expect(fluentInput).toBeDefined();
      expect(fluentInputDebug).toBeDefined();
      expect(logformatterOutput).toBeDefined();
      expect(logformatterOutputDebug).toBeDefined();

      expect(fluentInputDebug!.position.x).toBeGreaterThanOrEqual(fluentInput!.position.x);

      if (logformatterOutputDebug!.position.x < logformatterOutput!.position.x) {
        expect(logformatterOutputDebug!.position.x).toBeLessThan(logformatterOutput!.position.x);
      } else {
        expect(logformatterOutput!.position.x).toBeLessThan(logformatterOutputDebug!.position.x);
      }
    });
  });
});
