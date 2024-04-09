import React, { useCallback, useRef } from "react";
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  ReactFlowProvider,
  ReactFlowInstance,
} from "reactflow";
import { SourceBlock, TransformBlock, SinkBlock, GroupBlock } from "../blocks";
import { usePipelineStore } from "../../stores/pipelineStore";
import { VectorComponent } from "../../types";
import { ComponentDefinition } from "../../data/componentDefinitions";
import { AddNodeButton } from "./AddNodeButton";

const nodeTypes = {
  source: SourceBlock,
  transform: TransformBlock,
  sink: SinkBlock,
  group: GroupBlock,
};

export const PipelineCanvas: React.FC = () => {
  const reactFlowWrapper = useRef<HTMLDivElement>(null);
  const reactFlowInstance = useRef<ReactFlowInstance | null>(null);

  const {
    nodes,
    edges,
    onNodesChange,
    onEdgesChange,
    onConnect,
    addComponent,
  } = usePipelineStore();

  const onInit = useCallback((instance: ReactFlowInstance) => {
    reactFlowInstance.current = instance;
  }, []);

  const onDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  }, []);

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();

      const reactFlowBounds = reactFlowWrapper.current?.getBoundingClientRect();
      const data = event.dataTransfer.getData("application/reactflow");

      if (!data || !reactFlowBounds || !reactFlowInstance.current) {
        return;
      }

      try {
        const { definition, id } = JSON.parse(data) as {
          definition: ComponentDefinition;
          id: string;
        };

        const position = reactFlowInstance.current.project({
          x: event.clientX - reactFlowBounds.left,
          y: event.clientY - reactFlowBounds.top,
        });

        const component: VectorComponent = {
          id,
          type: definition.type,
          subtype: definition.subtype,
          name: `${definition.label} ${Date.now()}`,
          position,
          config: { ...definition.defaultConfig },
          inputs: [],
        };

        if (definition.subtype === "route") {
          component.outputs = Object.keys(definition.defaultConfig);
        }

        addComponent(component);
      } catch (error) {}
    },
    [addComponent]
  );

  return (
    <div className="flex-1 h-full relative" ref={reactFlowWrapper}>
      {/* Add Node Button - Positioned in top-left corner */}
      <div className="absolute top-4 left-4 z-10">
        <AddNodeButton />
      </div>

      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onInit={onInit}
        onDrop={onDrop}
        onDragOver={onDragOver}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{
          padding: 50,
          minZoom: 0.1,
          maxZoom: 2,
        }}
        defaultViewport={{ x: 0, y: 0, zoom: 0.8 }}
        attributionPosition="bottom-left"
        className="bg-transparent"
        style={{
          background:
            "radial-gradient(circle at 50% 50%, rgba(255,255,255,0.1) 0%, transparent 70%)",
        }}
      >
        <Background color="rgba(255,255,255,0.1)" gap={30} size={2} />
        <Controls
          className="bg-white/10 backdrop-blur-sm border border-white/20 rounded-lg shadow-glassmorphism"
          style={{
            background: "rgba(255,255,255,0.1)",
            backdropFilter: "blur(10px)",
          }}
        />
        <MiniMap
          nodeColor={(node) => {
            switch (node.type) {
              case "source":
                return "#10b981";
              case "transform":
                return node.data?.subtype === "route" ? "#8b5cf6" : "#3b82f6";
              case "sink":
                return "#ef4444";
              default:
                return "#6b7280";
            }
          }}
          className="glassmorphism border border-white/20 rounded-xl shadow-glassmorphism animate-fade-in"
          style={{
            background: "rgba(255,255,255,0.1)",
            backdropFilter: "blur(10px)",
          }}
        />
      </ReactFlow>
    </div>
  );
};

export const PipelineCanvasWithProvider: React.FC = () => {
  return (
    <ReactFlowProvider>
      <PipelineCanvas />
    </ReactFlowProvider>
  );
};
