import React from 'react';
import { NodeProps } from 'reactflow';
import { BaseBlock } from './BaseBlock';

export const SourceBlock: React.FC<NodeProps> = (props) => {
  return <BaseBlock {...props} />;
};