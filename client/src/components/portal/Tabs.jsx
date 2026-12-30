import { useSearchParams } from "react-router-dom";

/** Keeps the active tab in ?tab= so tabs can be bookmarked and redirected to. */
export function useTab(tabs) {
  const [params, setParams] = useSearchParams();
  const requested = params.get("tab");
  const active = tabs.some(([id]) => id === requested) ? requested : tabs[0][0];
  const select = (id) => setParams(id === tabs[0][0] ? {} : { tab: id }, { replace: true });
  return [active, select];
}

export function Tabs({ tabs, active, onSelect, label }) {
  return (
    <div className="mb-6 flex flex-wrap gap-2" role="tablist" aria-label={label}>
      {tabs.map(([id, text, Icon]) => (
        <button key={id} type="button" role="tab" aria-selected={active === id} onClick={() => onSelect(id)} className={`inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold ${active === id ? "bg-forest text-white" : "border border-border bg-white text-forest hover:bg-ivory"}`}>{Icon && <Icon size={16} />} {text}</button>
      ))}
    </div>
  );
}
