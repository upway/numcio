import { ImagePickerGrid, type PickerItem } from "@/components/auth/ImagePickerGrid";
import { passwordImageUrl } from "@/lib/catalog-assets";

export type PictureCategory = "fruit" | "animal" | "food";

export interface CategoryImage extends PickerItem {
  category: string;
}

export interface PictureSelection {
  fruit: number | null;
  animal: number | null;
  food: number | null;
}

interface PicturePasswordPickerProps {
  images: CategoryImage[];
  selection: PictureSelection;
  onSelect: (category: PictureCategory, id: number) => void;
}

const SECTIONS: { category: PictureCategory; name: string; title: string }[] = [
  { category: "fruit", name: "fruit_slug", title: "Pick a fruit" },
  { category: "animal", name: "animal_slug", title: "Pick an animal" },
  { category: "food", name: "food_slug", title: "Pick a food" },
];

export function PicturePasswordPicker({ images, selection, onSelect }: PicturePasswordPickerProps) {
  return (
    <div className="space-y-4">
      {SECTIONS.map(({ category, name, title }) => (
        <fieldset key={category}>
          <legend className="mb-2 text-sm font-medium text-blue-100/80">{title}</legend>
          <ImagePickerGrid
            items={images.filter((img) => img.category === category)}
            imageUrl={passwordImageUrl}
            selectedId={selection[category]}
            onSelect={(id) => {
              onSelect(category, id);
            }}
            name={name}
            valueField="slug"
          />
        </fieldset>
      ))}
    </div>
  );
}
