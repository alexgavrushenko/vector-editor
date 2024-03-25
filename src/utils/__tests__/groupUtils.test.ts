import { describe, it, expect } from 'vitest';
import { componentMatchesGroup, groupComponents, calculateGroupBounds } from '../groupUtils';
import type { VectorComponent, VectorGroup } from '../../types/vector';

describe('Group Utils', () => {
  const mockDebugGroup: VectorGroup = {
    id: 'debug_subsystem',
    name: 'debug_subsystem',
    type: 'subsystem',
    match_type: 'source,sink,transform,route',
    match_name: '*debug*',
    description: 'Debug and troubleshooting pipeline components',
    position: { x: 0, y: 0 },
    size: { width: 400, height: 300 }
  };

  const mockLogformatterGroup: VectorGroup = {
    id: 'logformatter',
    name: 'logformatter',
    type: 'service',
    match_type: 'source,sink,transform,route',
    match_name: '*logformatter*',
    description: 'External logformatter service',
    position: { x: 0, y: 0 },
    size: { width: 400, height: 300 }
  };

  const mockGlobalGroup: VectorGroup = {
    id: 'Global',
    name: 'Global',
    type: 'subsystem',
    match_type: 'source,sink,transform,route',
    match_name: '*',
    description: 'Global group for all ungrouped components',
    position: { x: 0, y: 0 },
    size: { width: 400, height: 300 }
  };

  describe('componentMatchesGroup', () => {
    it('should match components with patterns in name', () => {
      const debugComponent: VectorComponent = {
        id: 'test_debug_component',
        name: 'test_debug_component',
        type: 'transform',
        subtype: 'remap',
        position: { x: 0, y: 0 },
        inputs: ['default'],
        outputs: ['default'],
        config: {}
      };

      expect(componentMatchesGroup(debugComponent, mockDebugGroup)).toBe(true);
      expect(componentMatchesGroup(debugComponent, mockLogformatterGroup)).toBe(false);
    });

    it('should match components with patterns in id', () => {
      const debugComponent: VectorComponent = {
        id: 'debug_filter_123',
        name: 'filter_component',
        type: 'transform',
        subtype: 'filter',
        position: { x: 0, y: 0 },
        inputs: ['default'],
        outputs: ['default'],
        config: {}
      };

      expect(componentMatchesGroup(debugComponent, mockDebugGroup)).toBe(true);
    });

    it('should respect component type matching', () => {
      const nonMatchingTypeComponent: VectorComponent = {
        id: 'debug_component',
        name: 'debug_component',
        type: 'unknown' as VectorComponentType,
        subtype: 'custom',
        position: { x: 0, y: 0 },
        inputs: ['default'],
        outputs: ['default'],
        config: {}
      };

      // Should not match because type 'unknown' is not in match_type
      expect(componentMatchesGroup(nonMatchingTypeComponent, mockDebugGroup)).toBe(false);
    });

    it('should be case insensitive', () => {
      const debugComponent: VectorComponent = {
        id: 'TEST_DEBUG_COMPONENT',
        name: 'TEST_DEBUG_COMPONENT',
        type: 'transform',
        subtype: 'remap',
        position: { x: 0, y: 0 },
        inputs: ['default'],
        outputs: ['default'],
        config: {}
      };

      expect(componentMatchesGroup(debugComponent, mockDebugGroup)).toBe(true);
    });

    it('should match wildcard patterns correctly', () => {
      const globalComponent: VectorComponent = {
        id: 'any_component',
        name: 'any_component',
        type: 'source',
        subtype: 'file',
        position: { x: 0, y: 0 },
        inputs: [],
        outputs: ['default'],
        config: {}
      };

      expect(componentMatchesGroup(globalComponent, mockGlobalGroup)).toBe(true);
    });
  });

  describe('groupComponents', () => {
    const mockComponents: VectorComponent[] = [
      {
        id: 'fluent_operator_input',
        name: 'fluent_operator_input',
        type: 'source',
        subtype: 'fluent',
        position: { x: 0, y: 0 },
        inputs: [],
        outputs: ['default'],
        config: {}
      },
      {
        id: 'logformatter_output',
        name: 'logformatter_output',
        type: 'source',
        subtype: 'socket',
        position: { x: 0, y: 0 },
        inputs: [],
        outputs: ['default'],
        config: {}
      },
      {
        id: 'logformatter_output_debug',
        name: 'logformatter_output_debug',
        type: 'transform',
        subtype: 'filter',
        position: { x: 0, y: 0 },
        inputs: ['default'],
        outputs: ['default'],
        config: {}
      },
      {
        id: 'send_to_logformatter',
        name: 'send_to_logformatter',
        type: 'sink',
        subtype: 'socket',
        position: { x: 0, y: 0 },
        inputs: ['default'],
        outputs: [],
        config: {}
      },
      {
        id: 'loki_debug',
        name: 'loki_debug',
        type: 'sink',
        subtype: 'loki',
        position: { x: 0, y: 0 },
        inputs: ['default'],
        outputs: [],
        config: {}
      }
    ];

    it('should group components by best pattern match', () => {
      const groups = [mockDebugGroup, mockLogformatterGroup, mockGlobalGroup];
      const result = groupComponents(mockComponents, groups);

      // Debug components should go to debug group (more specific for _debug suffix)
      const debugNames = result.debug_subsystem.map(c => c.name);
      expect(debugNames).toContain('logformatter_output_debug');
      expect(debugNames).toContain('loki_debug');

      // Logformatter components (without debug) should go to logformatter group
      const logformatterNames = result.logformatter.map(c => c.name);
      expect(logformatterNames).toContain('logformatter_output');
      expect(logformatterNames).toContain('send_to_logformatter');

      // Ungrouped components should go to Global
      const globalNames = result.Global.map(c => c.name);
      expect(globalNames).toContain('fluent_operator_input');
    });

    it('should prioritize more specific patterns', () => {
      // Component that matches both debug and logformatter patterns
      const ambiguousComponent: VectorComponent = {
        id: 'logformatter_debug_output',
        name: 'logformatter_debug_output',
        type: 'transform',
        subtype: 'remap',
        position: { x: 0, y: 0 },
        inputs: ['default'],
        outputs: ['default'],
        config: {}
      };

      const testComponents = [...mockComponents, ambiguousComponent];
      const groups = [mockDebugGroup, mockLogformatterGroup, mockGlobalGroup];
      const result = groupComponents(testComponents, groups);

      // Should go to debug group since 'debug' appears after 'logformatter' in the name
      const debugNames = result.debug_subsystem.map(c => c.name);
      expect(debugNames).toContain('logformatter_debug_output');
      expect(result.logformatter).not.toContain(
        expect.objectContaining({ name: 'logformatter_debug_output' })
      );
    });

    it('should handle Global group as fallback', () => {
      const groups = [mockDebugGroup, mockLogformatterGroup, mockGlobalGroup];
      const result = groupComponents(mockComponents, groups);

      // Global group should exist and contain ungrouped components
      expect(result.Global).toBeDefined();
      expect(result.Global.length).toBeGreaterThan(0);
    });

    it('should assign each component to only one group', () => {
      const groups = [mockDebugGroup, mockLogformatterGroup, mockGlobalGroup];
      const result = groupComponents(mockComponents, groups);

      const allAssignedComponents = [
        ...result.debug_subsystem,
        ...result.logformatter,
        ...result.Global
      ];

      // Total assigned should equal original components
      expect(allAssignedComponents.length).toBe(mockComponents.length);

      // No component should appear in multiple groups
      const componentIds = allAssignedComponents.map(c => c.id);
      const uniqueIds = [...new Set(componentIds)];
      expect(uniqueIds.length).toBe(componentIds.length);
    });

    it('should initialize empty arrays for all groups', () => {
      const emptyGroup: VectorGroup = {
        id: 'empty_test',
        name: 'empty_test',
        type: 'subsystem',
        match_type: 'source,sink,transform,route',
        match_name: '*nonexistent*',
        description: 'Empty test group',
        position: { x: 0, y: 0 },
        size: { width: 400, height: 300 }
      };

      const groups = [mockDebugGroup, emptyGroup, mockGlobalGroup];
      const result = groupComponents(mockComponents, groups);

      // Empty group should exist as empty array
      expect(result.empty_test).toBeDefined();
      expect(result.empty_test).toEqual([]);
    });
  });

  describe('calculateGroupBounds', () => {
    const mockComponentsWithPositions: VectorComponent[] = [
      {
        id: 'comp1',
        name: 'comp1',
        type: 'source',
        subtype: 'file',
        position: { x: 100, y: 50 },
        inputs: [],
        outputs: ['default'],
        config: {}
      },
      {
        id: 'comp2',
        name: 'comp2',
        type: 'transform',
        subtype: 'remap',
        position: { x: 400, y: 200 },
        inputs: ['default'],
        outputs: ['default'],
        config: {}
      },
      {
        id: 'comp3',
        name: 'comp3',
        type: 'sink',
        subtype: 'console',
        position: { x: 200, y: 150 },
        inputs: ['default'],
        outputs: [],
        config: {}
      }
    ];

    it('should calculate bounds with proper padding', () => {
      const bounds = calculateGroupBounds(mockComponentsWithPositions);

      // Should encompass all components with padding
      expect(bounds.x).toBeLessThan(100);
      expect(bounds.y).toBeLessThan(50);
      expect(bounds.x + bounds.width).toBeGreaterThan(400 + 200);
      expect(bounds.y + bounds.height).toBeGreaterThan(200 + 80);

      // Should have minimum padding (50px)
      expect(bounds.x).toBe(100 - 50);
      expect(bounds.y).toBe(50 - 50);
    });

    it('should handle single component', () => {
      const singleComponent = [mockComponentsWithPositions[0]];
      const bounds = calculateGroupBounds(singleComponent);

      expect(bounds.x).toBe(50);
      expect(bounds.y).toBe(0);
      expect(bounds.width).toBe(300);
      expect(bounds.height).toBe(180);
    });

    it('should return default bounds for empty component list', () => {
      const bounds = calculateGroupBounds([]);

      expect(bounds.x).toBe(0);
      expect(bounds.y).toBe(0);
      expect(bounds.width).toBe(400);
      expect(bounds.height).toBe(300);
    });

    it('should account for node dimensions in bounds calculation', () => {
      const nodeWidth = 200;
      const nodeHeight = 80;
      const padding = 50;

      const bounds = calculateGroupBounds(mockComponentsWithPositions);

      // Width should account for rightmost node's full width
      const expectedWidth = (400 + nodeWidth) - 100 + 2 * padding;
      const expectedHeight = (200 + nodeHeight) - 50 + 2 * padding;

      expect(bounds.width).toBe(expectedWidth);
      expect(bounds.height).toBe(expectedHeight);
    });
  });
});