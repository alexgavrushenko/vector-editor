import React, { useState, useEffect } from 'react';
import Editor from '@monaco-editor/react';
import { usePipelineStore } from '../../stores/pipelineStore';
import { getComponentDefinition } from '../../data/componentDefinitions';
import {
  calculateGlobalDepths,
  calculateLocalDepths,
  calculateZ,
} from '../../utils/depthBasedLayout';
import { groupComponents } from '../../utils/groupUtils';

export const ConfigurationPanel: React.FC = () => {
  const { selectedComponent, updateComponent, deleteComponent, components, connections, groups } =
    usePipelineStore();
  const [configText, setConfigText] = useState('');
  const [componentName, setComponentName] = useState('');
  const [hasErrors, setHasErrors] = useState(false);

  useEffect(() => {
    if (selectedComponent) {
      setConfigText(JSON.stringify(selectedComponent.config, null, 2));
      setComponentName(selectedComponent.name);
      setHasErrors(false);
    } else {
      setConfigText('');
      setComponentName('');
      setHasErrors(false);
    }
  }, [selectedComponent]);

  const handleConfigChange = (value: string | undefined) => {
    if (!value || !selectedComponent) return;

    try {
      const config = JSON.parse(value);
      setConfigText(value);
      setHasErrors(false);
      updateComponent(selectedComponent.id, { config });
    } catch {
      setConfigText(value);
      setHasErrors(true);
    }
  };

  const handleNameChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const newName = event.target.value;
    setComponentName(newName);
    if (selectedComponent) {
      updateComponent(selectedComponent.id, { name: newName });
    }
  };

  const handleDelete = () => {
    if (selectedComponent && window.confirm('Delete this component?')) {
      deleteComponent(selectedComponent.id);
    }
  };

  if (!selectedComponent) {
    return (
      <div className="h-full flex items-center justify-center vscode-sidebar">
        <div className="text-center text-muted">
          <div className="text-2xl mb-3">⚙️</div>
          <h3 className="text-sm font-medium mb-2 text-primary">No Component Selected</h3>
          <p className="text-xs text-secondary">Select a component to edit its configuration</p>
        </div>
      </div>
    );
  }

  const definition = getComponentDefinition(selectedComponent.type, selectedComponent.subtype);

  return (
    <div className="h-full flex flex-col vscode-sidebar">
      {/* Header */}
      <div className="p-3 border-b border-primary">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-3">
            <div
              className="w-4 h-4 rounded-full shadow-sm"
              style={{ backgroundColor: definition?.color || '#6b7280' }}
            />
            <div>
              <h3 className="text-sm font-medium text-primary">
                {definition?.label || selectedComponent.subtype}
              </h3>
              <p className="text-xs text-secondary">{selectedComponent.type}</p>
            </div>
          </div>

          <button
            onClick={handleDelete}
            className="px-2 py-1 text-xs text-white rounded transition-all"
            style={{ background: 'var(--vscode-red)' }}
            title="Delete this component"
          >
            🗑️ Delete
          </button>
        </div>

        {/* Component Name Input */}
        <div>
          <label htmlFor="component-name" className="block text-sm font-medium text-secondary mb-2">
            Component Name
          </label>
          <input
            id="component-name"
            type="text"
            value={componentName}
            onChange={handleNameChange}
            className="w-full px-2 py-1 text-xs text-primary placeholder-muted focus:outline-none transition-colors"
            style={{
              background: 'var(--vscode-input-bg)',
              border: '1px solid var(--vscode-input-border)',
              borderRadius: '2px',
            }}
            placeholder="Enter component name..."
          />
        </div>
      </div>

      {/* Description */}
      {definition?.description && (
        <div
          className="p-3 border-b border-primary"
          style={{ background: 'var(--vscode-bg-tertiary)' }}
        >
          <p className="text-xs" style={{ color: 'var(--vscode-blue-light)' }}>
            {definition.description}
          </p>
        </div>
      )}

      {/* Configuration Editor */}
      <div className="flex-1 flex flex-col">
        <div
          className="px-3 py-2 border-b border-primary"
          style={{ background: 'var(--vscode-bg-tertiary)' }}
        >
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-medium text-primary">Configuration</h4>
            {hasErrors && (
              <span
                className="text-xs px-2 py-1 rounded"
                style={{
                  color: 'var(--vscode-red)',
                  background: 'rgba(248, 81, 73, 0.2)',
                  border: '1px solid var(--vscode-red)',
                }}
              >
                Invalid JSON
              </span>
            )}
          </div>
        </div>

        <div className="flex-1">
          <Editor
            height="100%"
            defaultLanguage="json"
            value={configText}
            onChange={handleConfigChange}
            options={{
              minimap: { enabled: false },
              lineNumbers: 'on',
              roundedSelection: false,
              scrollBeyondLastLine: false,
              automaticLayout: true,
              fontSize: 12,
              wordWrap: 'on',
              tabSize: 2,
            }}
            theme="vs-dark"
          />
        </div>
      </div>

      {/* Component Info Footer */}
      <div
        className="p-3 border-t border-primary"
        style={{ background: 'var(--vscode-bg-tertiary)' }}
      >
        <div className="space-y-1 text-xs text-muted">
          <div className="flex justify-between">
            <span>ID:</span>
            <span className="font-mono text-secondary">{selectedComponent.id}</span>
          </div>
          <div className="flex justify-between">
            <span>Type:</span>
            <span className="text-secondary">
              {selectedComponent.type}/{selectedComponent.subtype}
            </span>
          </div>
          <div className="flex justify-between">
            <span>Position:</span>
            <span className="text-secondary">
              X: {Math.round(selectedComponent.position.x)}, Y:{' '}
              {Math.round(selectedComponent.position.y)}
            </span>
          </div>
          <div className="flex justify-between">
            <span>Depth:</span>
            <span className="text-secondary">
              {(() => {
                const depths = calculateGlobalDepths(components, connections, groups);
                return depths.get(selectedComponent.id) ?? 0;
              })()}
            </span>
          </div>
          <div className="flex justify-between">
            <span>Local Z:</span>
            <span className="text-secondary">
              {(() => {
                const extendedGroups = [...groups];
                if (!groups.some(g => g.name === 'Global' || g.id === 'Global')) {
                  extendedGroups.push({
                    id: 'Global',
                    name: 'Global',
                    type: 'subsystem' as const,
                    match_type: 'source,sink,transform,route',
                    match_name: '*',
                    description: 'Global group for all ungrouped components',
                    position: { x: 0, y: 0 },
                    size: { width: 400, height: 300 },
                  });
                }
                const groupedComponents = groupComponents(components, extendedGroups);
                const localDepths = calculateLocalDepths(
                  components,
                  connections,
                  extendedGroups,
                  groupedComponents
                );
                const zValues = calculateZ(
                  components,
                  connections,
                  localDepths,
                  extendedGroups,
                  groupedComponents
                );
                return zValues.get(selectedComponent.id) ?? 0;
              })()}
            </span>
          </div>
          {selectedComponent.inputs.length > 0 && (
            <div className="flex justify-between">
              <span>Inputs:</span>
              <span className="text-secondary">{selectedComponent.inputs.length}</span>
            </div>
          )}
          {selectedComponent.outputs && selectedComponent.outputs.length > 0 && (
            <div className="flex justify-between">
              <span>Outputs:</span>
              <span className="text-secondary">{selectedComponent.outputs.length}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
