import type { Meta, StoryObj } from "@storybook/react";
import type { Episode } from "../api";
import EpisodeList from "./EpisodeList";

const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toLocaleDateString("en-CA");

const seasons = (count: number, perSeason: number): Episode[] =>
  Array.from({ length: count }, (_, s) =>
    Array.from({ length: perSeason }, (_, e) => ({
      season: s + 1,
      number: e + 1,
      name: `Episode title ${s + 1}x${e + 1}`,
      airdate: day((s * perSeason + e) * 7 - 40),
      aired: (s * perSeason + e) * 7 - 40 <= 0,
    })),
  ).flat();

const meta = {
  title: "Components/EpisodeList",
  component: EpisodeList,
} satisfies Meta<typeof EpisodeList>;

export default meta;
type Story = StoryObj<typeof meta>;

// Sans connexion, la liste est en lecture seule (cases désactivées).
export const Series: Story = {
  args: {
    item: { kind: "tv", id: 1, title: "Test Show", year: "2024", poster: null },
    episodes: seasons(2, 6),
  },
};

export const Anime: Story = {
  args: {
    item: { kind: "anime", id: 2, title: "Test Anime", year: "2024", poster: null },
    episodes: Array.from({ length: 12 }, (_, i) => ({
      season: 1,
      number: i + 1,
      name: `Episode ${i + 1}`,
      airdate: "",
      aired: i < 8,
    })),
  },
};

export const NoEpisodes: Story = {
  args: {
    item: { kind: "tv", id: 3, title: "Not released yet", year: "2027", poster: null },
    episodes: [],
  },
};
