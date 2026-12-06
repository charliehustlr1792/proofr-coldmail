type ProgressBarProps = {
  value: number;
  label: string;
};

export function ProgressBar({ value, label }: ProgressBarProps) {
  const progress = Math.min(100, Math.max(0, value));

  return (
    <div aria-label={label} aria-valuemax={100} aria-valuemin={0} aria-valuenow={progress} role="progressbar">
      <div aria-hidden="true" className="h-4 border-[3px] border-black bg-white">
        <div className="h-full border-r-[3px] border-black bg-[#6BCB77]" style={{ width: `${progress}%` }} />
      </div>
      <div className="mt-1 flex justify-between gap-3 font-mono text-[10px] font-bold uppercase">
        <span>{label}</span>
        <span>{progress}%</span>
      </div>
    </div>
  );
}
