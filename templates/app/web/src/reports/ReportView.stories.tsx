import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { ReportView } from "./ReportView";

const meta = {
  title: "Reports/Summary",
  component: ReportView,
  args: { onRetry: fn() },
} satisfies Meta<typeof ReportView>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Loading: Story = {};
export const Zero: Story = { args: { count: 0 } };
export const Denied: Story = { args: { error: "forbidden" } };
export const RetryUnavailable: Story = {
  args: { error: "unavailable" },
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByRole("alert")).toBeVisible();
    await userEvent.click(canvas.getByRole("button"));
    await expect(args.onRetry).toHaveBeenCalled();
  },
};
