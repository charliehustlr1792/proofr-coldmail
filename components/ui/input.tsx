import type { InputHTMLAttributes } from "react";

type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  id: string;
  label: string;
};

export function Input({ id, label, className = "", ...props }: InputProps) {
  return (
    <div className="space-y-2">
      <label className="block font-mono text-xs font-bold uppercase tracking-wide" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className={`min-h-12 w-full border-[3px] border-black bg-white px-4 py-3 text-base shadow-[3px_3px_0_#171717] placeholder:text-black/45 ${className}`}
        {...props}
      />
    </div>
  );
}
