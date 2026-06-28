import { cn } from "@/lib/utils";

export interface PickerItem {
  id: number;
  slug: string;
  label: string;
}

interface ImagePickerGridProps {
  items: PickerItem[];
  imageUrl: (slug: string) => string;
  selectedId: number | null;
  onSelect: (id: number) => void;
  /** Hidden input name submitted with the form (e.g. "fruit_slug", "avatar_id"). */
  name: string;
  /** Which field to submit as the hidden input value. */
  valueField?: "slug" | "id";
  columns?: number;
}

export function ImagePickerGrid({
  items,
  imageUrl,
  selectedId,
  onSelect,
  name,
  valueField = "slug",
  columns = 3,
}: ImagePickerGridProps) {
  const selected = items.find((item) => item.id === selectedId) ?? null;
  const hiddenValue = selected ? (valueField === "id" ? String(selected.id) : selected.slug) : "";

  return (
    <div>
      <input type="hidden" name={name} value={hiddenValue} />
      <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {items.map((item) => {
          const isSelected = item.id === selectedId;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={isSelected}
              aria-label={item.label}
              onClick={() => {
                onSelect(item.id);
              }}
              className={cn(
                "flex min-h-[44px] flex-col items-center gap-1 rounded-xl border-2 bg-white/10 p-2 transition-colors",
                isSelected
                  ? "border-purple-400 bg-purple-500/30 ring-2 ring-purple-400"
                  : "border-white/20 hover:border-white/40 hover:bg-white/20",
              )}
            >
              <img src={imageUrl(item.slug)} alt="" className="size-12 sm:size-14" width={56} height={56} />
              <span className="text-xs text-white/80">{item.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
