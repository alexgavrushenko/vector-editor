import React from 'react';
import { usePipelineStore } from '../../stores/pipelineStore';

interface TopToolbarProps {
  onImportToml: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onExportToml: () => void;
  onLoadDemo: () => void;
  onClearPipeline: () => void;
  autoLayout: boolean;
  onAutoLayoutChange: (enabled: boolean) => void;
  hasComponents: boolean;
  importError: string | null;
  isRightPanelOpen: boolean;
  onToggleRightPanel: () => void;
}

export const TopToolbar: React.FC<TopToolbarProps> = ({
  onImportToml,
  onExportToml,
  onLoadDemo,
  onClearPipeline,
  autoLayout,
  onAutoLayoutChange,
  hasComponents,
  importError,
  isRightPanelOpen,
  onToggleRightPanel,
}) => {
  const { components, connections, applyAutoLayout } = usePipelineStore();

  return (
    <div className="h-10 border-b border-primary vscode-titlebar flex items-center justify-between px-4">
      {/* Left Section - App Title */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-4">
          <h1 className="text-sm font-medium text-white">Vector Pipeline Editor</h1>
          <div className="text-xs text-secondary">
            {components.length} components • {connections.length} connections
          </div>
        </div>
      </div>

      {/* Center Section - File Operations & Auto Layout */}
      <div className="flex items-center gap-4">
        {/* File Operations Bar */}
        <div className="flex items-center gap-1 px-2 py-1 border border-primary rounded">
          <button
            onClick={onLoadDemo}
            className="px-3 py-1 vscode-button text-xs font-medium rounded hover:scale-105 transition-all"
          >
            📋 Demo
          </button>

          <label className="cursor-pointer">
            <input type="file" accept=".toml" onChange={onImportToml} className="hidden" />
            <span className="px-3 py-1 vscode-button text-xs font-medium rounded hover:scale-105 transition-all inline-block">
              📥 Import
            </span>
          </label>

          <button
            onClick={onExportToml}
            className="px-3 py-1 vscode-button text-xs font-medium rounded hover:scale-105 transition-all disabled:opacity-50"
            disabled={!hasComponents}
          >
            📤 Export
          </button>

          <button
            onClick={onClearPipeline}
            className="px-3 py-1 vscode-button-secondary text-xs font-medium rounded transition-all disabled:opacity-50"
            disabled={!hasComponents}
          >
            🗑️ Clear
          </button>
        </div>

        {/* Auto Layout Toggle */}
        <div className="flex items-center gap-2 px-2 py-1">
          <span className="text-xs font-medium text-secondary">🎯</span>
          <label className="flex items-center gap-1 cursor-pointer">
            <input
              type="checkbox"
              checked={autoLayout}
              onChange={e => onAutoLayoutChange(e.target.checked)}
              className="w-3 h-3 text-blue-600 bg-gray-700 border-gray-600 rounded focus:ring-blue-500 focus:ring-1"
            />
            <span className="text-xs text-primary">Auto-arrange</span>
          </label>
        </div>
      </div>

      {/* Right Section - Panel Toggle */}
      <div className="flex items-center gap-1">
        <button
          onClick={onToggleRightPanel}
          className={`p-1 rounded text-secondary hover:text-primary transition-all ${
            isRightPanelOpen ? 'vscode-button-secondary' : ''
          }`}
          title="Toggle Configuration Panel"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 100 4m0-4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 100 4m0-4v2m0-6V4"
            />
          </svg>
        </button>
      </div>

      {/* Error Message */}
      {importError && (
        <div className="absolute top-full left-0 right-0 bg-red-500/95 text-primary border border-red-400 p-2 text-sm backdrop-blur-sm">
          Error: {importError}
        </div>
      )}
    </div>
  );
};
