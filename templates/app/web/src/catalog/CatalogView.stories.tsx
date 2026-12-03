import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { CatalogView } from "./CatalogView";

const meta = {
  title: "Catalog/Projects",
  component: CatalogView,
  args: {
    projects: [],
    loading: false,
    loadingMore: false,
    hasMore: false,
    onRetry: fn(),
    onMore: fn(),
  },
} satisfies Meta<typeof CatalogView>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Loading: Story = { args: { loading: true } };
export const Empty: Story = {};
export const ErrorState: Story = { args: { error: "unavailable" } };
export const Populated: Story = {
  args: {
    projects: [
      { id: 1, name: "Foundation" },
      { id: 2, name: "Harbor" },
    ],
    hasMore: true,
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole("searchbox"), "har");
    await expect(canvas.getByRole("cell", { name: "Harbor" })).toBeVisible();
    await expect(canvas.queryByText("Foundation")).not.toBeInTheDocument();
  },
};
