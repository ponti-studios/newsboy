import type { Decorator, Meta, StoryObj } from "@storybook/react-vite";
import { cn } from "cn";
import { expect, userEvent, within } from "storybook/test";

import { setRefreshAvailable } from "../../.storybook/mocks/pwa-register-react";
import { PwaUpdatePrompt } from "../components/pwa-update-prompt";
import showcaseStyles from "./pwa-update-prompt-showcase.module.css";

const meta = { title: "Game/UpdatePrompt", parameters: { layout: "padded" } } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const READY_MESSAGE = "New version ready.";

/** Auroral light field so the frosted glass has something to blur. */
const withAuroraBackdrop: Decorator = (Story) => (
  <>
    <div className={showcaseStyles.backdrop} aria-hidden="true">
      <span className={cn(showcaseStyles.blob, showcaseStyles.blobPink)} />
      <span className={cn(showcaseStyles.blob, showcaseStyles.blobGold)} />
      <span className={cn(showcaseStyles.blob, showcaseStyles.blobPlum)} />
    </div>
    <Story />
  </>
);

function promptWithUpdateAvailable() {
  setRefreshAvailable(true);
  return <PwaUpdatePrompt />;
}

export const Available: Story = {
  render: promptWithUpdateAvailable,
  parameters: {
    docs: {
      description: {
        story:
          "Shown when the service worker has downloaded a new build and is waiting to activate. A small pink pill drops into the top corner: tapping Update applies it, and there is no dismiss. The message is read out to screen readers only.",
      },
    },
  },
};

export const AuroraShowcase: Story = {
  render: promptWithUpdateAvailable,
  decorators: [withAuroraBackdrop],
  parameters: {
    docs: {
      description: {
        story:
          "The same pill over a busy moving backdrop, to check it still stands out. In the app it sits beside the navbar button.",
      },
    },
  },
};

export const NoUpdateWaiting: Story = {
  render: () => {
    setRefreshAvailable(false);
    return <PwaUpdatePrompt />;
  },
  parameters: {
    docs: {
      description: {
        story:
          "With no staged worker, `needRefresh` is `false` and the component renders nothing — the pill only exists while an update is ready.",
      },
    },
  },
};

export const ApplyUpdate: Story = {
  render: promptWithUpdateAvailable,
  parameters: {
    docs: {
      description: {
        story:
          "“Update” calls `updateServiceWorker(true)`, which activates the waiting worker and reloads the app. In the sandbox the pill is dismissed to mirror the post-update state.",
      },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const banner = canvas.getByRole("status");
    await expect(banner).toHaveTextContent(READY_MESSAGE);

    await userEvent.click(canvas.getByRole("button", { name: "Update" }));

    await expect(canvas.queryByRole("status")).not.toBeInTheDocument();
  },
};
