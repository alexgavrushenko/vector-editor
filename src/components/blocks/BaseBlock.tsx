import React from "react";
import { createPortal } from "react-dom";
import { Handle, Position, NodeProps } from "reactflow";
import type { VectorComponent } from "../../types/vector";
import { usePipelineStore } from "../../stores/pipelineStore";
import { ContextMenu, ContextMenuItem } from "../ui/ContextMenu";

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
  } = usePipelineStore();
  const { component } = data;

  const handleClick = () => {
    // Close context menu if open
    closeContextMenu();
    selectComponent(component);
  };

  const handleRightClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    e.nativeEvent.stopImmediatePropagation();

    // Use requestAnimationFrame for better timing
    requestAnimationFrame(() => {
      openContextMenu({ x: e.clientX, y: e.clientY }, component.id);
    });
  };

  const contextMenuItems: ContextMenuItem[] = [
    {
      id: "select",
      label: "Select",
      icon: "👆",
      action: () => selectComponent(component),
    },
    {
      id: "duplicate",
      label: "Duplicate",
      icon: "📋",
      action: () => {
        startDuplication(component.id);
      },
    },
    {
      id: "delete",
      label: "Remove",
      icon: "🗑️",
      action: () => deleteComponent(component.id),
      danger: true,
    },
  ];

  const getTypeColor = (type: string) => {
    switch (type) {
      case "source":
        return {
          className: "bg-gradient-to-r from-emerald-500 to-cyan-500",
          fallback: "linear-gradient(45deg, #10b981, #06b6d4)",
          shadow: "shadow-glow-green",
        };
      case "transform":
        return component.subtype === "route"
          ? {
              className: "bg-gradient-to-r from-violet-500 to-pink-500",
              fallback: "linear-gradient(45deg, #8b5cf6, #ec4899)",
              shadow: "shadow-glow-violet",
            }
          : {
              className: "bg-gradient-to-r from-blue-500 to-purple-500",
              fallback: "linear-gradient(45deg, #3b82f6, #8b5cf6)",
              shadow: "shadow-glow",
            };
      case "sink":
        return {
          className: "bg-gradient-to-r from-red-500 to-orange-500",
          fallback: "linear-gradient(45deg, #ef4444, #f97316)",
          shadow: "shadow-glow-red",
        };
      default:
        return {
          className: "bg-gradient-to-r from-gray-500 to-gray-600",
          fallback: "linear-gradient(45deg, #6b7280, #4b5563)",
          shadow: "shadow-md",
        };
    }
  };

  const isRouteTransform =
    component.type === "transform" && component.subtype === "route";
  const outputKeys = isRouteTransform ? Object.keys(component.config) : [];
  const typeColors = getTypeColor(component.type);

  return (
    <div
      className={`
        w-[200px] h-[80px] backdrop-blur-sm border-2 rounded-xl cursor-pointer
        ${selected ? "border-white/60 scale-105 shadow-2xl" : "border-white/30"}
        ${typeColors.shadow} hover:shadow-2xl hover:scale-105 
        transition-all duration-300 flex flex-col animate-fade-in
        relative overflow-hidden group
      `}
      style={{
        background: "rgba(255, 255, 255, 0.1)",
        backdropFilter: "blur(10px)",
      }}
      onClick={handleClick}
      onContextMenu={handleRightClick}
    >
      {/* Input handles - multiple ports for components with multiple inputs */}
      {component.type !== "source" && (
        <>
          {component.inputs && component.inputs.length > 1 ? (
            component.inputs.map((input, index) => (
              <Handle
                key={`input-${index}`}
                type="target"
                position={Position.Left}
                id={`input-${index}`}
                className="w-2 h-2 bg-gray-400 border-white border"
                style={{
                  top: 15 + index * 15,
                  left: -4,
                }}
                title={`Input: ${input}`}
              />
            ))
          ) : (
            <Handle
              type="target"
              position={Position.Left}
              className="w-3 h-3 bg-gray-400 border-white border-2"
            />
          )}
        </>
      )}

      {/* Shimmer overlay for hover effect */}
      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent transform -translate-x-full group-hover:translate-x-full transition-transform duration-1000 ease-out"></div>

      {/* Main content - gradient colored bar with name and type */}
      <div
        className="text-white px-3 py-2 flex-1 flex flex-col justify-center rounded-t-lg relative z-10 font-bold"
        style={{
          background: typeColors.fallback,
          backgroundSize: "400% 400%",
          animation: selected ? "gradient-shift 3s ease infinite" : undefined,
          border: "none",
        }}
      >
        <div
          className="text-sm font-bold text-center leading-tight break-words"
          style={{
            textShadow:
              "0 2px 4px rgba(0, 0, 0, 0.8), 0 0 8px rgba(0, 0, 0, 0.4)",
            color: "white",
          }}
        >
          {component.name || "Unnamed Component"}
        </div>
        <div
          className="text-xs text-center mt-1 font-medium"
          style={{
            textShadow: "0 1px 3px rgba(0, 0, 0, 0.8)",
            color: "rgba(255, 255, 255, 0.9)",
          }}
        >
          {component.subtype}
        </div>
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
              className="w-2 h-2 bg-violet-400 border-white border"
              style={{
                top: 20 + index * 15,
                right: -4,
              }}
            />
          ))}
          {/* _unmatched output for route transforms */}
          <Handle
            type="source"
            position={Position.Right}
            id="_unmatched"
            className="w-2 h-2 bg-orange-400 border-white border"
            style={{
              bottom: 5,
              right: -4,
            }}
          />
        </>
      )}

      {/* Output handle for non-route components */}
      {component.type !== "sink" && !isRouteTransform && (
        <Handle
          type="source"
          position={Position.Right}
          className="w-3 h-3 bg-gray-400 border-white border-2"
        />
      )}

      {/* Special handles for transforms with reroute_dropped */}
      {component.type === "transform" &&
        Boolean(component.config.reroute_dropped) && (
          <Handle
            type="source"
            position={Position.Right}
            id="dropped"
            className="w-2 h-2 bg-red-400 border-white border"
            style={{
              bottom: 5,
              right: -4,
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
