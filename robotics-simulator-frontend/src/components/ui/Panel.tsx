import React, { useState } from 'react';
import { ChevronDownIcon, ChevronRightIcon } from '@heroicons/react/24/outline';
import { cn } from '../../lib/utils';

export interface PanelProps {
  title: string;
  children: React.ReactNode;
  collapsible?: boolean;
  defaultCollapsed?: boolean;
  className?: string;
  headerClassName?: string;
  contentClassName?: string;
  icon?: React.ReactNode;
  actions?: React.ReactNode;
}

export function Panel({
  title,
  children,
  collapsible = false,
  defaultCollapsed = false,
  className,
  headerClassName,
  contentClassName,
  icon,
  actions,
}: PanelProps) {
  const [isCollapsed, setIsCollapsed] = useState(defaultCollapsed);

  const toggleCollapsed = () => {
    if (collapsible) {
      setIsCollapsed(!isCollapsed);
    }
  };

  return (
    <div className={cn('panel', className)}>
      <div
        className={cn(
          'panel-header',
          collapsible && 'cursor-pointer select-none',
          headerClassName
        )}
        onClick={toggleCollapsed}
      >
        <div className="flex items-center space-x-2">
          {collapsible && (
            <button className="text-surface-500 hover:text-surface-700 dark:hover:text-surface-300">
              {isCollapsed ? (
                <ChevronRightIcon className="h-4 w-4" />
              ) : (
                <ChevronDownIcon className="h-4 w-4" />
              )}
            </button>
          )}
          {icon && <span className="text-surface-600 dark:text-surface-400">{icon}</span>}
          <h3 className="panel-title">{title}</h3>
        </div>
        {actions && <div className="flex items-center space-x-2">{actions}</div>}
      </div>
      {!isCollapsed && (
        <div className={cn('panel-content', contentClassName)}>
          {children}
        </div>
      )}
    </div>
  );
}

export interface CollapsiblePanelProps extends PanelProps {
  isCollapsed: boolean;
  onToggle: () => void;
}

export function CollapsiblePanel({
  title,
  children,
  isCollapsed,
  onToggle,
  className,
  headerClassName,
  contentClassName,
  icon,
  actions,
}: CollapsiblePanelProps) {
  return (
    <div className={cn('panel', className)}>
      <div
        className={cn(
          'panel-header cursor-pointer select-none',
          headerClassName
        )}
        onClick={onToggle}
      >
        <div className="flex items-center space-x-2">
          <button className="text-surface-500 hover:text-surface-700 dark:hover:text-surface-300">
            {isCollapsed ? (
              <ChevronRightIcon className="h-4 w-4" />
            ) : (
              <ChevronDownIcon className="h-4 w-4" />
            )}
          </button>
          {icon && <span className="text-surface-600 dark:text-surface-400">{icon}</span>}
          <h3 className="panel-title">{title}</h3>
        </div>
        {actions && <div className="flex items-center space-x-2">{actions}</div>}
      </div>
      {!isCollapsed && (
        <div className={cn('panel-content', contentClassName)}>
          {children}
        </div>
      )}
    </div>
  );
}