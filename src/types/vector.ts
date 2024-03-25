// Vector component types and interfaces - Cache breaker: 20250801-001
export type VectorComponentType = 'source' | 'transform' | 'sink';

export interface VectorComponentConfig {
  [key: string]: unknown;
}

export interface VectorComponent {
  id: string;
  type: VectorComponentType;
  subtype: string;
  name: string;
  position: { x: number; y: number };
  config: VectorComponentConfig;
  inputs: string[];
  outputs?: string[];
}

export interface VectorConnection {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string;
  targetHandle?: string;
}

export interface VectorGroupLink {
  from: string;
  to: string;
  type: 'external pipeline' | 'internal';
}

export interface VectorGroup {
  id: string;
  name: string;
  type: 'subsystem' | 'service';
  match_type: string;
  match_name: string;
  description?: string;
  position?: { x: number; y: number };
  size?: { width: number; height: number };
  links?: VectorGroupLink[];
}

export interface GlobalConfig {
  data_dir?: string;
  api?: {
    enabled?: boolean;
    address?: string;
    playground?: boolean;
  };
  log_schema?: {
    host_key?: string;
    message_key?: string;
    source_type_key?: string;
    timestamp_key?: string;
  };
  groups?: { [key: string]: Omit<VectorGroup, 'id' | 'name'> };
}

export interface VectorPipeline {
  components: VectorComponent[];
  connections: VectorConnection[];
  groups: VectorGroup[];
  global: GlobalConfig;
}

// Component type definitions for each Vector component
export interface SourceTypes {
  http_server: {
    address: string;
    decoding?: { codec: string };
  };
  socket: {
    address: string;
    mode: 'tcp' | 'udp';
  };
  file: {
    include: string[];
  };
  internal_metrics: {
    scrape_interval_secs?: number;
  };
  kafka: {
    bootstrap_servers: string;
    group_id: string;
    topics: string[];
  };
  syslog: {
    address: string;
    mode: 'tcp' | 'udp';
  };
}

export interface TransformTypes {
  remap: {
    source: string;
    file?: string;
    drop_on_error?: boolean;
    reroute_dropped?: boolean;
  };
  filter: {
    condition: string;
  };
  route: {
    [routeName: string]: string;
  };
  sample: {
    rate: number;
  };
  lua: {
    source: string;
  };
  json_parser: {
    field: string;
  };
  regex_parser: {
    field: string;
    patterns: { [key: string]: string };
  };
}

export interface SinkTypes {
  loki: {
    endpoint: string;
    encoding?: { codec: string; timestamp_format?: string };
    labels?: { [key: string]: string };
    structured_metadata?: { [key: string]: string };
    buffer?: { max_events?: number };
  };
  prometheus_exporter: {
    address: string;
  };
  socket: {
    address: string;
    mode: 'tcp' | 'udp';
    encoding?: { codec: string };
  };
  file: {
    path: string;
    encoding?: { codec: string };
  };
  kafka: {
    bootstrap_servers: string;
    topic: string;
  };
  elasticsearch: {
    endpoints: string[];
    index: string;
  };
}

export interface ComponentDefinition {
  type: VectorComponentType;
  subtype: string;
  label: string;
  description: string;
  color: string;
  defaultConfig: VectorComponentConfig;
  configSchema?: Record<string, unknown>;
}


