/** Public URL for a password-image catalog SVG, by slug. */
export function passwordImageUrl(slug: string): string {
  return `/catalog/password/${slug}.svg`;
}

/** Public URL for an avatar catalog SVG, by slug. */
export function avatarImageUrl(slug: string): string {
  return `/catalog/avatars/${slug}.svg`;
}
