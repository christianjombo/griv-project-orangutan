export interface SummaryItem {
  key: string;
  label: string;
  note: string;
  vip: boolean;
}

export interface SummaryPlace {
  id: string;
  name: string;
  items: SummaryItem[];
}

export interface SetupSummary {
  businessName: string;
  /** Shown above the business name when the business sits in a group. */
  group: { name: string } | null;
  places: SummaryPlace[];
  /** Things the owner runs that have no place yet. */
  unplaced: SummaryItem[];
}

function Items({ items }: { items: SummaryItem[] }) {
  return (
    <ul className="mt-3 space-y-3">
      {items.map((item) => (
        <li key={item.key}>
          <p className="text-sm font-semibold">
            {item.label}
            {item.vip && <span className="font-medium text-success"> (with VIP area)</span>}
          </p>
          <p className="text-xs text-blackwood-foreground/70">{item.note}</p>
        </li>
      ))}
    </ul>
  );
}

export function SetupSummaryPanel({
  summary,
  onChangePlace,
}: {
  summary: SetupSummary;
  onChangePlace?: () => void;
}) {
  const empty = summary.places.length === 0 && summary.unplaced.length === 0;
  return (
    <aside
      aria-label="Your business so far"
      className="flex flex-col bg-blackwood px-6 py-10 text-blackwood-foreground lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto lg:px-9"
    >
      <h2 className="text-lg font-semibold">Your business so far</h2>
      {summary.group && (
        <div className="mt-5">
          <p className="text-xs text-blackwood-foreground/70">Group</p>
          {summary.group.name && <p className="mt-0.5 font-medium">{summary.group.name}</p>}
        </div>
      )}
      <p className="mt-5 text-2xl font-semibold tracking-tight wrap-break-word">
        {summary.businessName.trim() || "Not named yet"}
      </p>

      {empty ? (
        <p className="mt-5 text-sm text-blackwood-foreground/80">What you add will appear here.</p>
      ) : (
        <div className="mt-6 space-y-4">
          {summary.places.map((place) => (
            <section key={place.id} className="rounded-xl bg-sidebar-accent p-4">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3">
                <h3 className="truncate text-sm font-semibold">{place.name}</h3>
                {onChangePlace && (
                  <button
                    type="button"
                    onClick={onChangePlace}
                    className="text-sm font-semibold underline underline-offset-4 hover:text-primary"
                  >
                    Change
                  </button>
                )}
              </div>
              {place.items.length > 0 ? (
                <Items items={place.items} />
              ) : (
                <p className="mt-2 text-sm text-blackwood-foreground/80">Nothing chosen here yet</p>
              )}
            </section>
          ))}
          {summary.unplaced.length > 0 && (
            <section className="rounded-xl bg-sidebar-accent p-4">
              <h3 className="text-sm font-semibold">Place not chosen yet</h3>
              <Items items={summary.unplaced} />
            </section>
          )}
        </div>
      )}

      <p className="mt-auto pt-10 text-xs text-blackwood-foreground/60">
        Saved in this browser only, so it won&apos;t appear on your other devices yet.
      </p>
    </aside>
  );
}
