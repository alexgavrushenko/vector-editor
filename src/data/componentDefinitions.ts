import type { ComponentDefinition } from '../types/vector';

export type { ComponentDefinition };

export const sourceDefinitions: ComponentDefinition[] = [
  {
    type: 'source',
    subtype: 'http_server',
    label: 'HTTP Server',
    description: 'Receives data via HTTP requests',
    color: '#10b981',
    defaultConfig: {
      address: '0.0.0.0:8080',
      decoding: { codec: 'json' },
    },
  },
  {
    type: 'source',
    subtype: 'socket',
    label: 'Socket',
    description: 'Receives data via TCP/UDP socket',
    color: '#10b981',
    defaultConfig: {
      address: '0.0.0.0:9000',
      mode: 'tcp',
    },
  },
  {
    type: 'source',
    subtype: 'file',
    label: 'File',
    description: 'Reads data from files',
    color: '#10b981',
    defaultConfig: {
      include: ['/var/log/*.log'],
    },
  },
  {
    type: 'source',
    subtype: 'internal_metrics',
    label: 'Internal Metrics',
    description: 'Vector internal metrics source',
    color: '#10b981',
    defaultConfig: {
      scrape_interval_secs: 1,
    },
  },
];

export const transformDefinitions: ComponentDefinition[] = [
  {
    type: 'transform',
    subtype: 'remap',
    label: 'Remap',
    description: 'Transform events using VRL',
    color: '#3b82f6',
    defaultConfig: {
      source: '# VRL script\n.message = upcase!(.message)',
      drop_on_error: false,
    },
  },
  {
    type: 'transform',
    subtype: 'filter',
    label: 'Filter',
    description: 'Filter events based on conditions',
    color: '#3b82f6',
    defaultConfig: {
      condition: '.level == "error"',
    },
  },
  {
    type: 'transform',
    subtype: 'route',
    label: 'Route',
    description: 'Route events to different outputs',
    color: '#8b5cf6',
    defaultConfig: {
      error: '.level == "error"',
      warn: '.level == "warn"',
      info: '.level == "info"',
    },
  },
  {
    type: 'transform',
    subtype: 'sample',
    label: 'Sample',
    description: 'Sample a percentage of events',
    color: '#3b82f6',
    defaultConfig: {
      rate: 0.1,
    },
  },
  {
    type: 'transform',
    subtype: 'json_parser',
    label: 'JSON Parser',
    description: 'Parse JSON from a field',
    color: '#3b82f6',
    defaultConfig: {
      field: 'message',
    },
  },
];

export const sinkDefinitions: ComponentDefinition[] = [
  {
    type: 'sink',
    subtype: 'loki',
    label: 'Loki',
    description: 'Send logs to Grafana Loki',
    color: '#ef4444',
    defaultConfig: {
      endpoint: 'http://localhost:3100/loki/api/v1/push',
      encoding: { codec: 'json' },
      labels: { service: '{{ service }}' },
    },
  },
  {
    type: 'sink',
    subtype: 'prometheus_exporter',
    label: 'Prometheus',
    description: 'Export metrics to Prometheus',
    color: '#ef4444',
    defaultConfig: {
      address: '0.0.0.0:9090',
    },
  },
  {
    type: 'sink',
    subtype: 'socket',
    label: 'Socket',
    description: 'Send data via TCP/UDP socket',
    color: '#ef4444',
    defaultConfig: {
      address: 'localhost:9001',
      mode: 'tcp',
      encoding: { codec: 'json' },
    },
  },
  {
    type: 'sink',
    subtype: 'file',
    label: 'File',
    description: 'Write data to files',
    color: '#ef4444',
    defaultConfig: {
      path: '/tmp/vector-output.log',
      encoding: { codec: 'json' },
    },
  },
  {
    type: 'sink',
    subtype: 'elasticsearch',
    label: 'Elasticsearch',
    description: 'Send data to Elasticsearch',
    color: '#ef4444',
    defaultConfig: {
      endpoints: ['http://localhost:9200'],
      index: 'vector-logs',
    },
  },
];

export const allComponentDefinitions = [
  ...sourceDefinitions,
  ...transformDefinitions,
  ...sinkDefinitions,
];

export const getComponentDefinition = (
  type: string,
  subtype: string
): ComponentDefinition | undefined => {
  return allComponentDefinitions.find(def => def.type === type && def.subtype === subtype);
};
