"use client";

import { useState, type ReactNode } from "react";

type Tab = {
  id: string;
  label: string;
  content: ReactNode;
};

type TabsProps = {
  tabs: Tab[];
  initialTab?: string;
};

export function Tabs({ tabs, initialTab }: TabsProps) {
  const [activeTab, setActiveTab] = useState(initialTab ?? tabs[0]?.id ?? "");
  const activePanel = tabs.find((tab) => tab.id === activeTab);

  return (
    <div>
      <div aria-label="Sections" className="flex flex-wrap gap-2" role="tablist">
        {tabs.map((tab) => (
          <button
            aria-selected={activeTab === tab.id}
            className={`border-[3px] border-black px-4 py-2 font-mono text-sm font-bold ${activeTab === tab.id ? "bg-[#FFD93D] shadow-[3px_3px_0_#171717]" : "bg-white"}`}
            id={`tab-${tab.id}`}
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            role="tab"
            type="button"
          >
            {tab.label}
          </button>
        ))}
      </div>
      {activePanel && (
        <div
          aria-labelledby={`tab-${activePanel.id}`}
          className="pt-5"
          id={`panel-${activePanel.id}`}
          role="tabpanel"
        >
          {activePanel.content}
        </div>
      )}
    </div>
  );
}
