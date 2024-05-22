import React, { useState, useCallback, useRef, useEffect } from 'react';
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  ReactFlowProvider,
  ReactFlowInstance,
  useReactFlow,
  OnSelectionChangeParams,
} from 'reactflow';
import { SourceBlock, TransformBlock, SinkBlock, GroupBlock } from '../blocks';
import { usePipelineStore } from '../../stores/pipelineStore';
import { VectorComponent } from '../../types';
import { ComponentDefinition } from '../../data/componentDefinitions';
import { AddComponentModal } from './AddComponentModal';
import { CanvasContextMenu } from './CanvasContextMenu';

const nodeTypes = {
  source: SourceBlock,
  transform: TransformBlock,
  sink: SinkBlock,
  group: GroupBlock,
};

export const PipelineCanvas: React.FC = () => {
  const reactFlowWrapper = useRef<HTMLDivElement>(null);
  const reactFlowInstance = useRef<ReactFlowInstance | null>(null);
  const { getViewport } = useReactFlow();
  const [modalState, setModalState] = useState<{
    isOpen: boolean;
    position: { x: number; y: number };
    screenPosition: { x: number; y: number };
  }>({
    isOpen: false,
    position: { x: 0, y: 0 },
    screenPosition: { x: 0, y: 0 },
  });

  const [canvasContextMenu, setCanvasContextMenu] = useState<{
    isOpen: boolean;
    position: { x: number; y: number };
    flowPosition: { x: number; y: number };
  }>({
    isOpen: false,
    position: { x: 0, y: 0 },
    flowPosition: { x: 0, y: 0 },
  });

  const {
    nodes,
    edges,
    onNodesChange,
    onEdgesChange,
    onConnect,
    addComponent,
    duplicateState,
    updateDuplicatePosition,
    placeDuplicate,
    cancelDuplication,
    closeContextMenu,
    selectComponent,
    components,
  } = usePipelineStore();

  const onInit = useCallback((instance: ReactFlowInstance) => {
    reactFlowInstance.current = instance;
  }, []);

  const onSelectionChange = useCallback((params: OnSelectionChangeParams) => {
    const selectedNodes = params.nodes;
    
    if (selectedNodes.length === 1) {
      // When a single node is selected, find the corresponding component and select it
      const selectedNode = selectedNodes[0];
      const component = components.find(c => c.id === selectedNode.id);
      if (component) {
        selectComponent(component);
      }
    } else {
      // When no nodes or multiple nodes are selected, clear selection
      selectComponent(null);
    }
  }, [components, selectComponent]);

  const onDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const onPaneContextMenu = useCallback(
    (event: React.MouseEvent) => {
      event.preventDefault();
      closeContextMenu();

      const reactFlowBounds = reactFlowWrapper.current?.getBoundingClientRect();
      if (!reactFlowBounds || !reactFlowInstance.current) {
        return;
      }

      const flowPosition = reactFlowInstance.current.project({
        x: event.clientX - reactFlowBounds.left,
        y: event.clientY - reactFlowBounds.top,
      });

      const screenPosition = {
        x: event.clientX,
        y: event.clientY,
      };

      setCanvasContextMenu({
        isOpen: true,
        position: screenPosition,
        flowPosition: flowPosition,
      });
    },
    [closeContextMenu]
  );

  const handleAddComponent = useCallback(() => {
    setCanvasContextMenu({
      isOpen: false,
      position: { x: 0, y: 0 },
      flowPosition: { x: 0, y: 0 },
    });

    setModalState({
      isOpen: true,
      position: canvasContextMenu.flowPosition,
      screenPosition: canvasContextMenu.position,
    });
  }, [canvasContextMenu]);

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();

      const reactFlowBounds = reactFlowWrapper.current?.getBoundingClientRect();
      const data = event.dataTransfer.getData('application/reactflow');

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

        if (definition.subtype === 'route') {
          component.outputs = Object.keys(definition.defaultConfig);
        }

        addComponent(component);
      } catch (error) {}
    },
    [addComponent]
  );

  const closeModal = useCallback(() => {
    setModalState({
      isOpen: false,
      position: { x: 0, y: 0 },
      screenPosition: { x: 0, y: 0 },
    });
  }, []);

  const closeCanvasContextMenu = useCallback(() => {
    setCanvasContextMenu({
      isOpen: false,
      position: { x: 0, y: 0 },
      flowPosition: { x: 0, y: 0 },
    });
  }, []);

  const onPaneMouseMove = useCallback(
    (event: React.MouseEvent) => {
      if (duplicateState.isDragging) {
        updateDuplicatePosition({
          x: event.clientX,
          y: event.clientY,
        });
      }
    },
    [duplicateState.isDragging, updateDuplicatePosition]
  );

  const onPaneClick = useCallback(
    (event: React.MouseEvent) => {
      closeContextMenu();
      closeCanvasContextMenu();

      if (duplicateState.isDragging && reactFlowInstance.current) {
        const reactFlowBounds = reactFlowWrapper.current?.getBoundingClientRect();
        if (reactFlowBounds) {
          const flowPosition = reactFlowInstance.current.project({
            x: event.clientX - reactFlowBounds.left,
            y: event.clientY - reactFlowBounds.top,
          });
          placeDuplicate(flowPosition);
        }
      }
    },
    [duplicateState.isDragging, placeDuplicate, closeContextMenu, closeCanvasContextMenu]
  );

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (duplicateState.isDragging) {
          cancelDuplication();
        }
        closeContextMenu();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [duplicateState.isDragging, cancelDuplication, closeContextMenu]);

  return (
    <div className="flex-1 h-full relative" ref={reactFlowWrapper}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onInit={onInit}
        onDrop={onDrop}
        onDragOver={onDragOver}
        onPaneContextMenu={onPaneContextMenu}
        onPaneMouseMove={onPaneMouseMove}
        onPaneClick={onPaneClick}
        onSelectionChange={onSelectionChange}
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
        disableKeyboardA11y={false}
        elementsSelectable={true}
        nodesConnectable={true}
        nodesDraggable={true}
        panOnDrag={true}
        selectNodesOnDrag={false}
        style={{
          background: 'var(--vscode-panel)',
        }}
      >
        <Background color="var(--vscode-border-subtle)" gap={20} size={1} />
        <Controls
          className="vscode-button-secondary"
          style={{
            background: 'var(--vscode-button-secondary)',
            border: '1px solid var(--vscode-border)',
            borderRadius: '4px',
          }}
        />
        <MiniMap
          nodeColor={node => {
            switch (node.type) {
              case 'source':
                return 'rgb(var(--vscode-source-color))';
              case 'transform':
                return node.data?.subtype === 'route'
                  ? 'rgb(var(--vscode-route-color))'
                  : 'rgb(var(--vscode-transform-color))';
              case 'sink':
                return 'rgb(var(--vscode-sink-color))';
              default:
                return 'var(--vscode-text-muted)';
            }
          }}
          className="vscode-bg-secondary"
          style={{
            background: 'var(--vscode-bg-secondary)',
            border: '1px solid var(--vscode-border)',
            borderRadius: '4px',
          }}
        />
      </ReactFlow>

      {/* Floating duplicate component */}
      {duplicateState.isDragging && duplicateState.component && (
        <div
          className="fixed pointer-events-none z-50"
          style={{
            left: duplicateState.cursorPosition.x,
            top: duplicateState.cursorPosition.y,
            transform: `translate(-50%, -50%) scale(${getViewport().zoom})`,
          }}
        >
          <div
            className={`
              backdrop-blur-sm border-2 rounded-xl 
              opacity-80 border-white/60 shadow-2xl 
              transition-all duration-300 flex flex-col animate-fade-in
              relative overflow-hidden cursor-crosshair
            `}
            style={{
              width: '200px',
              height: '80px',
              background: 'rgba(255, 255, 255, 0.1)',
              backdropFilter: 'blur(10px)',
            }}
          >
            <div
              className="text-white px-3 py-2 flex-1 flex flex-col justify-center rounded-t-lg relative z-10 font-bold"
              style={{
                background:
                  duplicateState.component.type === 'source'
                    ? 'linear-gradient(45deg, #10b981, #06b6d4)'
                    : duplicateState.component.type === 'transform'
                      ? duplicateState.component.subtype === 'route'
                        ? 'linear-gradient(45deg, #8b5cf6, #ec4899)'
                        : 'linear-gradient(45deg, #3b82f6, #8b5cf6)'
                      : 'linear-gradient(45deg, #ef4444, #f97316)',
              }}
            >
              <div
                className="text-sm font-bold text-center leading-tight break-words"
                style={{
                  textShadow: '0 2px 4px rgba(0, 0, 0, 0.8), 0 0 8px rgba(0, 0, 0, 0.4)',
                  color: 'white',
                }}
              >
                {duplicateState.component.name || 'Unnamed Component'}
              </div>
              <div
                className="text-xs text-center mt-1 font-medium"
                style={{
                  textShadow: '0 1px 3px rgba(0, 0, 0, 0.8)',
                  color: 'rgba(255, 255, 255, 0.9)',
                }}
              >
                {duplicateState.component.subtype}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Canvas Context Menu */}
      <CanvasContextMenu
        isOpen={canvasContextMenu.isOpen}
        position={canvasContextMenu.position}
        onClose={closeCanvasContextMenu}
        onAddComponent={handleAddComponent}
      />

      {/* Add Component Modal */}
      <AddComponentModal
        isOpen={modalState.isOpen}
        position={modalState.screenPosition}
        flowPosition={modalState.position}
        onClose={closeModal}
      />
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
