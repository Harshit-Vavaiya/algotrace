import React from 'react';
import { Pause, Play, RotateCcw, SkipBack, SkipForward, StepBack, StepForward } from 'lucide-react';

interface ScrubBarProps {
  currentStep: number;
  totalSteps: number;
  isPlaying: boolean;
  speedMs: number;
  description: string;
  onScrub: (step: number) => void;
  onTogglePlay: () => void;
  onSpeedChange: (ms: number) => void;
  onReset: () => void;
}

export const ScrubBar: React.FC<ScrubBarProps> = ({
  currentStep,
  totalSteps,
  isPlaying,
  speedMs,
  description,
  onScrub,
  onTogglePlay,
  onSpeedChange,
  onReset,
}) => {
  const maxIdx = Math.max(0, totalSteps - 1);
  const disabled = totalSteps === 0;

  return (
    <div className="bg-slate-900/80 border border-slate-800 rounded-lg px-4 py-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Playback buttons */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={onReset}
            disabled={disabled}
            title="Reset to step 0"
            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            onClick={() => onScrub(0)}
            disabled={disabled || currentStep === 0}
            title="First step"
            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200"
          >
            <SkipBack className="w-4 h-4" />
          </button>
          <button
            onClick={() => onScrub(Math.max(0, currentStep - 1))}
            disabled={disabled || currentStep === 0}
            title="Step backward (O(1))"
            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200"
          >
            <StepBack className="w-4 h-4" />
          </button>
          <button
            onClick={onTogglePlay}
            disabled={disabled}
            title={isPlaying ? 'Pause' : 'Play'}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 text-white text-xs font-medium"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isPlaying ? 'Pause' : 'Play'}
          </button>
          <button
            onClick={() => onScrub(Math.min(maxIdx, currentStep + 1))}
            disabled={disabled || currentStep >= maxIdx}
            title="Step forward (O(1))"
            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200"
          >
            <StepForward className="w-4 h-4" />
          </button>
          <button
            onClick={() => onScrub(maxIdx)}
            disabled={disabled || currentStep >= maxIdx}
            title="Last step"
            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200"
          >
            <SkipForward className="w-4 h-4" />
          </button>
        </div>

        {/* O(1) Timeline Slider */}
        <div className="flex-1 min-w-[180px] flex items-center gap-3">
          <input
            type="range"
            min={0}
            max={maxIdx}
            value={currentStep}
            disabled={disabled}
            onChange={(e) => onScrub(Number(e.target.value))}
            className="w-full accent-cyan-400 cursor-pointer"
          />
          <span className="text-xs font-mono text-slate-300 whitespace-nowrap">
            {totalSteps > 0 ? `${currentStep + 1} / ${totalSteps}` : '0 / 0'}
          </span>
        </div>

        {/* Speed selector */}
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-slate-400 font-mono">Speed:</span>
          <select
            value={speedMs}
            onChange={(e) => onSpeedChange(Number(e.target.value))}
            className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-400"
          >
            <option value={900}>0.5x</option>
            <option value={500}>1x</option>
            <option value={250}>2x</option>
            <option value={100}>4x</option>
          </select>
        </div>
      </div>

      {/* Step description banner */}
      <div className="px-3 py-1.5 rounded bg-slate-950 border border-slate-800/80 text-xs font-mono text-cyan-200 min-h-[28px] flex items-center">
        {description || 'Ready to trace algorithm execution.'}
      </div>
    </div>
  );
};
