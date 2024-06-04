import React, { useState } from 'react';
import {
  sourceDefinitions,
  transformDefinitions,
  sinkDefinitions,
  ComponentDefinition,
} from '../../data/componentDefinitions';
import { VectorComponent } from '../../types';
import { usePipelineStore } from '../../stores/pipelineStore';

export const ComponentPalette: React.FC = () => {
  const [activeCategory, setActiveCategory] = useState<'sources' | 'transforms' | 'sinks'>(
    'sources'
  );
  const { addComponent } = usePipelineStore();

  const generateId = () => `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

  const handleAddComponent = (definition: ComponentDefinition) => {
    const component: VectorComponent = {
      id: generateId(),
      type: definition.type,
      subtype: definition.subtype,
      name: `${definition.label}_${Date.now()}`,
      position: {
        x: Math.random() * 200 + 100,
        y: Math.random() * 200 + 100,
      },
      config: { ...definition.defaultConfig },
      inputs: [],
    };

    if (definition.subtype === 'route') {
      component.outputs = Object.keys(definition.defaultConfig);
    }

    addComponent(component);
  };

  const categories = [
    {
      id: 'sources' as const,
      label: 'Sources',
      definitions: sourceDefinitions,
      color: 'rgb(var(--vscode-source-color))',
      icon: '📥',
    },
    {
      id: 'transforms' as const,
      label: 'Transforms',
      definitions: transformDefinitions,
      color: 'rgb(var(--vscode-transform-color))',
      icon: '⚙️',
    },
    {
      id: 'sinks' as const,
      label: 'Sinks',
      definitions: sinkDefinitions,
      color: 'rgb(var(--vscode-sink-color))',
      icon: '📤',
    },
  ];

  const activeDefinitions = categories.find(c => c.id === activeCategory)?.definitions || [];

  return (
    <div className="h-full flex flex-col vscode-sidebar">
      {/* Header */}
      <div className="p-3 border-b border-primary">
        <h2 className="text-sm font-medium text-primary mb-3">Components</h2>

        {/* Category Tabs */}
        <div
          className="flex gap-0"
          style={{ background: 'var(--vscode-bg-tertiary)', borderRadius: '2px' }}
        >
          {categories.map(category => (
            <button
              key={category.id}
              onClick={() => setActiveCategory(category.id)}
              className={`flex-1 px-2 py-1 text-xs font-medium transition-all`}
              style={{
                background:
                  activeCategory === category.id ? 'var(--vscode-list-active)' : 'transparent',
                color:
                  activeCategory === category.id
                    ? 'var(--vscode-text-white)'
                    : 'var(--vscode-text-secondary)',
                borderRadius: '2px',
              }}
            >
              <span className="mr-1">{category.icon}</span>
              {category.label}
            </button>
          ))}
        </div>
      </div>

      {/* Component List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {activeDefinitions.map(definition => (
          <button
            key={`${definition.type}-${definition.subtype}`}
            onClick={() => handleAddComponent(definition)}
            className="w-full p-2 text-left group transition-all hover:vscode-list-hover"
            style={{
              background: 'transparent',
              border: '1px solid transparent',
              borderRadius: '2px',
            }}
            onMouseEnter={e => {
              e.currentTarget.style.background = 'var(--vscode-list-hover)';
            }}
            onMouseLeave={e => {
              e.currentTarget.style.background = 'transparent';
            }}
          >
            <div className="flex items-center gap-3">
              <div
                className="w-3 h-3 flex-shrink-0"
                style={{ backgroundColor: definition.color, borderRadius: '2px' }}
              />
              <div className="flex-1 min-w-0">
                <div className="text-primary text-xs font-medium truncate">{definition.label}</div>
                <div className="text-secondary text-xs truncate">{definition.description}</div>
              </div>
              <div className="text-secondary">
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 6v6m0 0v6m0-6h6m-6 0H6"
                  />
                </svg>
              </div>
            </div>
          </button>
        ))}
      </div>

      {/* Instructions */}
      <div className="p-2 border-t border-primary">
        <p className="text-xs text-muted text-center">Click a component to add it to the canvas</p>
      </div>
    </div>
  );
};
