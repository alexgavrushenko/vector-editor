import React, { useState } from 'react';
import { PipelineCanvasWithProvider } from '../canvas/PipelineCanvas';
import { ConfigurationPanel } from './ConfigurationPanel';
import { TopToolbar } from './TopToolbar';
import { usePipelineStore } from '../../stores/pipelineStore';
import { ResizablePanelGroup, ResizablePanel, ResizableHandle } from '../ui/resizable';

interface MainLayoutProps {
  onImportToml: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onExportToml: () => void;
  onLoadDemo: () => void;
  onClearPipeline: () => void;
  autoLayout: boolean;
  onAutoLayoutChange: (enabled: boolean) => void;
  hasComponents: boolean;
  importError: string | null;
}

export const MainLayout: React.FC<MainLayoutProps> = props => {
  const [isRightPanelOpen, setIsRightPanelOpen] = useState(true);
  const { selectedComponent } = usePipelineStore();

  return (
    <div className="h-screen flex flex-col vscode-bg">
      {/* Top Toolbar */}
      <TopToolbar
        {...props}
        isRightPanelOpen={isRightPanelOpen}
        onToggleRightPanel={() => setIsRightPanelOpen(!isRightPanelOpen)}
      />

      {/* Main Content Area with Resizable Panels */}
      <div className="flex-1 overflow-hidden">
        <ResizablePanelGroup direction="horizontal" className="h-full">
          {/* Canvas Panel */}
          <ResizablePanel defaultSize={75} minSize={30}>
            <div className="h-full relative vscode-panel">
              <PipelineCanvasWithProvider />
            </div>
          </ResizablePanel>

          {/* Configuration Panel - Only show when there's a selected component */}
          {isRightPanelOpen && selectedComponent && (
            <>
              <ResizableHandle withHandle />
              <ResizablePanel
                defaultSize={25}
                minSize={20}
                maxSize={50}
                className="border-l border-primary vscode-sidebar"
              >
                <ConfigurationPanel />
              </ResizablePanel>
            </>
          )}
        </ResizablePanelGroup>
      </div>
    </div>
  );
};
