import type { Meta, StoryObj } from "@storybook/react";
import MediaCard from "./MediaCard";

// Affiche d'exemple générée en SVG (aucun appel réseau)
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="450"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3a4a6b"/><stop offset="1" stop-color="#ffd166"/></linearGradient></defs><rect width="300" height="450" fill="url(#g)"/></svg>`;
const poster = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;

const meta = {
  title: "Components/MediaCard",
  component: MediaCard,
  decorators: [
    (Story) => (
      <div style={{ width: 170 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof MediaCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: { item: { kind: "tv", id: 1, title: "Test Show", year: "2024", poster } },
};

export const NoPoster: Story = {
  args: { item: { kind: "anime", id: 2, title: "Anime without a poster", year: "2023", poster: null } },
};

export const WithNextEpisode: Story = {
  args: { item: { kind: "tv", id: 3, title: "Currently watching", year: "2022", poster }, subtitle: "Next: S2E4" },
};

export const WithRating: Story = {
  args: { item: { kind: "anime", id: 4, title: "Completed anime", year: "2021", poster }, subtitle: "★ 9/10" },
};

export const LongTitle: Story = {
  args: {
    item: {
      kind: "tv",
      id: 5,
      title: "A very long title that should wrap neatly instead of breaking the layout of the card",
      year: "2020",
      poster,
    },
  },
};
