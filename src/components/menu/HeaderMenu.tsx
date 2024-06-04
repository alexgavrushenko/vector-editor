import React from 'react';

interface HeaderMenuProps {
  onImportToml: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onExportToml: () => void;
  onLoadDemo: () => void;
  onClear: () => void;

  autoLayout: boolean;
  onAutoLayoutChange: (enabled: boolean) => void;

  hasComponents: boolean;
  importError: string | null;
}

export const HeaderMenu: React.FC<HeaderMenuProps> = ({
  onImportToml,
  onExportToml,
  onLoadDemo,
  onClear,
  autoLayout,
  onAutoLayoutChange,
  hasComponents,
  importError,
}) => {
  return (
    <header className="glassmorphism border-b border-white/20 shadow-glassmorphism backdrop-blur-xl animate-fade-in">
      <div className="px-6 py-4">
        {/* Title */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white">Vector Pipeline Editor</h1>
            <p className="text-sm text-white/80 mt-1">
              Design and visualize your Vector data pipelines
            </p>
          </div>

          {/* Quick Actions */}
          <div className="flex items-center gap-2">
            <button
              onClick={onLoadDemo}
              className="btn-modern from-purple-500 to-pink-500 text-white px-4 py-2 rounded-lg text-sm font-medium shadow-glow-violet hover:shadow-glow-violet"
            >
              📋 Load Demo
            </button>
            <button
              onClick={onClear}
              className="btn-modern from-red-500 to-orange-500 text-white px-4 py-2 rounded-lg text-sm font-medium shadow-glow-red hover:shadow-glow-red"
              title="Clear Pipeline"
            >
              🗑️ Clear
            </button>
          </div>
        </div>

        {/* Menu Sections */}
        <div className="mt-4 flex flex-wrap items-center gap-4">
          {/* File Operations */}
          <div className="flex items-center gap-2 bg-white/10 backdrop-blur-sm px-3 py-2 rounded-lg border border-white/20">
            <span className="text-sm font-medium text-white">📁 File:</span>

            {/* Import */}
            <label className="cursor-pointer">
              <input type="file" accept=".toml" onChange={onImportToml} className="hidden" />
              <span className="btn-modern from-blue-500 to-purple-500 text-white px-3 py-1.5 rounded-lg text-sm font-medium shadow-glow hover:shadow-glow transition-all">
                📥 Import TOML
              </span>
            </label>

            {/* Export */}
            <button
              onClick={onExportToml}
              disabled={!hasComponents}
              className="btn-modern from-emerald-500 to-cyan-500 text-white px-3 py-1.5 rounded-lg text-sm font-medium shadow-glow-green hover:shadow-glow-green transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              📤 Export TOML
            </button>
          </div>

          {/* Layout Options */}
          <div className="flex items-center gap-2 glassmorphism px-3 py-2 rounded-lg border border-white/20">
            <span className="text-sm font-medium text-white">🎯 Layout:</span>

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={autoLayout}
                onChange={e => onAutoLayoutChange(e.target.checked)}
                className="w-4 h-4 text-violet-600 bg-white/20 border-white/30 rounded focus:ring-violet-500 focus:ring-2"
              />
              <span className="text-sm text-white">Auto-arrange</span>
            </label>
          </div>
        </div>

        {/* Import Error */}
        {importError && (
          <div className="mt-4 p-3 bg-red-100 border border-red-300 rounded-lg">
            <div className="flex items-center">
              <span className="text-red-600 mr-2"></span>
              <p className="text-red-800 text-sm">{importError}</p>
            </div>
          </div>
        )}
      </div>
    </header>
  );
};
