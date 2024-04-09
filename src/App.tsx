import React, { useState } from "react";
import { PipelineCanvasWithProvider } from "./components/canvas/PipelineCanvas";
import { ConfigEditor } from "./components/editors/ConfigEditor";
import { HeaderMenu } from "./components/menu/HeaderMenu";
import { usePipelineStore } from "./stores/pipelineStore";
import { parseVectorToml, generateVectorToml } from "./utils/tomlParser";
import {
  arrangeComponents,
  arrangeComponentsWithGroupsAndAlgorithm,
} from "./utils/layoutUtils";
import { arrangeComponentsSimpleGroups } from "./utils/simpleGroupLayout";
import { arrangeComponentsDepthBased } from "./utils/depthBasedLayout";
import type { VectorComponent, VectorGroup } from "./types/vector";

function App() {
  const {
    loadPipeline,
    exportPipeline,
    clearPipeline,
    components,
    connections,
    groups,
  } = usePipelineStore();
  const [importError, setImportError] = useState<string | null>(null);
  const [selectedLayout, setSelectedLayout] = useState<string>("depth-based");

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
        setImportError(
          error instanceof Error ? error.message : "Unknown import error"
        );
      }
    };
    reader.readAsText(file);

    event.target.value = "";
  };

  const handleExportToml = () => {
    try {
      const pipeline = exportPipeline();
      const tomlContent = generateVectorToml(pipeline);

      const blob = new Blob([tomlContent], { type: "text/plain" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "vector.toml";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      alert(
        `Export failed: ${
          error instanceof Error ? error.message : "Unknown error"
        }`
      );
    }
  };

  const handleLoadDemo = async () => {
    try {
      const response = await fetch("/vector.toml");
      if (!response.ok) {
        throw new Error("Failed to load demo configuration");
      }
      const content = await response.text();
      const pipeline = await parseVectorToml(content);
      loadPipeline(pipeline);
      setImportError(null);
    } catch (error) {
      setImportError(
        error instanceof Error ? error.message : "Failed to load demo"
      );
    }
  };

  const handleAutoLayout = async () => {
    try {
      let arrangedComponents: VectorComponent[];
      let arrangedGroups: VectorGroup[] | null = null;

      switch (selectedLayout) {
        case "depth-based": {
          const result = await arrangeComponentsDepthBased(
            components,
            connections,
            groups
          );
          arrangedComponents = result.components;
          arrangedGroups = result.groups;
          break;
        }

        case "simple-groups": {
          const simpleResult = await arrangeComponentsSimpleGroups(
            components,
            connections,
            groups
          );
          arrangedComponents = simpleResult.components;
          arrangedGroups = simpleResult.groups;
          break;
        }

        case "elk-layered": {
          const layeredResult = await arrangeComponentsWithGroupsAndAlgorithm(
            components,
            connections,
            groups,
            "layered"
          );
          arrangedComponents = layeredResult.components;
          arrangedGroups = layeredResult.groups;
          break;
        }

        case "elk-force": {
          const forceResult = await arrangeComponentsWithGroupsAndAlgorithm(
            components,
            connections,
            groups,
            "force"
          );
          arrangedComponents = forceResult.components;
          arrangedGroups = forceResult.groups;
          break;
        }

        case "elk-stress": {
          const stressResult = await arrangeComponentsWithGroupsAndAlgorithm(
            components,
            connections,
            groups,
            "stress"
          );
          arrangedComponents = stressResult.components;
          arrangedGroups = stressResult.groups;
          break;
        }

        case "elk-mrtree": {
          const mrtreeResult = await arrangeComponentsWithGroupsAndAlgorithm(
            components,
            connections,
            groups,
            "mrtree"
          );
          arrangedComponents = mrtreeResult.components;
          arrangedGroups = mrtreeResult.groups;
          break;
        }

        default: {
          arrangedComponents = await arrangeComponents(components, connections);
          break;
        }
      }

      const pipeline = exportPipeline();
      loadPipeline({
        ...pipeline,
        components: arrangedComponents,
        groups: arrangedGroups || groups,
      });
    } catch (error) {}
  };

  const handleExportElkJson = () => {
    try {
      const elkGraph = {
        id: "root",
        layoutOptions: {
          "elk.algorithm": "layered",
          "elk.direction": "RIGHT",
          "elk.spacing.nodeNode": "150",
          "elk.layered.spacing.nodeNodeBetweenLayers": "175",
          "elk.spacing.edgeNode": "50",
          "elk.spacing.edgeEdge": "30",
        },
        children: components.map((component) => ({
          id: component.id,
          name: component.name,
          type: component.type,
          subtype: component.subtype,
          width: 200,
          height: 80,
          position: component.position,
        })),
        edges: connections.map((conn) => ({
          id: conn.id,
          sources: [conn.source],
          targets: [conn.target],
          sourceHandle: conn.sourceHandle,
          targetHandle: conn.targetHandle,
        })),
      };

      const elkWithGroups = {
        ...elkGraph,
        groups: groups.map((group) => ({
          id: group.id,
          name: group.name,
          type: group.type,
          match_name: group.match_name,
          position: group.position,
          size: group.size,
        })),
        metadata: {
          totalComponents: components.length,
          totalConnections: connections.length,
          totalGroups: groups.length,
          timestamp: new Date().toISOString(),
        },
      };

      const jsonContent = JSON.stringify(elkWithGroups, null, 2);

      const blob = new Blob([jsonContent], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "elk-graph.json";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      alert(
        `ELK export failed: ${
          error instanceof Error ? error.message : "Unknown error"
        }`
      );
    }
  };

  return (
    <div className="h-screen flex flex-col relative overflow-hidden">
      {/* Animated background elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-1/2 -right-1/2 w-full h-full bg-gradient-radial from-blue-400/20 via-purple-400/10 to-transparent animate-pulse-slow"></div>
        <div className="absolute -bottom-1/2 -left-1/2 w-full h-full bg-gradient-radial from-emerald-400/20 via-cyan-400/10 to-transparent animate-pulse-slow"></div>
      </div>

      {/* Header */}
      <HeaderMenu
        onImportToml={handleImportToml}
        onExportToml={handleExportToml}
        onLoadDemo={handleLoadDemo}
        onClear={clearPipeline}
        selectedLayout={selectedLayout}
        onLayoutChange={setSelectedLayout}
        onApplyLayout={handleAutoLayout}
        onExportElkJson={handleExportElkJson}
        hasComponents={components.length > 0}
        importError={importError}
      />

      {/* Main Content */}
      <div className="flex-1 flex relative z-10">
        {/* Canvas - Now takes full width minus config editor */}
        <PipelineCanvasWithProvider />

        {/* Configuration Editor */}
        <ConfigEditor />
      </div>
    </div>
  );
}

export default App;
