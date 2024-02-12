import React, { useState } from 'react';
import { ComponentPalette } from './components/palette/ComponentPalette';
import { PipelineCanvasWithProvider } from './components/canvas/PipelineCanvas';
import { ConfigEditor } from './components/editors/ConfigEditor';
import { usePipelineStore } from './stores/pipelineStore';
import { parseVectorToml, generateVectorToml } from './utils/tomlParser';
import { arrangeComponents } from './utils/layoutUtils';
import { arrangeComponentsSimpleGroups } from './utils/simpleGroupLayout';

function App() {
  const { loadPipeline, exportPipeline, clearPipeline, components, connections, groups } = usePipelineStore();
  const [importError, setImportError] = useState<string | null>(null);

  const handleImportToml = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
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
    
    // Reset the input so the same file can be selected again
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
      console.error('Export error:', error);
      alert(`Export failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const handleLoadDemo = async () => {
    try {
      // Load the demo vector.toml from the parent directory
      const response = await fetch('/vector.toml');
      if (!response.ok) {
        throw new Error('Failed to load demo configuration');
      }
      const content = await response.text();
      const pipeline = await parseVectorToml(content);
      loadPipeline(pipeline);
      setImportError(null);
    } catch (error) {
      setImportError(error instanceof Error ? error.message : 'Failed to load demo');
    }
  };

  const handleAutoLayout = async () => {
    try {
      console.log('=== AUTO LAYOUT BUTTON CLICKED ===');
      console.log('Components:', components.length, 'Groups:', groups.length);
      
      if (groups.length > 0) {
        console.log('Using group-aware layout...');
        const { components: arrangedComponents, groups: arrangedGroups } = 
          await arrangeComponentsSimpleGroups(components, connections, groups);
        
        const pipeline = exportPipeline();
        loadPipeline({
          ...pipeline,
          components: arrangedComponents,
          groups: arrangedGroups
        });
      } else {
        console.log('Using standard ELK layout...');
        const arrangedComponents = await arrangeComponents(components, connections);
        const pipeline = exportPipeline();
        loadPipeline({
          ...pipeline,
          components: arrangedComponents
        });
      }
    } catch (error) {
      console.error('Auto layout failed:', error);
    }
  };

  const handleExportElkJson = () => {
    try {
      // Create ELK graph structure for current pipeline
      const elkGraph = {
        id: 'root',
        layoutOptions: {
          'elk.algorithm': 'layered',
          'elk.direction': 'RIGHT',
          'elk.spacing.nodeNode': '150',
          'elk.layered.spacing.nodeNodeBetweenLayers': '175',
          'elk.spacing.edgeNode': '50',
          'elk.spacing.edgeEdge': '30'
        },
        children: components.map(component => ({
          id: component.id,
          name: component.name,
          type: component.type,
          subtype: component.subtype,
          width: 200,
          height: 80,
          position: component.position
        })),
        edges: connections.map(conn => ({
          id: conn.id,
          sources: [conn.source],
          targets: [conn.target],
          sourceHandle: conn.sourceHandle,
          targetHandle: conn.targetHandle
        }))
      };

      // Add group information
      const elkWithGroups = {
        ...elkGraph,
        groups: groups.map(group => ({
          id: group.id,
          name: group.name,
          type: group.type,
          match_name: group.match_name,
          position: group.position,
          size: group.size
        })),
        metadata: {
          totalComponents: components.length,
          totalConnections: connections.length,
          totalGroups: groups.length,
          timestamp: new Date().toISOString()
        }
      };

      const jsonContent = JSON.stringify(elkWithGroups, null, 2);
      
      const blob = new Blob([jsonContent], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'elk-graph.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      console.log('ELK Graph JSON exported:', elkWithGroups);
    } catch (error) {
      console.error('ELK export error:', error);
      alert(`ELK export failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  return (
    <div className="h-screen flex flex-col bg-gray-100">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Vector Pipeline Editor</h1>
            <p className="text-sm text-gray-500">Visual editor for Vector.dev configurations</p>
          </div>
          
          <div className="flex items-center space-x-4">
            {/* Import */}
            <label className="cursor-pointer bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors">
              Import TOML
              <input
                type="file"
                accept=".toml,.txt"
                onChange={handleImportToml}
                className="hidden"
              />
            </label>
            
            {/* Export */}
            <button
              onClick={handleExportToml}
              className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors"
            >
              Export TOML
            </button>
            
            {/* Load Demo */}
            <button
              onClick={handleLoadDemo}
              className="bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700 transition-colors"
            >
              Load Demo
            </button>
            
            {/* Auto Layout */}
            <button
              onClick={handleAutoLayout}
              className="bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition-colors"
              disabled={components.length === 0}
            >
              Auto Layout
            </button>
            
            {/* Export ELK JSON */}
            <button
              onClick={handleExportElkJson}
              className="bg-orange-600 text-white px-4 py-2 rounded-lg hover:bg-orange-700 transition-colors"
              disabled={components.length === 0}
            >
              Export ELK JSON
            </button>
            
            {/* Clear */}
            <button
              onClick={clearPipeline}
              className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 transition-colors"
            >
              Clear
            </button>
          </div>
        </div>
        
        {/* Import Error */}
        {importError && (
          <div className="mt-4 p-3 bg-red-100 border border-red-300 rounded-lg">
            <p className="text-red-800 text-sm">{importError}</p>
          </div>
        )}
      </header>

      {/* Main Content */}
      <div className="flex-1 flex">
        {/* Component Palette */}
        <ComponentPalette />
        
        {/* Canvas */}
        <PipelineCanvasWithProvider />
        
        {/* Configuration Editor */}
        <ConfigEditor />
      </div>
    </div>
  );
}

export default App;
