import React from 'react';
import { cn } from '../../lib/utils';

export interface SliderProps {
  label?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  className?: string;
  disabled?: boolean;
  showValue?: boolean;
  unit?: string;
  tooltip?: string;
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  className,
  disabled = false,
  showValue = true,
  unit = '',
  tooltip,
}: SliderProps) {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange(parseFloat(e.target.value));
  };

  const percentage = ((value - min) / (max - min)) * 100;

  return (
    <div className={cn('space-y-2', className)}>
      {label && (
        <div className="flex items-center justify-between">
          <label className="form-label mb-0" title={tooltip}>
            {label}
          </label>
          {showValue && (
            <span className="text-sm font-mono text-surface-600 dark:text-surface-400">
              {value.toFixed(step < 1 ? 2 : 0)}{unit}
            </span>
          )}
        </div>
      )}
      <div className="relative">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={handleChange}
          disabled={disabled}
          className={cn(
            'w-full h-2 bg-surface-200 dark:bg-surface-700 rounded-lg appearance-none cursor-pointer',
            'slider-thumb:appearance-none slider-thumb:w-4 slider-thumb:h-4 slider-thumb:bg-primary-600',
            'slider-thumb:rounded-full slider-thumb:cursor-pointer slider-thumb:shadow-md',
            'focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2',
            disabled && 'opacity-50 cursor-not-allowed',
            className
          )}
          style={{
            background: `linear-gradient(to right, #0ea5e9 0%, #0ea5e9 ${percentage}%, #e2e8f0 ${percentage}%, #e2e8f0 100%)`,
          }}
        />
        <div
          className="absolute top-1/2 transform -translate-y-1/2 w-4 h-4 bg-primary-600 rounded-full shadow-md pointer-events-none transition-all duration-150"
          style={{ left: `calc(${percentage}% - 8px)` }}
        />
      </div>
      <div className="flex justify-between text-xs text-surface-500">
        <span>{min}{unit}</span>
        <span>{max}{unit}</span>
      </div>
    </div>
  );
}

export interface RangeSliderProps {
  label?: string;
  values: [number, number];
  min: number;
  max: number;
  step?: number;
  onChange: (values: [number, number]) => void;
  className?: string;
  disabled?: boolean;
  unit?: string;
}

export function RangeSlider({
  label,
  values,
  min,
  max,
  step = 1,
  onChange,
  className,
  disabled = false,
  unit = '',
}: RangeSliderProps) {
  const [minValue, maxValue] = values;

  const handleMinChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newMin = Math.min(parseFloat(e.target.value), maxValue);
    onChange([newMin, maxValue]);
  };

  const handleMaxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newMax = Math.max(parseFloat(e.target.value), minValue);
    onChange([minValue, newMax]);
  };

  const minPercentage = ((minValue - min) / (max - min)) * 100;
  const maxPercentage = ((maxValue - min) / (max - min)) * 100;

  return (
    <div className={cn('space-y-2', className)}>
      {label && (
        <div className="flex items-center justify-between">
          <label className="form-label mb-0">{label}</label>
          <span className="text-sm font-mono text-surface-600 dark:text-surface-400">
            {minValue.toFixed(step < 1 ? 2 : 0)}{unit} - {maxValue.toFixed(step < 1 ? 2 : 0)}{unit}
          </span>
        </div>
      )}
      <div className="relative h-2">
        <div className="absolute w-full h-2 bg-surface-200 dark:bg-surface-700 rounded-lg" />
        <div
          className="absolute h-2 bg-primary-600 rounded-lg"
          style={{
            left: `${minPercentage}%`,
            width: `${maxPercentage - minPercentage}%`,
          }}
        />
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={minValue}
          onChange={handleMinChange}
          disabled={disabled}
          className="absolute w-full h-2 appearance-none bg-transparent cursor-pointer"
        />
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={maxValue}
          onChange={handleMaxChange}
          disabled={disabled}
          className="absolute w-full h-2 appearance-none bg-transparent cursor-pointer"
        />
      </div>
      <div className="flex justify-between text-xs text-surface-500">
        <span>{min}{unit}</span>
        <span>{max}{unit}</span>
      </div>
    </div>
  );
}