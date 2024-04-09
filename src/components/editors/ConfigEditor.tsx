import React, { useState, useEffect } from "react";
import Editor from "@monaco-editor/react";
import { usePipelineStore } from "../../stores/pipelineStore";
import { getComponentDefinition } from "../../data/componentDefinitions";

export const ConfigEditor: React.FC = () => {
  const {
    selectedComponent,
    updateComponent,
    getComponentDepth,
    getComponentLocalZ,
    getComponentGridPosition,
  } = usePipelineStore();
  const [configText, setConfigText] = useState("");
  const [componentName, setComponentName] = useState("");
  const [hasErrors, setHasErrors] = useState(false);

  useEffect(() => {
    if (selectedComponent) {
      setConfigText(JSON.stringify(selectedComponent.config, null, 2));
      setComponentName(selectedComponent.name);
      setHasErrors(false);
    } else {
      setConfigText("");
      setComponentName("");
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

  if (!selectedComponent) {
    return (
      <div className="w-96 glassmorphism border-l border-white/20 flex items-center justify-center animate-fade-in">
        <div className="text-center text-white/80">
          <div className="text-6xl mb-4 animate-pulse-slow">⚙️</div>
          <h3 className="text-lg font-medium mb-2 text-white">
            No Component Selected
          </h3>
          <p className="text-sm">
            Select a component to edit its configuration
          </p>
        </div>
      </div>
    );
  }

  const definition = getComponentDefinition(
    selectedComponent.type,
    selectedComponent.subtype
  );

  return (
    <div className="w-96 glassmorphism border-l border-white/20 flex flex-col h-full animate-fade-in">
      {/* Header */}
      <div className="p-4 border-b border-white/20">
        <div className="flex items-center mb-3">
          <div
            className="w-4 h-4 rounded-full mr-3"
            style={{ backgroundColor: definition?.color || "#6b7280" }}
          />
          <div>
            <h3 className="text-lg font-semibold text-white">
              {definition?.label || selectedComponent.subtype}
            </h3>
            <p className="text-sm text-white/80">{selectedComponent.type}</p>
          </div>
        </div>

        {/* Component Name */}
        <div>
          <label
            htmlFor="component-name"
            className="block text-sm font-medium text-white mb-1"
          >
            Component Name
          </label>
          <input
            id="component-name"
            type="text"
            value={componentName}
            onChange={handleNameChange}
            className="w-full px-3 py-2 bg-white/20 backdrop-blur-sm border border-white/30 rounded-md shadow-sm focus:ring-blue-400 focus:border-blue-400 text-sm text-white placeholder-white/60"
            placeholder="Enter component name..."
          />
        </div>
      </div>

      {/* Description */}
      {definition?.description && (
        <div className="p-4 bg-blue-500/20 backdrop-blur-sm border-b border-blue-400/30">
          <p className="text-sm text-white">{definition.description}</p>
        </div>
      )}

      {/* Configuration Editor */}
      <div className="flex-1 flex flex-col">
        <div className="px-4 py-2 border-b border-white/20 bg-white/10 backdrop-blur-sm">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-medium text-white">Configuration</h4>
            {hasErrors && (
              <span className="text-xs text-red-600 bg-red-100 px-2 py-1 rounded">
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
              lineNumbers: "on",
              roundedSelection: false,
              scrollBeyondLastLine: false,
              automaticLayout: true,
              fontSize: 12,
              wordWrap: "on",
              tabSize: 2,
            }}
            theme="vs-dark"
          />
        </div>
      </div>

      {/* Footer with component info */}
      <div className="p-4 border-t border-white/20 bg-white/10 backdrop-blur-sm">
        <div className="space-y-2 text-xs text-white/80">
          <div>
            <strong>ID:</strong> {selectedComponent.id}
          </div>
          <div>
            <strong>Type:</strong> {selectedComponent.type}/
            {selectedComponent.subtype}
          </div>
          <div>
            <strong>Position:</strong> Depth{" "}
            {getComponentDepth(selectedComponent.id)}, Local Z{" "}
            {getComponentLocalZ(selectedComponent.id)}
          </div>
          <div>
            <strong>Coordinates:</strong> X {selectedComponent.position.x}, Y{" "}
            {selectedComponent.position.y}
          </div>
          <div>
            <strong>Grid:</strong> Col{" "}
            {getComponentGridPosition(selectedComponent.id).col}, Row{" "}
            {getComponentGridPosition(selectedComponent.id).row}
          </div>
          {selectedComponent.inputs.length > 0 && (
            <div>
              <strong>Inputs:</strong> {selectedComponent.inputs.length}
            </div>
          )}
          {selectedComponent.outputs &&
            selectedComponent.outputs.length > 0 && (
              <div>
                <strong>Outputs:</strong> {selectedComponent.outputs.length}
              </div>
            )}
        </div>
      </div>
    </div>
  );
};
