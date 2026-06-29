import React from 'react';
import {
  CubeIcon,
  Bars3Icon,
  InformationCircleIcon,
  SunIcon,
  MoonIcon,
  Cog6ToothIcon,
  PlayIcon,
} from '@heroicons/react/24/outline';
import { Button, ConnectionStatus } from '../ui';
import { useAppStore } from '../../store/appStore';
import { cn } from '../../lib/utils';

export function Header() {
  const {
    theme,
    toggleTheme,
    toggleSidebar,
    toggleInspector,
    ui,
    simulation,
    startSimulation,
    pauseSimulation,
    stopSimulation,
  } = useAppStore();

  return (
    <header className="fixed top-0 left-0 right-0 h-16 bg-white dark:bg-surface-900 border-b border-surface-200 dark:border-surface-700 z-50">
      <div className="flex items-center justify-between h-full px-4">
        {/* Left section */}
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2">
            <CubeIcon className="h-8 w-8 text-primary-600" />
            <h1 className="text-xl font-bold text-surface-900 dark:text-surface-100">
              Virtual Robotics Simulator
            </h1>
          </div>

          {/* Connection Status */}
          <ConnectionStatus
            isConnected={true} // This would come from actual connection state
            isConnecting={false}
            hasError={false}
          />
        </div>

        {/* Center section - Mode tabs */}
        <div className="flex items-center bg-surface-100 dark:bg-surface-800 rounded-lg p-1">
          <button
            onClick={() => useAppStore.getState().setActiveTab('simulation')}
            className={cn(
              'px-4 py-2 text-sm font-medium rounded-md transition-all duration-200',
              ui.activeTab === 'simulation'
                ? 'bg-white dark:bg-surface-700 text-surface-900 dark:text-surface-100 shadow-sm'
                : 'text-surface-600 dark:text-surface-400 hover:text-surface-900 dark:hover:text-surface-100'
            )}
          >
            <PlayIcon className="h-4 w-4 inline mr-2" />
            Simulation
          </button>
          <button
            onClick={() => useAppStore.getState().setActiveTab('builder')}
            className={cn(
              'px-4 py-2 text-sm font-medium rounded-md transition-all duration-200',
              ui.activeTab === 'builder'
                ? 'bg-white dark:bg-surface-700 text-surface-900 dark:text-surface-100 shadow-sm'
                : 'text-surface-600 dark:text-surface-400 hover:text-surface-900 dark:hover:text-surface-100'
            )}
          >
            <CubeIcon className="h-4 w-4 inline mr-2" />
            Build Robot
          </button>
        </div>

        {/* Right section */}
        <div className="flex items-center space-x-2">
          {/* Simulation controls when in simulation mode */}
          {ui.activeTab === 'simulation' && (
            <div className="flex items-center space-x-2 mr-4">
              {!simulation.isRunning ? (
                <Button
                  variant="success"
                  size="sm"
                  onClick={startSimulation}
                  icon={<PlayIcon className="h-4 w-4" />}
                >
                  Start
                </Button>
              ) : (
                <>
                  <Button
                    variant="warning"
                    size="sm"
                    onClick={pauseSimulation}
                  >
                    {simulation.isPaused ? 'Resume' : 'Pause'}
                  </Button>
                  <Button
                    variant="error"
                    size="sm"
                    onClick={stopSimulation}
                  >
                    Stop
                  </Button>
                </>
              )}
            </div>
          )}

          {/* Layout controls */}
          <Button
            variant="ghost"
            size="sm"
            onClick={toggleSidebar}
            icon={<Bars3Icon className="h-4 w-4" />}
            title="Toggle Sidebar (Ctrl+B)"
          />

          <Button
            variant="ghost"
            size="sm"
            onClick={toggleInspector}
            icon={<InformationCircleIcon className="h-4 w-4" />}
            title="Toggle Inspector (Ctrl+I)"
          />

          <Button
            variant="ghost"
            size="sm"
            onClick={toggleTheme}
            icon={theme === 'dark' ? <SunIcon className="h-4 w-4" /> : <MoonIcon className="h-4 w-4" />}
            title="Toggle Theme (Ctrl+T)"
          />

          {/* Settings menu placeholder */}
          <Button
            variant="ghost"
            size="sm"
            icon={<Cog6ToothIcon className="h-4 w-4" />}
            title="Settings"
          />
        </div>
      </div>
    </header>
  );
}