import React from 'react';
import { createPortal } from 'react-dom';
import { Handle, Position, NodeProps } from 'reactflow';
import type { VectorComponent } from '../../types/vector';
import { usePipelineStore } from '../../stores/pipelineStore';
import { ContextMenu, ContextMenuItem } from '../ui/ContextMenu';

interface BaseBlockProps extends NodeProps {
  data: {
    component: VectorComponent;
    label: string;
    subtype: string;
    inputs?: string[];
    outputs?: string[];
  };
}

export const BaseBlock: React.FC<BaseBlockProps> = ({ data, selected }) => {
  const {
    selectComponent,
    deleteComponent,
    startDuplication,
    contextMenuState,
    openContextMenu,
    closeContextMenu,
    highlightedNodes,
    getOutgoingConnectionsByDepth,
    getIncomingConnectionsByDepth,
  } = usePipelineStore();
  const { component } = data;

  const handleClick = () => {
    closeContextMenu();
    selectComponent(component);
  };

  const handleRightClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    e.nativeEvent.stopImmediatePropagation();

    requestAnimationFrame(() => {
      openContextMenu({ x: e.clientX, y: e.clientY }, component.id);
    });
  };

  const contextMenuItems: ContextMenuItem[] = [
    {
      id: 'select',
      label: 'Select',
      icon: '👆',
      action: () => selectComponent(component),
    },
    {
      id: 'duplicate',
      label: 'Duplicate',
      icon: '📋',
      action: () => {
        startDuplication(component.id);
      },
    },
    {
      id: 'delete',
      label: 'Remove',
      icon: '🗑️',
      action: () => deleteComponent(component.id),
      danger: true,
    },
  ];

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'source':
        return {
          background: 'rgb(var(--vscode-source-color))',
          borderColor: 'rgb(var(--vscode-source-color))',
          textColor: 'rgb(var(--vscode-source-color))',
          backgroundLight: 'rgba(var(--vscode-source-color), 0.3)',
          backgroundBright: 'rgba(var(--vscode-source-color), 0.6)',
        };
      case 'transform':
        return component.subtype === 'route'
          ? {
              background: 'rgb(var(--vscode-route-color))',
              borderColor: 'rgb(var(--vscode-route-color))',
              textColor: 'rgb(var(--vscode-route-color))',
              backgroundLight: 'rgba(var(--vscode-route-color), 0.3)',
              backgroundBright: 'rgba(var(--vscode-route-color), 0.6)',
            }
          : {
              background: 'rgb(var(--vscode-transform-color))',
              borderColor: 'rgb(var(--vscode-transform-color))',
              textColor: 'rgb(var(--vscode-transform-color))',
              backgroundLight: 'rgba(var(--vscode-transform-color), 0.3)',
              backgroundBright: 'rgba(var(--vscode-transform-color), 0.6)',
            };
      case 'sink':
        return {
          background: 'rgb(var(--vscode-sink-color))',
          borderColor: 'rgb(var(--vscode-sink-color))',
          textColor: 'rgb(var(--vscode-sink-color))',
          backgroundLight: 'rgba(var(--vscode-sink-color), 0.3)',
          backgroundBright: 'rgba(var(--vscode-sink-color), 0.6)',
        };
      default:
        return {
          background: 'var(--vscode-text-muted)',
          borderColor: 'var(--vscode-text-muted)',
          textColor: 'var(--vscode-text-muted)',
          backgroundLight: 'rgba(106, 106, 106, 0.3)',
          backgroundBright: 'rgba(106, 106, 106, 0.6)',
        };
    }
  };

  const isRouteTransform = component.type === 'transform' && component.subtype === 'route';
  const outputKeys = isRouteTransform ? Object.keys(component.config) : [];
  const typeColors = getTypeColor(component.type);
  const isHighlighted = highlightedNodes.has(component.id);

  const outgoingConnectionsByDepth = getOutgoingConnectionsByDepth(component.id);
  const hasMultipleOutputs = outgoingConnectionsByDepth.length > 1;

  const incomingConnectionsByDepth = getIncomingConnectionsByDepth(component.id);
  const hasMultipleInputs = incomingConnectionsByDepth.length > 1;

  return (
    <div
      className={`
        w-[220px] h-[60px] border cursor-pointer
        ${selected ? 'border-focus shadow-md' : isHighlighted ? 'border-highlighted shadow-sm' : 'border-primary'}
        hover:border-light transition-all duration-200 flex flex-col
        relative overflow-hidden group
      `}
      style={{
        background: selected
          ? `linear-gradient(135deg, ${typeColors.backgroundBright}, ${typeColors.background})`
          : `linear-gradient(135deg, ${typeColors.backgroundLight}, ${typeColors.backgroundLight})`,
        borderColor: selected
          ? typeColors.background
          : isHighlighted
            ? typeColors.background
            : typeColors.borderColor,
        borderRadius: '4px',
        borderWidth: selected ? '3px' : isHighlighted ? '2px' : '1px',
        borderLeftWidth: '4px',
        borderLeftColor: typeColors.background,
        boxShadow: isHighlighted && !selected ? `0 0 0 1px ${typeColors.background}` : undefined,
      }}
      onClick={handleClick}
      onContextMenu={handleRightClick}
    >
      {/* Input handles - depth-based positioning for multiple inputs */}
      {component.type !== 'source' && (
        <>
          {hasMultipleInputs ? (
            incomingConnectionsByDepth.map(({ connection, depthDifference }, index) => {
              const reverseIndex = incomingConnectionsByDepth.length - 1 - index;
              const topPosition = 15 + reverseIndex * 12;

              return (
                <Handle
                  key={`input-${connection.source}`}
                  type="target"
                  position={Position.Left}
                  id={`input-${connection.source}-${component.id}`}
                  className="w-2 h-2"
                  style={{
                    top: topPosition,
                    left: -4,
                    background: 'var(--vscode-border-light)',
                    border: '1px solid var(--vscode-border)',
                    borderRadius: '2px',
                  }}
                  title={`From: ${connection.source} (depth +${depthDifference})`}
                />
              );
            })
          ) : (
            <Handle
              type="target"
              position={Position.Left}
              className="w-3 h-3"
              style={{
                background: 'var(--vscode-border-light)',
                border: '1px solid var(--vscode-border)',
                borderRadius: '2px',
              }}
            />
          )}
        </>
      )}

      {/* Main content */}
      <div className="px-2 py-1 flex-1 flex flex-col justify-center">
        <div className="text-xs font-medium text-center leading-tight break-words text-white">
          {component.name || 'Unnamed Component'}
        </div>
        <div className="text-xs text-center text-white opacity-75">{component.subtype}</div>
      </div>

      {/* Route outputs - special handling for route transforms */}
      {isRouteTransform && (
        <>
          {/* Named route outputs */}
          {outputKeys.slice(0, 3).map((key, index) => (
            <Handle
              key={key}
              type="source"
              position={Position.Right}
              id={key}
              className="w-2 h-2"
              style={{
                top: 15 + index * 10,
                right: -4,
                background: typeColors.background,
                border: '1px solid var(--vscode-border)',
                borderRadius: '2px',
              }}
            />
          ))}
          {/* _unmatched output for route transforms */}
          <Handle
            type="source"
            position={Position.Right}
            id="_unmatched"
            className="w-2 h-2"
            style={{
              bottom: 5,
              right: -4,
              background: 'var(--vscode-orange)',
              border: '1px solid var(--vscode-border)',
              borderRadius: '2px',
            }}
          />
        </>
      )}

      {/* Output handles for non-route components */}
      {component.type !== 'sink' && !isRouteTransform && (
        <>
          {hasMultipleOutputs ? (
            outgoingConnectionsByDepth.map(({ connection, depthDifference }, index) => {
              const topPosition = 15 + index * 12;

              return (
                <Handle
                  key={`output-${connection.target}`}
                  type="source"
                  position={Position.Right}
                  id={`output-${component.id}-${connection.target}`}
                  className="w-2 h-2"
                  style={{
                    top: topPosition,
                    right: -4,
                    background: typeColors.background,
                    border: '1px solid var(--vscode-border)',
                    borderRadius: '2px',
                  }}
                  title={`To: ${connection.target} (depth +${depthDifference})`}
                />
              );
            })
          ) : (
            <Handle
              type="source"
              position={Position.Right}
              className="w-3 h-3"
              style={{
                background: typeColors.background,
                border: '1px solid var(--vscode-border)',
                borderRadius: '2px',
              }}
            />
          )}
        </>
      )}

      {/* Special handles for transforms with reroute_dropped */}
      {component.type === 'transform' && Boolean(component.config.reroute_dropped) && (
        <Handle
          type="source"
          position={Position.Right}
          id="dropped"
          className="w-2 h-2"
          style={{
            bottom: 5,
            right: -4,
            background: 'var(--vscode-red)',
            border: '1px solid var(--vscode-border)',
            borderRadius: '2px',
          }}
        />
      )}
      {/* Context Menu - rendered via portal to avoid React Flow interference */}
      {contextMenuState.isOpen &&
        contextMenuState.componentId === component.id &&
        createPortal(
          <ContextMenu
            isOpen={contextMenuState.isOpen}
            position={contextMenuState.position}
            items={contextMenuItems}
            onClose={closeContextMenu}
          />,
          document.body
        )}
    </div>
  );
};
