import React from 'react';
import { DndProvider } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import { useAppStore } from '../../store/appStore';
import { useKeyboardShortcuts } from '../../hooks/useKeyboardShortcuts';
import { cn } from '../../lib/utils';

interface MainLayoutProps {
  children: React.ReactNode;
  leftSidebar?: React.ReactNode;
  rightSidebar?: React.ReactNode;
}

export function MainLayout({ children, leftSidebar, rightSidebar }: MainLayoutProps) {
  const { theme, ui } = useAppStore();

  // Initialize keyboard shortcuts
  useKeyboardShortcuts();

  // Apply theme class to document
  React.useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  return (
    <DndProvider backend={HTML5Backend}>
      <div className="h-screen w-screen bg-surface-50 dark:bg-surface-950 text-surface-900 dark:text-surface-100 overflow-hidden">
        <Header />

        <div className="flex h-full pt-16">
          {/* Left Sidebar */}
          {leftSidebar && (
            <Sidebar side="left">
              {leftSidebar}
            </Sidebar>
          )}

          {/* Main Content */}
          <main
            className={cn(
              'flex-1 flex flex-col min-w-0 bg-white dark:bg-surface-900',
              'border-l border-surface-200 dark:border-surface-700'
            )}
          >
            {children}
          </main>

          {/* Right Sidebar */}
          {rightSidebar && (
            <Sidebar side="right">
              {rightSidebar}
            </Sidebar>
          )}
        </div>

        {/* Status Bar */}
        <StatusBar />
      </div>
    </DndProvider>
  );
}

function StatusBar() {
  const { simulation, builder, ui } = useAppStore();

  return (
    <div className="fixed bottom-0 left-0 right-0 h-6 bg-surface-100 dark:bg-surface-800 border-t border-surface-200 dark:border-surface-700 flex items-center justify-between px-4 text-xs text-surface-600 dark:text-surface-400">
      <div className="flex items-center space-x-4">
        <span>Mode: {ui.activeTab === 'simulation' ? 'Simulation' : 'Robot Builder'}</span>

        {ui.activeTab === 'simulation' && (
          <>
            <span>•</span>
            <span>
              Status: {simulation.isRunning ? 'Running' : 'Stopped'}
            </span>
            {simulation.isRunning && (
              <>
                <span>•</span>
                <span>
                  Time: {simulation.currentTime.toFixed(1)}s
                </span>
                <span>•</span>
                <span>
                  Scale: {simulation.timeScale}x
                </span>
              </>
            )}
          </>
        )}

        {ui.activeTab === 'builder' && builder.currentBuild && (
          <>
            <span>•</span>
            <span>
              Build: {builder.currentBuild.name}
            </span>
            <span>•</span>
            <span>
              Components: {builder.currentBuild.components.length}
            </span>
            <span>•</span>
            <span className={builder.currentBuild.isValid ? 'text-success-600' : 'text-error-600'}>
              {builder.currentBuild.isValid ? 'Valid' : 'Invalid'}
            </span>
          </>
        )}
      </div>

      <div className="flex items-center space-x-4">
        <span>Theme: {useAppStore.getState().theme}</span>
        <span>•</span>
        <span>Ready</span>
      </div>
    </div>
  );
}