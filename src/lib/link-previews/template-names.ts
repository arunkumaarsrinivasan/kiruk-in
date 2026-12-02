// Template names and what each one uses. Plain data with no React or DOM code:
// the registry (templates.tsx) and the save endpoint both import it, the
// endpoint to validate a name and to know whether the site colour counts
// toward a page's saved hash.

export const TEMPLATE_USES = {
  plate: { theme: true, image: true, color: false },
  poster: { theme: false, image: false, color: true },
  inset: { theme: true, image: true, color: false },
} as const;

export type TemplateName = keyof typeof TEMPLATE_USES;

export const TEMPLATE_NAMES = Object.keys(TEMPLATE_USES) as TemplateName[];

export const DEFAULT_TEMPLATE: TemplateName = "plate";

export const isTemplateName = (name: unknown): name is TemplateName =>
  typeof name === "string" && Object.prototype.hasOwnProperty.call(TEMPLATE_USES, name);

/** An unknown or missing name falls back to the default. */
export const templateName = (name: unknown): TemplateName => (isTemplateName(name) ? name : DEFAULT_TEMPLATE);
