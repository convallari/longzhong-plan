export type BookTab = 'original' | 'goals' | 'journal' | 'system';

interface TabRailProps {
  readonly activeTab: BookTab | null;
  readonly onOpenTab: (tab: BookTab) => void;
}

const TABS: readonly { readonly id: BookTab; readonly label: string }[] = [
  { id: 'original', label: '原文' },
  { id: 'goals', label: '目标' },
  { id: 'journal', label: '志册' },
  { id: 'system', label: '系统' },
];

export function TabRail({ activeTab, onOpenTab }: TabRailProps) {
  return (
    <nav className="book-tab-rail" aria-label="常用书签">
      {TABS.map((tab) => (
        <button
          className={`book-tab book-tab--${tab.id}`}
          type="button"
          key={tab.id}
          aria-pressed={activeTab === tab.id}
          onClick={() => onOpenTab(tab.id)}
        >
          {tab.label}
        </button>
      ))}
    </nav>
  );
}
