import React from 'react';
import { NodeProps } from 'reactflow';
import type { VectorGroup } from '../../types/vector';

interface GroupBlockProps extends NodeProps {
  data: {
    group: VectorGroup;
  };
}

export const GroupBlock: React.FC<GroupBlockProps> = ({ data, selected }) => {
  const { group } = data;

  const getGroupColor = (type: string) => {
    switch (type) {
      case 'subsystem':
        return 'border-blue-300 bg-blue-50';
      case 'service':
        return 'border-green-300 bg-green-50';
      default:
        return 'border-gray-300 bg-gray-50';
    }
  };

  const getGroupIcon = (type: string) => {
    switch (type) {
      case 'subsystem':
        return '[S]';
      case 'service':
        return '[SVC]';
      default:
        return '[G]';
    }
  };

  return (
    <div
      className={`
        border-2 border-dashed rounded-lg relative
        ${getGroupColor(group.type)}
        ${selected ? 'border-blue-500 bg-blue-100' : ''}
        transition-all duration-200
      `}
      style={{
        width: group.size?.width || 400,
        height: group.size?.height || 300,
        minWidth: 400,
        minHeight: 300
      }}
    >
      {/* Group Header */}
      <div className={`
        absolute -top-6 left-2 px-3 py-1 rounded-t-lg text-sm font-medium
        ${group.type === 'subsystem' ? 'bg-blue-200 text-blue-800' : 'bg-green-200 text-green-800'}
        border border-b-0 ${getGroupColor(group.type).split(' ')[0]}
      `}>
        <span className="mr-2">{getGroupIcon(group.type)}</span>
        {group.name}
      </div>

      {/* Group Description */}
      {group.description && (
        <div className="absolute top-2 left-2 text-xs text-gray-600 max-w-[200px]">
          {group.description}
        </div>
      )}
    </div>
  );
};