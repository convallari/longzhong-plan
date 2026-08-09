interface TabRailProps {
  readonly onOpenDuties: () => void;
  readonly onOpenRecap: () => void;
  readonly onOpenSystem: () => void;
}

export function TabRail({ onOpenDuties, onOpenRecap, onOpenSystem }: TabRailProps) {
  return (
    <nav className="book-tab-rail" aria-label="书册彩签">
      <button className="book-tab book-tab--duties" type="button" onClick={onOpenDuties}>
        职责
      </button>
      <button className="book-tab book-tab--recap" type="button" onClick={onOpenRecap}>
        前情
      </button>
      <button className="book-tab book-tab--system" type="button" onClick={onOpenSystem}>
        存档
      </button>
    </nav>
  );
}
