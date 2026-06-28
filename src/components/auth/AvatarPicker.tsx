import { ImagePickerGrid, type PickerItem } from "@/components/auth/ImagePickerGrid";
import { avatarImageUrl } from "@/lib/catalog-assets";

interface AvatarPickerProps {
  avatars: PickerItem[];
  selectedId: number | null;
  onSelect: (id: number) => void;
}

export function AvatarPicker({ avatars, selectedId, onSelect }: AvatarPickerProps) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium text-blue-100/80">Pick your avatar</legend>
      <ImagePickerGrid
        items={avatars}
        imageUrl={avatarImageUrl}
        selectedId={selectedId}
        onSelect={onSelect}
        name="avatar_id"
        valueField="id"
      />
    </fieldset>
  );
}
