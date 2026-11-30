import type { Meta, StoryObj } from "@storybook/react";
import type { ActivityRow, CommentRow } from "../lib/social";
import ActivityCard from "./ActivityCard";

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="450"><rect width="300" height="450" fill="#3a4a6b"/></svg>`;
const poster = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

const base: ActivityRow = {
  id: 1,
  user_id: "u1",
  type: "status",
  kind: "tv",
  external_id: 1,
  title: "Test Show",
  poster,
  status: "watching",
  rating: null,
  season: null,
  episode: null,
  episode_count: null,
  created_at: ago(5),
  updated_at: ago(5),
  profiles: { username: "alice" },
};

const comments: CommentRow[] = [
  { id: 1, activity_id: 1, user_id: "u2", author_name: "bob", body: "Great pick!", created_at: ago(2) },
];

const meta = {
  title: "Components/ActivityCard",
  component: ActivityCard,
  args: {
    activity: base,
    ownerName: "alice",
    likeCount: 0,
    liked: false,
    comments: [],
    canDeleteComment: () => false,
    onToggleLike: () => undefined,
    onAddComment: async () => undefined,
    onDeleteComment: () => undefined,
  },
} satisfies Meta<typeof ActivityCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const StartedWatching: Story = {};

export const Finished: Story = {
  args: { activity: { ...base, status: "completed" }, likeCount: 2, liked: true },
};

export const Rated: Story = {
  args: { activity: { ...base, type: "rating", status: null, rating: 9, kind: "anime", title: "Test Anime" } },
};

export const WatchedEpisodes: Story = {
  args: {
    activity: { ...base, type: "episodes", status: null, season: 1, episode: 5, episode_count: 3 },
    comments,
    canDeleteComment: () => true,
  },
};

export const YourOwnActivity: Story = {
  args: { ownerName: "You", activity: { ...base, user_id: "me", status: "planned" } },
};
