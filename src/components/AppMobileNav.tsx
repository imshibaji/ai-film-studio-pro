import React from "react";
import { BookOpen, Film, FolderKanban, Megaphone, PlugZap, Users, Wallet } from "lucide-react";
import { StudioTab } from "../types/studio";

export interface AppMobileNavProps {
  activeTab: StudioTab;
  setActiveTab: (tab: StudioTab) => void;
}

export const AppMobileNav: React.FC<AppMobileNavProps> = ({ activeTab, setActiveTab }) => {
  // Mobile Bottom Navigation Bar (phones & small tablets)
  return (
      <nav
        className="no-print fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t border-slate-800 bg-slate-950/95 px-1 py-1.5 backdrop-blur lg:hidden"
        aria-label="Mobile navigation"
      >
        {[
          { id: "projects" as StudioTab, label: "Disk", Icon: FolderKanban },
          { id: "audience" as StudioTab, label: "Flow", Icon: Users },
          { id: "story" as StudioTab, label: "Story", Icon: BookOpen },
          { id: "ad" as StudioTab, label: "Ads", Icon: Megaphone },
          { id: "editor" as StudioTab, label: "Edit", Icon: Film },
          { id: "api" as StudioTab, label: "API", Icon: PlugZap },
          { id: "cost" as StudioTab, label: "Cost", Icon: Wallet },
        ].map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`flex flex-1 flex-col items-center gap-0.5 rounded-lg py-1 text-[10px] font-semibold transition ${
                active ? "text-teal-400" : "text-slate-400"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>
  );
};
