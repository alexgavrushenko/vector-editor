import { describe, test, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { parseVectorToml } from '../tomlParser';
import { calculateGlobalDepths } from '../depthBasedLayout';
import { arrangeComponentsSimpleGroups } from '../simpleGroupLayout';

describe('Demo Positioning Issue', () => {
  test('should reproduce the output_labels vs output_labels_debug positioning bug from demo', async () => {
    const tomlPath = join(process.cwd(), 'public', 'vector.toml');
    const tomlContent = readFileSync(tomlPath, 'utf-8');
    const pipeline = await parseVectorToml(tomlContent);

    const outputLabels = pipeline.components.find(c => c.id === 'output_labels');
    const outputLabelsDebug = pipeline.components.find(c => c.id === 'output_labels_debug');

    expect(outputLabels).toBeDefined();
    expect(outputLabelsDebug).toBeDefined();

    const depths = calculateGlobalDepths(
      pipeline.components,
      pipeline.connections,
      pipeline.groups
    );
    const outputLabelsDepth = depths.get('output_labels') ?? -1;
    const outputLabelsDebugDepth = depths.get('output_labels_debug') ?? -1;

    expect(outputLabelsDebugDepth).toBeGreaterThan(outputLabelsDepth);

    expect(outputLabelsDebug!.position.x).toBeGreaterThan(outputLabels!.position.x);
  });

  test('should fix positioning with auto-layout', async () => {
    const tomlPath = join(process.cwd(), 'public', 'vector.toml');
    const tomlContent = readFileSync(tomlPath, 'utf-8');
    const pipeline = await parseVectorToml(tomlContent);

    const depths = calculateGlobalDepths(
      pipeline.components,
      pipeline.connections,
      pipeline.groups
    );
    const outputLabelsDepth = depths.get('output_labels') ?? -1;
    const outputLabelsDebugDepth = depths.get('output_labels_debug') ?? -1;

    const result = await arrangeComponentsSimpleGroups(
      pipeline.components.map(c => ({ ...c, position: { x: 0, y: 0 } })), // Reset positions first
      pipeline.connections,
      pipeline.groups
    );

    const outputLabels = result.components.find(c => c.id === 'output_labels');
    const outputLabelsDebug = result.components.find(c => c.id === 'output_labels_debug');

    expect(outputLabelsDebugDepth).toBeGreaterThan(outputLabelsDepth);
    expect(outputLabelsDebug!.position.x).toBeGreaterThan(outputLabels!.position.x);
  });
});
