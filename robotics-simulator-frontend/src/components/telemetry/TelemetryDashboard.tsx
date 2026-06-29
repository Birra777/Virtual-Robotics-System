import React from 'react';
import { Line, Bar, Doughnut } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  ChartData,
  ChartOptions,
} from 'chart.js';
import {
  BoltIcon,
  CpuChipIcon,
  SignalIcon,
  ClockIcon,
  Battery100Icon as BatteryIcon,
  ChartBarIcon,
  CogIcon as SettingsIcon,
} from '@heroicons/react/24/outline';
import { Panel } from '../ui';
import { useAppStore } from '../../store/appStore';
import { cn } from '../../lib/utils';

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
);

interface MetricCardProps {
  title: string;
  value: string | number;
  unit?: string;
  icon: React.ReactNode;
  trend?: 'up' | 'down' | 'stable';
  trendValue?: string;
  className?: string;
}

function MetricCard({ title, value, unit, icon, trend, trendValue, className }: MetricCardProps) {
  const trendColor = {
    up: 'text-success-500',
    down: 'text-error-500',
    stable: 'text-surface-500',
  };

  const trendIcon = {
    up: '↗',
    down: '↘',
    stable: '→',
  };

  return (
    <div className={cn('bg-white dark:bg-surface-800 rounded-lg p-4 border border-surface-200 dark:border-surface-700', className)}>
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="p-2 bg-primary-100 dark:bg-primary-900/20 rounded-lg text-primary-600">
            {icon}
          </div>
          <div>
            <p className="text-sm font-medium text-surface-600 dark:text-surface-400">{title}</p>
            <p className="text-2xl font-bold text-surface-900 dark:text-surface-100">
              {value}
              {unit && <span className="text-sm font-normal text-surface-500 ml-1">{unit}</span>}
            </p>
          </div>
        </div>
        {trend && trendValue && (
          <div className={cn('text-right', trendColor[trend])}>
            <div className="text-lg">{trendIcon[trend]}</div>
            <div className="text-xs font-medium">{trendValue}</div>
          </div>
        )}
      </div>
    </div>
  );
}

export function TelemetryDashboard() {
  const { simulation, theme } = useAppStore();

  // Mock data - in a real app, this would come from the simulation
  const mockTelemetryData = {
    speed: 2.4,
    batteryLevel: 87,
    motorLoad: [65, 72, 58],
    sensorReadings: {
      temperature: 42,
      humidity: 68,
      distance: 1.2,
    },
    networkLatency: 15,
    frameRate: 60,
  };

  // Chart theme colors
  const chartColors = {
    primary: theme === 'dark' ? '#0ea5e9' : '#0284c7',
    success: theme === 'dark' ? '#22c55e' : '#16a34a',
    warning: theme === 'dark' ? '#f59e0b' : '#d97706',
    error: theme === 'dark' ? '#ef4444' : '#dc2626',
    surface: theme === 'dark' ? '#475569' : '#94a3b8',
  };

  // Speed over time chart
  const speedData: ChartData<'line'> = {
    labels: Array.from({ length: 20 }, (_, i) => `${i}s`),
    datasets: [
      {
        label: 'Speed (m/s)',
        data: Array.from({ length: 20 }, () => Math.random() * 3 + 1),
        borderColor: chartColors.primary,
        backgroundColor: `${chartColors.primary}20`,
        tension: 0.4,
        fill: true,
      },
    ],
  };

  // Motor load chart
  const motorData: ChartData<'bar'> = {
    labels: ['Motor 1', 'Motor 2', 'Motor 3'],
    datasets: [
      {
        label: 'Load (%)',
        data: mockTelemetryData.motorLoad,
        backgroundColor: [
          chartColors.success,
          chartColors.warning,
          chartColors.primary,
        ],
      },
    ],
  };

  // Battery level donut chart
  const batteryData: ChartData<'doughnut'> = {
    labels: ['Used', 'Remaining'],
    datasets: [
      {
        data: [100 - mockTelemetryData.batteryLevel, mockTelemetryData.batteryLevel],
        backgroundColor: [chartColors.surface, chartColors.success],
        borderWidth: 0,
      },
    ],
  };

  const chartOptions: ChartOptions<any> = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false,
      },
      tooltip: {
        backgroundColor: theme === 'dark' ? '#1e293b' : '#ffffff',
        titleColor: theme === 'dark' ? '#f8fafc' : '#0f172a',
        bodyColor: theme === 'dark' ? '#cbd5e1' : '#475569',
        borderColor: theme === 'dark' ? '#475569' : '#e2e8f0',
        borderWidth: 1,
      },
    },
    scales: {
      x: {
        grid: {
          color: theme === 'dark' ? '#334155' : '#f1f5f9',
        },
        ticks: {
          color: theme === 'dark' ? '#94a3b8' : '#64748b',
        },
      },
      y: {
        grid: {
          color: theme === 'dark' ? '#334155' : '#f1f5f9',
        },
        ticks: {
          color: theme === 'dark' ? '#94a3b8' : '#64748b',
        },
      },
    },
  };

  return (
    <div className="space-y-4">
      {/* Metric Cards */}
      <div className="grid grid-cols-2 gap-4">
        <MetricCard
          title="Robot Speed"
          value={mockTelemetryData.speed}
          unit="m/s"
          icon={<BoltIcon className="h-5 w-5" />}
          trend="up"
          trendValue="+0.2"
        />
        <MetricCard
          title="Battery"
          value={mockTelemetryData.batteryLevel}
          unit="%"
          icon={<BatteryIcon className="h-5 w-5" />}
          trend="down"
          trendValue="-3%"
        />
        <MetricCard
          title="CPU Usage"
          value="45"
          unit="%"
          icon={<CpuChipIcon className="h-5 w-5" />}
          trend="stable"
          trendValue="0%"
        />
        <MetricCard
          title="Network"
          value={mockTelemetryData.networkLatency}
          unit="ms"
          icon={<SignalIcon className="h-5 w-5" />}
          trend="down"
          trendValue="-2ms"
        />
      </div>

      {/* Charts */}
      <Panel title="Robot Speed" className="h-64">
        <div className="h-48">
          <Line data={speedData} options={chartOptions} />
        </div>
      </Panel>

      <Panel title="Motor Load" className="h-64">
        <div className="h-48">
          <Bar data={motorData} options={chartOptions} />
        </div>
      </Panel>

      <Panel title="Battery Status" className="h-64">
        <div className="h-48 flex items-center justify-center">
          <div className="w-32 h-32 relative">
            <Doughnut data={batteryData} options={{ ...chartOptions, cutout: '70%' }} />
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="text-center">
                <div className="text-2xl font-bold text-surface-900 dark:text-surface-100">
                  {mockTelemetryData.batteryLevel}%
                </div>
                <div className="text-xs text-surface-500">Battery</div>
              </div>
            </div>
          </div>
        </div>
      </Panel>

      {/* Sensor Readings */}
      <Panel title="Sensor Readings">
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <span className="text-sm text-surface-600 dark:text-surface-400">Temperature</span>
            <span className="font-mono text-sm">{mockTelemetryData.sensorReadings.temperature}°C</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-sm text-surface-600 dark:text-surface-400">Humidity</span>
            <span className="font-mono text-sm">{mockTelemetryData.sensorReadings.humidity}%</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-sm text-surface-600 dark:text-surface-400">Distance</span>
            <span className="font-mono text-sm">{mockTelemetryData.sensorReadings.distance}m</span>
          </div>
        </div>
      </Panel>

      {/* Performance Metrics */}
      <Panel title="Performance">
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <span className="text-sm text-surface-600 dark:text-surface-400">Frame Rate</span>
            <span className="font-mono text-sm text-success-600">{mockTelemetryData.frameRate} FPS</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-sm text-surface-600 dark:text-surface-400">Simulation Time</span>
            <span className="font-mono text-sm">{simulation.currentTime.toFixed(1)}s</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-sm text-surface-600 dark:text-surface-400">Time Scale</span>
            <span className="font-mono text-sm">{simulation.timeScale}x</span>
          </div>
        </div>
      </Panel>
    </div>
  );
}