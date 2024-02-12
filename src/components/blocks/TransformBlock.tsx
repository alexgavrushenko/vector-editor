import React from 'react';
import { NodeProps } from 'reactflow';
import { BaseBlock } from './BaseBlock';

export const TransformBlock: React.FC<NodeProps> = (props) => {
  return <BaseBlock {...props} />;
};