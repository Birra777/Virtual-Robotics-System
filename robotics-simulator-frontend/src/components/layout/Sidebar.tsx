import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  CubeIcon,
  PlayIcon,
  Cog6ToothIcon,
  RectangleGroupIcon,
} from '@heroicons/react/24/outline';
import { cn } from '../../lib/utils';
import { useAppStore } from '../../store/appStore';
import { Button } from '../ui';

interface SidebarProps {
  children: React.ReactNode;
  side: 'left' | 'right';
}

export function Sidebar({ children, side }: SidebarProps) {
  const { ui, toggleSidebar, toggleInspector } = useAppStore();

  const isCollapsed = side === 'left' ? ui.sidebarCollapsed : ui.inspectorCollapsed;
  const toggle = side === 'left' ? toggleSidebar : toggleInspector;

  return (
    <motion.aside
      className={cn(
        'bg-white dark:bg-surface-900 border-surface-200 dark:border-surface-700 flex flex-col',
        side === 'left' ? 'border-r' : 'border-l'
      )}
      initial={false}
      animate={{
        width: isCollapsed ? 48 : 320,
      }}
      transition={{ duration: 0.3, ease: 'easeInOut' }}
    >
      {/* Header */}
      <div className="h-12 border-b border-surface-200 dark:border-surface-700 flex items-center justify-between px-3 bg-surface-50 dark:bg-surface-800">
        <AnimatePresence>
          {!isCollapsed && (
            <motion.h2
              className="text-sm font-semibold text-surface-900 dark:text-surface-100"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              {side === 'left' ? 'Components' : 'Inspector'}
            </motion.h2>
          )}
        </AnimatePresence>

        <Button
          variant="ghost"
          size="sm"
          onClick={toggle}
          className="p-1"
          icon={
            side === 'left' ? (
              isCollapsed ? <ChevronRightIcon className="h-4 w-4" /> : <ChevronLeftIcon className="h-4 w-4" />
            ) : (
              isCollapsed ? <ChevronLeftIcon className="h-4 w-4" /> : <ChevronRightIcon className="h-4 w-4" />
            )
          }
          title={isCollapsed ? 'Expand' : 'Collapse'}
        />
      </div>

      {/* Content */}
      <div className="flex-1 overflow-hidden">
        <AnimatePresence mode="wait">
          {isCollapsed ? (
            <CollapsedSidebar key="collapsed" side={side} />
          ) : (
            <motion.div
              key="expanded"
              className="h-full overflow-y-auto p-4 space-y-4"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              {children}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.aside>
  );
}

interface CollapsedSidebarProps {
  side: 'left' | 'right';
}

function CollapsedSidebar({ side }: CollapsedSidebarProps) {
  const { ui, setActiveTab } = useAppStore();

  if (side === 'right') {
    return (
      <div className="p-2 space-y-2">
        <Button
          variant="ghost"
          size="sm"
          className="w-full p-2"
          icon={<RectangleGroupIcon className="h-5 w-5" />}
          title="Properties"
        />
      </div>
    );
  }

  return (
    <div className="p-2 space-y-2">
      <Button
        variant={ui.activeTab === 'simulation' ? 'primary' : 'ghost'}
        size="sm"
        className="w-full p-2"
        onClick={() => setActiveTab('simulation')}
        icon={<PlayIcon className="h-5 w-5" />}
        title="Simulation Mode"
      />
      <Button
        variant={ui.activeTab === 'builder' ? 'primary' : 'ghost'}
        size="sm"
        className="w-full p-2"
        onClick={() => setActiveTab('builder')}
        icon={<CubeIcon className="h-5 w-5" />}
        title="Robot Builder"
      />
      <Button
        variant="ghost"
        size="sm"
        className="w-full p-2"
        icon={<Cog6ToothIcon className="h-5 w-5" />}
        title="Settings"
      />
    </div>
  );
}