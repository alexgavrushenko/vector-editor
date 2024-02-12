import React, { useState } from 'react';
import { sourceDefinitions, transformDefinitions, sinkDefinitions, ComponentDefinition } from '../../data/componentDefinitions';
import { VectorComponent } from '../../types';
import { usePipelineStore } from '../../stores/pipelineStore';

export const ComponentPalette: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'sources' | 'transforms' | 'sinks'>('sources');
  const { addComponent } = usePipelineStore();

  const generateId = () => `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

  const handleDragStart = (event: React.DragEvent, definition: ComponentDefinition) => {
    const componentData = {
      definition,
      id: generateId(),
    };
    event.dataTransfer.setData('application/reactflow', JSON.stringify(componentData));
    event.dataTransfer.effectAllowed = 'move';
  };

  const handleAddComponent = (definition: ComponentDefinition) => {
    const component: VectorComponent = {
      id: generateId(),
      type: definition.type,
      subtype: definition.subtype,
      name: `${definition.label} ${Date.now()}`,
      position: { x: Math.random() * 300 + 100, y: Math.random() * 300 + 100 },
      config: { ...definition.defaultConfig },
      inputs: []
    };

    if (definition.subtype === 'route') {
      component.outputs = Object.keys(definition.defaultConfig);
    }

    addComponent(component);
  };

  const renderComponentList = (definitions: ComponentDefinition[]) => (
    <div className="space-y-2">
      {definitions.map((definition) => (
        <div
          key={`${definition.type}-${definition.subtype}`}
          className="p-3 bg-white border border-gray-200 rounded-lg cursor-move hover:shadow-md transition-shadow"
          draggable
          onDragStart={(e) => handleDragStart(e, definition)}
          onClick={() => handleAddComponent(definition)}
        >
          <div className="flex items-center">
            <div
              className={`w-3 h-3 rounded-full mr-3`}
              style={{ backgroundColor: definition.color }}
            />
            <div className="flex-1">
              <div className="font-medium text-gray-900">{definition.label}</div>
              <div className="text-xs text-gray-500">{definition.description}</div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );

  const tabs = [
    { id: 'sources' as const, label: 'Sources', count: sourceDefinitions.length },
    { id: 'transforms' as const, label: 'Transforms', count: transformDefinitions.length },
    { id: 'sinks' as const, label: 'Sinks', count: sinkDefinitions.length },
  ];

  return (
    <div className="w-80 bg-gray-50 border-r border-gray-200 flex flex-col h-full">
      {/* Header */}
      <div className="p-4 border-b border-gray-200">
        <h2 className="text-lg font-semibold text-gray-900">Components</h2>
        <p className="text-sm text-gray-500 mt-1">Drag components to canvas or click to add</p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-200">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`
              flex-1 px-4 py-3 text-sm font-medium border-b-2 transition-colors
              ${activeTab === tab.id
                ? 'border-blue-500 text-blue-600 bg-blue-50'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-100'
              }
            `}
          >
            {tab.label}
            <span className="ml-2 text-xs bg-gray-200 text-gray-600 px-2 py-1 rounded-full">
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* Component Lists */}
      <div className="flex-1 overflow-y-auto p-4">
        {activeTab === 'sources' && renderComponentList(sourceDefinitions)}
        {activeTab === 'transforms' && renderComponentList(transformDefinitions)}
        {activeTab === 'sinks' && renderComponentList(sinkDefinitions)}
      </div>

      {/* Footer */}
      <div className="p-4 border-t border-gray-200 bg-white">
        <div className="text-xs text-gray-500">
          <strong>Tip:</strong> Drag components to canvas to create your pipeline
        </div>
      </div>
    </div>
  );
};