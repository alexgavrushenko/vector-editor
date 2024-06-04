import React from 'react';
import { ContextMenu, ContextMenuItem } from '../ui/ContextMenu';

interface CanvasContextMenuProps {
  isOpen: boolean;
  position: { x: number; y: number };
  onClose: () => void;
  onAddComponent: () => void;
}

export const CanvasContextMenu: React.FC<CanvasContextMenuProps> = ({
  isOpen,
  position,
  onClose,
  onAddComponent,
}) => {
  const contextMenuItems: ContextMenuItem[] = [
    {
      id: 'add',
      label: 'Add...',
      icon: '➕',
      action: () => {
        onAddComponent();
      },
    },
  ];

  return (
    <ContextMenu isOpen={isOpen} position={position} items={contextMenuItems} onClose={onClose} />
  );
};
