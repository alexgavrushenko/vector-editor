import React, { useState, useRef, useEffect } from 'react';
import Editor from '@monaco-editor/react';
import {
  sourceDefinitions,
  transformDefinitions,
  sinkDefinitions,
  ComponentDefinition,
} from '../../data/componentDefinitions';
import { VectorComponent } from '../../types';
import { usePipelineStore } from '../../stores/pipelineStore';

interface AddComponentModalProps {
  isOpen: boolean;
  position: { x: number; y: number };
  flowPosition: { x: number; y: number };
  onClose: () => void;
}

export const AddComponentModal: React.FC<AddComponentModalProps> = ({
  isOpen,
  position,
  flowPosition,
  onClose,
}) => {
  const [selectedDefinition, setSelectedDefinition] = useState<ComponentDefinition | null>(null);
  const [componentName, setComponentName] = useState('');
  const [configText, setConfigText] = useState('{}');
  const [hasConfigError, setHasConfigError] = useState(false);
  const modalRef = useRef<HTMLDivElement>(null);
  const { addComponent } = usePipelineStore();

  const allDefinitions = [...sourceDefinitions, ...transformDefinitions, ...sinkDefinitions];

  const generateId = () => `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

  useEffect(() => {
    if (isOpen) {
      setSelectedDefinition(null);
      setComponentName('');
      setConfigText('{}');
      setHasConfigError(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (selectedDefinition) {
      const defaultConfig = selectedDefinition.defaultConfig || {};
      setConfigText(JSON.stringify(defaultConfig, null, 2));
      setComponentName(`${selectedDefinition.label}_${Date.now()}`);
      setHasConfigError(false);
    }
  }, [selectedDefinition]);

  const handleConfigChange = (value: string | undefined) => {
    if (!value) return;

    setConfigText(value);
    try {
      JSON.parse(value);
      setHasConfigError(false);
    } catch {
      setHasConfigError(true);
    }
  };

  const handleCreate = () => {
    if (!selectedDefinition || !componentName.trim()) return;

    let config = {};
    try {
      config = JSON.parse(configText);
    } catch {
      setHasConfigError(true);
      return;
    }

    const component: VectorComponent = {
      id: generateId(),
      type: selectedDefinition.type,
      subtype: selectedDefinition.subtype,
      name: componentName.trim(),
      position: flowPosition,
      config,
      inputs: [],
    };

    if (selectedDefinition.subtype === 'route') {
      component.outputs = Object.keys(config);
    }

    addComponent(component);
    onClose();
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (modalRef.current && !modalRef.current.contains(event.target as Node)) {
        onClose();
      }
    };

    const handleEscapeKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleEscapeKey);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscapeKey);
    };
  }, [isOpen, onClose]);

  const getModalPosition = () => {
    const modalWidth = 500;
    const modalHeight = 600;
    const margin = 20;

    let x = position.x;
    let y = position.y;

    if (x + modalWidth > window.innerWidth - margin) {
      x = window.innerWidth - modalWidth - margin;
    }

    if (y + modalHeight > window.innerHeight - margin) {
      y = window.innerHeight - modalHeight - margin;
    }

    x = Math.max(margin, x);
    y = Math.max(margin, y);

    return { x, y };
  };

  if (!isOpen) return null;

  const modalPosition = getModalPosition();

  return (
    <div className="fixed inset-0 z-[10000] bg-black/50 backdrop-blur-sm">
      <div
        ref={modalRef}
        className="fixed surface-primary border border-primary rounded-lg shadow-2xl"
        style={{
          left: `${modalPosition.x}px`,
          top: `${modalPosition.y}px`,
          width: '500px',
          height: '600px',
        }}
      >
        {/* Header */}
        <div className="p-4 border-b border-primary flex items-center justify-between">
          <h2 className="text-lg font-semibold text-primary">Add Component</h2>
          <button onClick={onClose} className="text-muted hover:text-primary transition-colors">
            ✕
          </button>
        </div>

        {/* Content */}
        <div className="p-4 flex flex-col gap-4 h-[calc(100%-120px)]">
          {/* Component Type Selection */}
          <div>
            <label className="block text-sm font-medium text-secondary mb-2">Component Type</label>
            <select
              value={
                selectedDefinition ? `${selectedDefinition.type}-${selectedDefinition.subtype}` : ''
              }
              onChange={e => {
                if (!e.target.value) {
                  setSelectedDefinition(null);
                  return;
                }
                const [type, subtype] = e.target.value.split('-');
                const definition = allDefinitions.find(
                  def => def.type === type && def.subtype === subtype
                );
                setSelectedDefinition(definition || null);
              }}
              className="w-full px-3 py-2 surface-elevated border border-secondary rounded-lg text-primary focus:border-blue-400 focus:outline-none transition-colors"
            >
              <option value="">Select component type...</option>
              <optgroup label="Sources">
                {sourceDefinitions.map(def => (
                  <option key={`${def.type}-${def.subtype}`} value={`${def.type}-${def.subtype}`}>
                    {def.label} - {def.description}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Transforms">
                {transformDefinitions.map(def => (
                  <option key={`${def.type}-${def.subtype}`} value={`${def.type}-${def.subtype}`}>
                    {def.label} - {def.description}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Sinks">
                {sinkDefinitions.map(def => (
                  <option key={`${def.type}-${def.subtype}`} value={`${def.type}-${def.subtype}`}>
                    {def.label} - {def.description}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          {/* Component Name */}
          {selectedDefinition && (
            <div>
              <label className="block text-sm font-medium text-secondary mb-2">
                Component Name
              </label>
              <input
                type="text"
                value={componentName}
                onChange={e => setComponentName(e.target.value)}
                className="w-full px-3 py-2 surface-elevated border border-secondary rounded-lg text-primary placeholder-muted focus:border-blue-400 focus:outline-none transition-colors"
                placeholder="Enter component name..."
              />
            </div>
          )}

          {/* Configuration JSON */}
          {selectedDefinition && (
            <div className="flex-1 flex flex-col">
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm font-medium text-secondary">Configuration (JSON)</label>
                {hasConfigError && (
                  <span className="text-xs text-red-300 bg-red-500/30 px-2 py-1 rounded border border-red-400">
                    Invalid JSON
                  </span>
                )}
              </div>
              <div className="flex-1 border border-secondary rounded-lg overflow-hidden">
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
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-primary flex justify-end gap-2">
          <button
            onClick={onClose}
            className="px-4 py-2 surface-secondary border border-secondary rounded-lg text-secondary hover:bg-surface-elevated transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleCreate}
            disabled={!selectedDefinition || !componentName.trim() || hasConfigError}
            className="px-4 py-2 bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white rounded-lg hover:scale-105 transition-all shadow-lg shadow-blue-500/30 hover:shadow-blue-500/50 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
          >
            Create Component
          </button>
        </div>
      </div>
    </div>
  );
};
