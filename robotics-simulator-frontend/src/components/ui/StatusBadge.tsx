import React from 'react';
import { cn } from '../../lib/utils';

export type StatusType = 'connected' | 'connecting' | 'error' | 'disconnected' | 'success' | 'warning' | 'info';

export interface StatusBadgeProps {
  status: StatusType;
  label?: string;
  showDot?: boolean;
  className?: string;
}

const statusConfig = {
  connected: {
    dotClass: 'status-connected',
    bgClass: 'bg-success-100 dark:bg-success-900/20',
    textClass: 'text-success-800 dark:text-success-200',
    borderClass: 'border-success-200 dark:border-success-800',
  },
  connecting: {
    dotClass: 'status-connecting',
    bgClass: 'bg-warning-100 dark:bg-warning-900/20',
    textClass: 'text-warning-800 dark:text-warning-200',
    borderClass: 'border-warning-200 dark:border-warning-800',
  },
  error: {
    dotClass: 'status-error',
    bgClass: 'bg-error-100 dark:bg-error-900/20',
    textClass: 'text-error-800 dark:text-error-200',
    borderClass: 'border-error-200 dark:border-error-800',
  },
  disconnected: {
    dotClass: 'status-disconnected',
    bgClass: 'bg-surface-100 dark:bg-surface-800',
    textClass: 'text-surface-800 dark:text-surface-200',
    borderClass: 'border-surface-200 dark:border-surface-700',
  },
  success: {
    dotClass: 'status-connected',
    bgClass: 'bg-success-100 dark:bg-success-900/20',
    textClass: 'text-success-800 dark:text-success-200',
    borderClass: 'border-success-200 dark:border-success-800',
  },
  warning: {
    dotClass: 'status-connecting',
    bgClass: 'bg-warning-100 dark:bg-warning-900/20',
    textClass: 'text-warning-800 dark:text-warning-200',
    borderClass: 'border-warning-200 dark:border-warning-800',
  },
  info: {
    dotClass: 'bg-info-500',
    bgClass: 'bg-info-100 dark:bg-info-900/20',
    textClass: 'text-info-800 dark:text-info-200',
    borderClass: 'border-info-200 dark:border-info-800',
  },
};

export function StatusBadge({
  status,
  label,
  showDot = true,
  className,
}: StatusBadgeProps) {
  const config = statusConfig[status];

  return (
    <div
      className={cn(
        'inline-flex items-center px-2 py-1 rounded-full text-xs font-medium border',
        config.bgClass,
        config.textClass,
        config.borderClass,
        className
      )}
    >
      {showDot && (
        <div className={cn('status-dot mr-1.5', config.dotClass)} />
      )}
      {label}
    </div>
  );
}

export interface ConnectionStatusProps {
  isConnected: boolean;
  isConnecting: boolean;
  hasError: boolean;
  className?: string;
}

export function ConnectionStatus({
  isConnected,
  isConnecting,
  hasError,
  className,
}: ConnectionStatusProps) {
  let status: StatusType;
  let label: string;

  if (hasError) {
    status = 'error';
    label = 'Connection Error';
  } else if (isConnecting) {
    status = 'connecting';
    label = 'Connecting...';
  } else if (isConnected) {
    status = 'connected';
    label = 'Connected';
  } else {
    status = 'disconnected';
    label = 'Disconnected';
  }

  return (
    <StatusBadge
      status={status}
      label={label}
      className={className}
    />
  );
}