import type { Preview } from "@storybook/react-vite";
import "../src/i18n";
import { Layout } from "../src/ui";

const preview: Preview = {
  decorators: [
    (Story) => (
      <Layout>
        <Story />
      </Layout>
    ),
  ],
};
export default preview;
