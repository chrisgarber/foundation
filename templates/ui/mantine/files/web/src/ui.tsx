import type { UseFormRegisterReturn } from "react-hook-form";
import type { PropsWithChildren } from "react";
import {
  Box,
  Button,
  Container,
  TextInput,
  Group,
  MantineProvider,
  Paper,
  Stack,
  Title as Heading,
  createTheme,
  type CSSVariablesResolver,
} from "@mantine/core";
import "@mantine/core/styles.css";
import { colors } from "./theme/tokens";

const variables = (c: typeof colors.light) => ({
  "--mantine-color-body": c.canvas,
  "--mantine-color-text": c.text,
  "--app-surface": c.surface,
  "--app-action": c.action,
  "--app-on-action": c.onAction,
});
const resolver: CSSVariablesResolver = () => ({
  variables: {},
  light: variables(colors.light),
  dark: variables(colors.dark),
});
const theme = createTheme({
  fontFamily: "system-ui, sans-serif",
  defaultRadius: "md",
});

export function Layout({ children }: PropsWithChildren) {
  return (
    <MantineProvider
      theme={theme}
      cssVariablesResolver={resolver}
      defaultColorScheme="auto"
    >
      <Box component="main">
        <Container size="sm" py="xl">
          <Stack gap="lg">{children}</Stack>
        </Container>
      </Box>
    </MantineProvider>
  );
}
export function Row({ children }: PropsWithChildren) {
  return <Group justify="space-between">{children}</Group>;
}
export function Card({ children }: PropsWithChildren) {
  return (
    <Paper p="lg" bg="var(--app-surface)" withBorder>
      <Stack>{children}</Stack>
    </Paper>
  );
}
export function Title({ children }: PropsWithChildren) {
  return <Heading order={1}>{children}</Heading>;
}
export function Action({
  children,
  onClick,
  disabled,
}: PropsWithChildren<{ onClick(): void; disabled?: boolean }>) {
  return (
    <Button
      disabled={disabled}
      color="var(--app-action)"
      c="var(--app-on-action)"
      onClick={onClick}
    >
      {children}
    </Button>
  );
}
export { Text } from "@mantine/core";

export function SearchField({
  label,
  field,
}: {
  label: string;
  field: UseFormRegisterReturn;
}) {
  return <TextInput type="search" label={label} {...field} />;
}
