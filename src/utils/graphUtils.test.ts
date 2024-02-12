import { describe, test, expect } from 'vitest';
import { convertTomlToGraph, expandWildcardConnections } from './graphUtils';
import type { VectorComponent, VectorConnection } from '../types/vector';

describe('graphUtils', () => {
  describe('expandWildcardConnections', () => {
    test('should expand *.dropped wildcard to all transforms with reroute_dropped=true', () => {
      const components: VectorComponent[] = [
        {
          id: 'transform1',
          type: 'transform',
          subtype: 'remap',
          name: 'Transform 1',
          position: { x: 0, y: 0 },
          config: { reroute_dropped: true },
          inputs: []
        },
        {
          id: 'transform2',
          type: 'transform',
          subtype: 'remap',
          name: 'Transform 2',
          position: { x: 0, y: 0 },
          config: { reroute_dropped: false },
          inputs: []
        },
        {
          id: 'transform3',
          type: 'transform',
          subtype: 'remap',
          name: 'Transform 3',
          position: { x: 0, y: 0 },
          config: { reroute_dropped: true },
          inputs: []
        }
      ];
      
      const connections: VectorConnection[] = [];
      
      expandWildcardConnections('*.dropped', 'sink1', components, connections);
      
      expect(connections).toHaveLength(2);
      expect(connections[0]).toEqual({
        id: 'transform1.dropped-sink1',
        source: 'transform1',
        target: 'sink1',
        sourceHandle: 'dropped'
      });
      expect(connections[1]).toEqual({
        id: 'transform3.dropped-sink1',
        source: 'transform3',
        target: 'sink1',
        sourceHandle: 'dropped'
      });
    });

    test('should expand *._unmatched wildcard to all route transforms', () => {
      const components: VectorComponent[] = [
        {
          id: 'route1',
          type: 'transform',
          subtype: 'route',
          name: 'Route 1',
          position: { x: 0, y: 0 },
          config: {},
          inputs: []
        },
        {
          id: 'remap1',
          type: 'transform',
          subtype: 'remap',
          name: 'Remap 1',
          position: { x: 0, y: 0 },
          config: {},
          inputs: []
        },
        {
          id: 'route2',
          type: 'transform',
          subtype: 'route',
          name: 'Route 2',
          position: { x: 0, y: 0 },
          config: {},
          inputs: []
        }
      ];
      
      const connections: VectorConnection[] = [];
      
      expandWildcardConnections('*._unmatched', 'sink1', components, connections);
      
      expect(connections).toHaveLength(2);
      expect(connections[0]).toEqual({
        id: 'route1._unmatched-sink1',
        source: 'route1',
        target: 'sink1',
        sourceHandle: '_unmatched'
      });
      expect(connections[1]).toEqual({
        id: 'route2._unmatched-sink1',
        source: 'route2',
        target: 'sink1',
        sourceHandle: '_unmatched'
      });
    });

    test('should handle regular connections with source handles', () => {
      const components: VectorComponent[] = [];
      const connections: VectorConnection[] = [];
      
      expandWildcardConnections('route_pipeline.bypass', 'sink1', components, connections);
      
      expect(connections).toHaveLength(1);
      expect(connections[0]).toEqual({
        id: 'route_pipeline.bypass-sink1',
        source: 'route_pipeline',
        target: 'sink1',
        sourceHandle: 'bypass'
      });
    });

    test('should handle regular connections without source handles', () => {
      const components: VectorComponent[] = [];
      const connections: VectorConnection[] = [];
      
      expandWildcardConnections('source1', 'transform1', components, connections);
      
      expect(connections).toHaveLength(1);
      expect(connections[0]).toEqual({
        id: 'source1-transform1',
        source: 'source1',
        target: 'transform1',
        sourceHandle: undefined
      });
    });
  });

  describe('convertTomlToGraph', () => {
    test('should convert complete TOML config with wildcards', () => {
      const tomlConfig = {
        sources: {
          'fluent_input': {
            type: 'http_server',
            address: '0.0.0.0:22224'
          }
        },
        transforms: {
          'fluent_remap': {
            type: 'remap',
            inputs: ['fluent_input'],
            reroute_dropped: true,
            source: '.foo = "bar"'
          },
          'route_pipeline': {
            type: 'route',
            inputs: ['fluent_remap'],
            route: {
              bypass: '.type == "bypass"',
              process: '.type == "process"'
            }
          }
        },
        sinks: {
          'debug_sink': {
            type: 'console',
            inputs: ['*.dropped', '*._unmatched']
          },
          'output_sink': {
            type: 'loki',
            inputs: ['route_pipeline.bypass']
          }
        }
      };

      const { components, connections } = convertTomlToGraph(tomlConfig);

      expect(components).toHaveLength(5);
      
      const source = components.find(c => c.id === 'fluent_input');
      expect(source).toMatchObject({
        id: 'fluent_input',
        type: 'source',
        subtype: 'http_server'
      });

      const transform = components.find(c => c.id === 'fluent_remap');
      expect(transform?.config.reroute_dropped).toBe(true);

      const route = components.find(c => c.id === 'route_pipeline');
      expect(route?.subtype).toBe('route');
      expect(route?.outputs).toEqual(['bypass', 'process']);

      const regularConnections = connections.filter(c => !c.sourceHandle);
      const droppedConnections = connections.filter(c => c.sourceHandle === 'dropped');
      const unmatchedConnections = connections.filter(c => c.sourceHandle === '_unmatched');
      const routeConnections = connections.filter(c => c.sourceHandle === 'bypass');

      expect(regularConnections).toHaveLength(2);
      expect(droppedConnections).toHaveLength(1);
      expect(unmatchedConnections).toHaveLength(1);
      expect(routeConnections).toHaveLength(1);

      const droppedConnection = droppedConnections[0];
      expect(droppedConnection).toEqual({
        id: 'fluent_remap.dropped-debug_sink',
        source: 'fluent_remap',
        target: 'debug_sink',
        sourceHandle: 'dropped'
      });

      const unmatchedConnection = unmatchedConnections[0];
      expect(unmatchedConnection).toEqual({
        id: 'route_pipeline._unmatched-debug_sink',
        source: 'route_pipeline',
        target: 'debug_sink',
        sourceHandle: '_unmatched'
      });
    });

    test('should handle empty TOML config', () => {
      const { components, connections } = convertTomlToGraph({});
      
      expect(components).toHaveLength(0);
      expect(connections).toHaveLength(0);
    });

    test('should handle TOML config without wildcards', () => {
      const tomlConfig = {
        sources: {
          'source1': { type: 'file', path: '/tmp/log' }
        },
        transforms: {
          'transform1': { type: 'remap', inputs: ['source1'], source: '.parsed = true' }
        },
        sinks: {
          'sink1': { type: 'console', inputs: ['transform1'] }
        }
      };

      const { components, connections } = convertTomlToGraph(tomlConfig);

      expect(components).toHaveLength(3);
      expect(connections).toHaveLength(2);
      expect(connections.every(c => !c.sourceHandle)).toBe(true);
    });
  });
});