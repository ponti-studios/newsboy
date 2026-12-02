import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { TopicIcon, TOPIC_ICON_SLUGS } from "./topic-icon";

describe("TopicIcon", () => {
  it("provides a cacheable SVG image for each Newsboy topic", () => {
    expect(TOPIC_ICON_SLUGS).toHaveLength(10);
    for (const slug of TOPIC_ICON_SLUGS) {
      expect(renderToStaticMarkup(createElement(TopicIcon, { slug }))).toContain(
        `src="/topic-icons/${slug}.svg"`,
      );
    }
  });

  it("marks topic icons as decorative images", () => {
    const markup = renderToStaticMarkup(createElement(TopicIcon, { slug: "sports" }));
    expect(markup).toContain('alt=""');
    expect(markup).toContain('aria-hidden="true"');
  });

  it("omits icons for unknown topics", () => {
    expect(renderToStaticMarkup(createElement(TopicIcon, { slug: "unknown" }))).toBe("");
  });
});
