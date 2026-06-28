import React, { useState } from "react";
import { User, LogIn } from "lucide-react";
import { FormField } from "@/components/auth/FormField";
import { SubmitButton } from "@/components/auth/SubmitButton";
import { ServerError } from "@/components/auth/ServerError";
import {
  PicturePasswordPicker,
  type CategoryImage,
  type PictureCategory,
  type PictureSelection,
} from "@/components/auth/PicturePasswordPicker";

interface Props {
  serverError?: string | null;
  passwordImages: CategoryImage[];
}

const USERNAME_RE = /^[a-z0-9]{4,20}$/;

export default function ChildSignInForm({ serverError, passwordImages }: Props) {
  const [username, setUsername] = useState("");
  const [selection, setSelection] = useState<PictureSelection>({ fruit: null, animal: null, food: null });
  const [errors, setErrors] = useState<{ username?: string; pictures?: string }>({});

  function validate() {
    const next: typeof errors = {};
    const normalized = username.trim().toLowerCase();
    if (!normalized) {
      next.username = "Type your name.";
    } else if (!USERNAME_RE.test(normalized)) {
      next.username = "Use 4–20 letters and numbers only.";
    }
    if (selection.fruit === null || selection.animal === null || selection.food === null) {
      next.pictures = "Pick your three pictures.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function handleSelect(category: PictureCategory, id: number) {
    setSelection((prev) => ({ ...prev, [category]: id }));
    if (errors.pictures) setErrors((prev) => ({ ...prev, pictures: undefined }));
  }

  function handleSubmit(e: React.SubmitEvent<HTMLFormElement>) {
    if (!validate()) {
      e.preventDefault();
    }
  }

  return (
    <form method="POST" action="/api/auth/signin" className="space-y-5" onSubmit={handleSubmit} noValidate>
      <FormField
        id="username"
        label="Your name"
        value={username}
        onChange={(v) => {
          setUsername(v);
          if (errors.username) setErrors((prev) => ({ ...prev, username: undefined }));
        }}
        placeholder="Your name"
        error={errors.username}
        icon={<User className="size-4" />}
      />

      <div>
        <PicturePasswordPicker images={passwordImages} selection={selection} onSelect={handleSelect} />
        {errors.pictures ? <p className="mt-1 text-xs text-red-300">{errors.pictures}</p> : null}
      </div>

      <ServerError message={serverError} />

      <SubmitButton pendingText="Signing in..." icon={<LogIn className="size-4" />}>
        Sign in
      </SubmitButton>
    </form>
  );
}
