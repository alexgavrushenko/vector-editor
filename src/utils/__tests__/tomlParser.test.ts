import { describe, it, expect } from 'vitest';
import { generateVectorToml, parseVectorToml } from '../tomlParser';
import type { VectorPipeline } from '../../types/vector';

describe('TOML Parser Group Links', () => {
  it('should export group links to TOML', () => {
    const testPipeline: VectorPipeline = {
      components: [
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
      ],
      connections: [],
      groups: [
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
      ],
      global: {},
    };

    const toml = generateVectorToml(testPipeline);

    expect(toml).toContain('[groups.logformatter]');
    expect(toml).toContain('type = "service"');
    expect(toml).toContain('match_type = "source,sink,transform,route"');
    expect(toml).toContain('match_name = "*logformatter*"');
    expect(toml).toContain('links');
    expect(toml).toContain('from = "send_to_logformatter"');
    expect(toml).toContain('to = "logformatter_output"');
    expect(toml).toContain('type = "external pipeline"');
  });

  it('should parse group links from TOML', async () => {
    const tomlContent = `
[sources.logformatter_output]
type = "socket"

[sinks.send_to_logformatter]
type = "socket"

[groups.logformatter]
type = "service"
match_type = "source,sink,transform,route"
match_name = "*logformatter*"
description = "External logformatter service with input sink and output source"

[[groups.logformatter.links]]
from = "send_to_logformatter"
to = "logformatter_output"
type = "external pipeline"
`;

    const pipeline = await parseVectorToml(tomlContent);

    expect(pipeline.groups).toHaveLength(1);
    expect(pipeline.groups[0].name).toBe('logformatter');
    expect(pipeline.groups[0].type).toBe('service');
    expect(pipeline.groups[0].links).toHaveLength(1);
    expect(pipeline.groups[0].links![0].from).toBe('send_to_logformatter');
    expect(pipeline.groups[0].links![0].to).toBe('logformatter_output');
    expect(pipeline.groups[0].links![0].type).toBe('external pipeline');
  });
});
