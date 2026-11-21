// src/components/dashboard/DashboardShell.jsx
// - Left sidebar shell with darker light-mode surface
// src/components/dashboard/DashboardShell.jsx - Fixed sidebar & mobile tab bar with independent scrolling
export default function DashboardShell({
  title,
  subtitle,
  tabs,
  activeTab,
  onTabChange,
  children,
}) {
  return (
    <div className="flex h-full w-full min-h-0 flex-1 flex-col overflow-hidden md:flex-row">
      {/* Desktop Left Sidebar: stays fixed in place; scrolls vertically only if tabs exceed height */}
      <aside className="hidden h-full w-64 shrink-0 flex-col overflow-y-auto border-r border-border-light bg-sidebar-light p-5 md:flex dark:border-border-dark dark:bg-sidebar-dark">
        {title && (
          <div className="mb-6 shrink-0 border-b border-slate-300/80 pb-4 dark:border-slate-800">
            <h1 className="text-base font-extrabold text-slate-900 dark:text-white">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                {subtitle}
              </p>
            )}
          </div>
        )}

        <nav
          className="flex flex-1 flex-col gap-1.5 overflow-y-auto pr-0.5"
          aria-label="Dashboard sections"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className={`flex shrink-0 items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold transition ${
                  isActive
                    ? "bg-brand-600 text-white shadow-xs"
                    : "text-slate-700 hover:bg-slate-300/70 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-white"
                }`}
              >
                {Icon && <Icon className="h-4 w-4 shrink-0" />}
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Mobile Top Tab Bar: fixed at top of dashboard; scrolls horizontally if tabs exceed width */}
      <div
        role="tablist"
        aria-label="Dashboard sections"
        className="flex w-full shrink-0 gap-2 overflow-x-auto border-b border-border-light bg-sidebar-light p-3 md:hidden dark:border-border-dark dark:bg-sidebar-dark"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onTabChange(tab.id)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition ${
                isActive
                  ? "bg-brand-600 text-white"
                  : "bg-white/75 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
              }`}
            >
              {Icon && <Icon className="h-3.5 w-3.5 shrink-0" />}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Active Tab Content Area: ONLY this container scrolls when content overflows */}
      <div className="min-h-0 min-w-0 flex-1 overflow-y-auto bg-surface-muted p-4 sm:p-6 lg:p-8 dark:bg-surface-dark">
        <div className="mx-auto max-w-6xl">{children}</div>
      </div>
    </div>
  );
}
