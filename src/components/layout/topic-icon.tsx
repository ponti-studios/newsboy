import type { ImgHTMLAttributes } from "react";

type TopicIconName =
  | "business"
  | "health"
  | "page-six"
  | "politics"
  | "punchline"
  | "reality"
  | "science"
  | "scramble"
  | "sports"
  | "technology"
  | "tmz"
  | "world";

const slugAliases: Readonly<Record<string, TopicIconName>> = {
  business: "business",
  health: "health",
  "page-six": "page-six",
  politics: "politics",
  punchline: "punchline",
  reality: "reality",
  science: "science",
  scramble: "scramble",
  sports: "sports",
  technology: "technology",
  tmz: "tmz",
  world: "world",
};

export const TOPIC_ICON_SLUGS = Object.keys(slugAliases);

type TopicIconProps = Omit<ImgHTMLAttributes<HTMLImageElement>, "alt" | "src"> & {
  slug: string;
};

export function TopicIcon({ slug, ...props }: TopicIconProps) {
  const iconName = slugAliases[slug];
  if (!iconName) return null;

  return (
    <img
      src={`/topic-icons/${iconName}.svg`}
      alt=""
      aria-hidden="true"
      decoding="async"
      {...props}
    />
  );
}
