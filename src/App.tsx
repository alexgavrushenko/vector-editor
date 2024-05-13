import React, { useState } from 'react';
import { MainLayout } from './components/layout/MainLayout';
import { usePipelineStore } from './stores/pipelineStore';
import { parseVectorToml, generateVectorToml } from './utils/tomlParser';

function App() {
  const {
    loadPipeline,
    exportPipeline,
    clearPipeline,
    components,
    autoLayout,
    setAutoLayout,
    applyAutoLayout,
  } = usePipelineStore();
  const [importError, setImportError] = useState<string | null>(null);

  const handleImportToml = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async e => {
      try {
        const content = e.target?.result as string;
        const pipeline = await parseVectorToml(content);
        loadPipeline(pipeline);
        setImportError(null);
      } catch (error) {
        setImportError(error instanceof Error ? error.message : 'Unknown import error');
      }
    };
    reader.readAsText(file);

    event.target.value = '';
  };

  const handleExportToml = () => {
    try {
      const pipeline = exportPipeline();
      const tomlContent = generateVectorToml(pipeline);

      const blob = new Blob([tomlContent], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'vector.toml';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      alert(`Export failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const handleLoadDemo = async () => {
    try {
      const response = await fetch('/vector.toml');
      if (!response.ok) {
        throw new Error('Failed to load demo configuration');
      }
      const content = await response.text();
      const pipeline = await parseVectorToml(content);
      loadPipeline(pipeline);
      setImportError(null);

      if (autoLayout) {
        setTimeout(() => applyAutoLayout(), 200);
      }
    } catch (error) {
      setImportError(error instanceof Error ? error.message : 'Failed to load demo');
    }
  };

  return (
    <MainLayout
      onImportToml={handleImportToml}
      onExportToml={handleExportToml}
      onLoadDemo={handleLoadDemo}
      onClearPipeline={clearPipeline}
      autoLayout={autoLayout}
      onAutoLayoutChange={setAutoLayout}
      hasComponents={components.length > 0}
      importError={importError}
    />
  );
}

export default App;
