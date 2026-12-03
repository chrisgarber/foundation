import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { PostView } from "./PostView";
import i18n from "../i18n";

const meta = {
  component: PostView,
  title: "Microblog/Post",
  args: {
    author: <a href="/people/lina">Lina (@lina)</a>,
    thread: <a href="/thread/17">Thread</a>,
    body: "Notes from a morning walk",
    count: 0,
    liked: false,
    pending: false,
  },
} satisfies Meta<typeof PostView>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Public: Story = {};
function Interactive() {
  const [liked, setLiked] = useState(false);
  return (
    <PostView
      {...meta.args}
      count={liked ? 1 : 0}
      liked={liked}
      onLike={() => setLiked(!liked)}
    />
  );
}
export const Reader: Story = {
  render: () => <Interactive />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: i18n.t("micro.like") }),
    );
    await expect(
      canvas.getByText(i18n.t("micro.likes", { count: 1 })),
    ).toBeVisible();
    await userEvent.click(
      canvas.getByRole("button", { name: i18n.t("micro.unlike") }),
    );
    await expect(
      canvas.getByText(i18n.t("micro.likes", { count: 0 })),
    ).toBeVisible();
  },
};
