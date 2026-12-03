# Exercise a retry with surviving rows

Start from the generated [catalog stories](../../../../web/src/catalog/CatalogView.stories.tsx). Construct a fixture with one previously loaded project and a failed next page. A useful interaction checks what a keyboard or pointer user can still do after the error.

```tsx
export const PageFailed: Story = {
  args: { projects: [{ id: 51, name: "Harbor" }], error: "unavailable",
          hasMore: true, onRetry: fn() },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByRole("cell", { name: "Harbor" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Retry" }));
    await expect(args.onRetry).toHaveBeenCalledTimes(1);
  },
};
```

Pin English in the story decorator if querying the English label. This story establishes the display contract. A separate connected test should fail the second network request, activate retry, verify the same cursor was requested and the old row survived. An inert callback cannot establish that a transport retry actually happened. [Storybook interaction tests](https://storybook.js.org/docs/writing-tests/interaction-testing)
