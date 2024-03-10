import React from 'react';
import { Handle, Position, NodeProps } from 'reactflow';
import type { VectorComponent } from '../../types/vector';
import { usePipelineStore } from '../../stores/pipelineStore';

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
  const { selectComponent } = usePipelineStore();
  const { component } = data;
  
  const handleClick = () => {
    selectComponent(component);
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'source':
        return { className: 'bg-emerald-500', fallback: '#10b981' };
      case 'transform':
        return component.subtype === 'route' 
          ? { className: 'bg-violet-500', fallback: '#8b5cf6' }
          : { className: 'bg-blue-500', fallback: '#3b82f6' };
      case 'sink':
        return { className: 'bg-red-500', fallback: '#ef4444' };
      default:
        return { className: 'bg-gray-500', fallback: '#6b7280' };
    }
  };

  const isRouteTransform = component.type === 'transform' && component.subtype === 'route';
  const outputKeys = isRouteTransform ? Object.keys(component.config) : [];

  return (
    <div
      className={`
        w-[200px] h-[80px] bg-white border-2 rounded-lg shadow-md cursor-pointer
        ${selected ? 'border-blue-400 shadow-blue-200' : 'border-gray-200'}
        hover:shadow-lg transition-all duration-200 flex flex-col
      `}
      onClick={handleClick}
    >
      {/* Input handles - multiple ports for components with multiple inputs */}
      {component.type !== 'source' && (
        <>
          {component.inputs && component.inputs.length > 1 ? (
            // Multiple input ports
            component.inputs.map((input, index) => (
              <Handle
                key={`input-${index}`}
                type="target"
                position={Position.Left}
                id={`input-${index}`}
                className="w-2 h-2 bg-gray-400 border-white border"
                style={{
                  top: 15 + index * 15,
                  left: -4
                }}
                title={`Input: ${input}`}
              />
            ))
          ) : (
            // Single input port
            <Handle
              type="target"
              position={Position.Left}
              className="w-3 h-3 bg-gray-400 border-white border-2"
            />
          )}
        </>
      )}
      
      {/* Main content - single colored bar with name and type */}
      <div 
        className={`${getTypeColor(component.type).className} text-white px-3 py-2 flex-1 flex flex-col justify-center rounded-t-md`}
        style={{ backgroundColor: getTypeColor(component.type).fallback }}
      >
        <div className="text-sm font-medium text-center leading-tight break-words">
          {component.name}
        </div>
        <div className="text-xs opacity-80 text-center mt-1">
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
                right: -4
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
              right: -4
            }}
          />
        </>
      )}
      
      {/* Output handle for non-route components */}
      {component.type !== 'sink' && !isRouteTransform && (
        <Handle
          type="source"
          position={Position.Right}
          className="w-3 h-3 bg-gray-400 border-white border-2"
        />
      )}
      
      {/* Special handles for transforms with reroute_dropped */}
      {component.type === 'transform' && component.config.reroute_dropped && (
        <Handle
          type="source"
          position={Position.Right}
          id="dropped"
          className="w-2 h-2 bg-red-400 border-white border"
          style={{ 
            bottom: 5,
            right: -4
          }}
        />
      )}
    </div>
  );
};