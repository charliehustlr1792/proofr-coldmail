"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

const commands = [
  { label: "Open dashboard", href: "/dashboard", keywords: "home workspace profile" },
  { label: "Browse founder directory", href: "/founders", keywords: "founders search browse csv" },
  { label: "View ranked matches", href: "/matches", keywords: "ranking score preferences" },
  { label: "Open outreach tracker", href: "/tracker", keywords: "outreach follow up status" }
] as const;

export function CommandPalette() {
  const router = useRouter();
  const pathname = usePathname();
  const inputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const filteredCommands = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("en-US");
    if (!needle) return commands;
    return commands.filter((command) =>
      `${command.label} ${command.keywords}`.toLocaleLowerCase("en-US").includes(needle)
    );
  }, [query]);

  useEffect(() => {
    function handleGlobalKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLocaleLowerCase("en-US") === "k") {
        event.preventDefault();
        setOpen((current) => !current);
        setQuery("");
        setActiveIndex(0);
      }
    }

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, []);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (open) return;
    triggerRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function handleDialogKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      } else if (event.key === "Tab") {
        const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
          "input, button:not([disabled])"
        );
        if (!focusable?.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      } else if (event.key === "ArrowDown" && filteredCommands.length > 0) {
        event.preventDefault();
        setActiveIndex((index) => (index + 1) % filteredCommands.length);
      } else if (event.key === "ArrowUp" && filteredCommands.length > 0) {
        event.preventDefault();
        setActiveIndex((index) => (index - 1 + filteredCommands.length) % filteredCommands.length);
      } else if (event.key === "Enter" && filteredCommands[activeIndex]) {
        event.preventDefault();
        router.push(filteredCommands[activeIndex].href);
        setOpen(false);
      }
    }

    window.addEventListener("keydown", handleDialogKeyDown);
    return () => window.removeEventListener("keydown", handleDialogKeyDown);
  }, [activeIndex, filteredCommands, open, router]);

  useEffect(() => setActiveIndex(0), [query]);

  return (
    <>
      <button
        aria-haspopup="dialog"
        className="fixed bottom-4 right-4 z-40 border-[3px] border-black bg-[#FFD93D] px-3 py-2 font-mono text-xs font-bold shadow-[3px_3px_0_#171717] sm:bottom-6 sm:right-6"
        onClick={() => setOpen(true)}
        ref={triggerRef}
        type="button"
      >
        <span className="hidden sm:inline">JUMP TO</span>
        <kbd className="ml-1 border-2 border-black bg-white px-1">Ctrl / ⌘ K</kbd>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 px-4 pt-[15vh]"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <section
            aria-labelledby="command-title"
            aria-modal="true"
            className="panel w-full max-w-xl bg-[#FFFDF5] p-4 sm:p-5"
            ref={dialogRef}
            role="dialog"
          >
            <h2 className="font-mono text-xs font-bold uppercase" id="command-title">
              Jump somewhere
            </h2>
            <input
              aria-controls="command-results"
              aria-activedescendant={
                filteredCommands[activeIndex] ? `command-option-${activeIndex}` : undefined
              }
              aria-expanded="true"
              aria-label="Search commands"
              autoComplete="off"
              className="mt-2 min-h-12 w-full border-[3px] border-black bg-white px-3 text-base"
              id="command-search"
              onChange={(event) => setQuery(event.currentTarget.value)}
              placeholder="Try “matches” or “tracker”"
              ref={inputRef}
              role="combobox"
              value={query}
            />
            <p className="mt-2 font-mono text-[10px] font-bold uppercase">
              ↑ ↓ move · Enter open · Esc close
            </p>
            <ul className="mt-4 space-y-2" id="command-results" role="listbox">
              {filteredCommands.map((command, index) => (
                <li key={command.href}>
                  <button
                    aria-selected={activeIndex === index}
                    className={`flex min-h-12 items-center justify-between border-[3px] border-black px-3 font-bold ${activeIndex === index ? "bg-[#4D96FF] shadow-[3px_3px_0_#171717]" : "bg-white"}`}
                    id={`command-option-${index}`}
                    onClick={() => {
                      router.push(command.href);
                      setOpen(false);
                    }}
                    onMouseEnter={() => setActiveIndex(index)}
                    role="option"
                    type="button"
                  >
                    {command.label}
                    {pathname === command.href && (
                      <span className="font-mono text-[10px] uppercase">Current</span>
                    )}
                  </button>
                </li>
              ))}
              {filteredCommands.length === 0 && (
                <li className="border-2 border-dashed border-black p-4 text-sm" role="status">
                  No commands match that search. Try “founders”, “matches”, or “tracker”.
                </li>
              )}
            </ul>
          </section>
        </div>
      )}
    </>
  );
}
