import type { UseFormRegisterReturn } from "react-hook-form";
import type { PropsWithChildren } from "react";
import {
  Button,
  Container,
  TextField,
  CssBaseline,
  Paper,
  Stack,
  ThemeProvider,
  Typography,
  createTheme,
} from "@mui/material";
import { colors } from "./theme/tokens";

const palette = (c: typeof colors.light) => ({
  background: { default: c.canvas, paper: c.surface },
  text: { primary: c.text },
  primary: { main: c.action, contrastText: c.onAction },
});
const theme = createTheme({
  colorSchemes: {
    light: { palette: palette(colors.light) },
    dark: { palette: palette(colors.dark) },
  },
  typography: { fontFamily: "system-ui, sans-serif" },
});
export function Layout({ children }: PropsWithChildren) {
  return (
    <ThemeProvider theme={theme} defaultMode="system">
      <CssBaseline />
      <Container component="main" maxWidth="sm" sx={{ py: 5 }}>
        <Stack spacing={3}>{children}</Stack>
      </Container>
    </ThemeProvider>
  );
}
export function Row({ children }: PropsWithChildren) {
  return (
    <Stack
      direction="row"
      useFlexGap
      flexWrap="wrap"
      alignItems="center"
      justifyContent="space-between"
      spacing={2}
    >
      {children}
    </Stack>
  );
}
export function Card({ children }: PropsWithChildren) {
  return (
    <Paper variant="outlined" sx={{ p: 3 }}>
      <Stack spacing={2}>{children}</Stack>
    </Paper>
  );
}
export function Title({ children }: PropsWithChildren) {
  return (
    <Typography component="h1" variant="h3">
      {children}
    </Typography>
  );
}
export function Action({
  children,
  onClick,
  disabled,
}: PropsWithChildren<{ onClick(): void; disabled?: boolean }>) {
  return (
    <Button disabled={disabled} variant="contained" onClick={onClick}>
      {children}
    </Button>
  );
}
export { Typography as Text } from "@mui/material";

export function SearchField({
  label,
  field,
}: {
  label: string;
  field: UseFormRegisterReturn;
}) {
  const { ref, ...input } = field;
  return (
    <TextField
      size="small"
      type="search"
      label={label}
      inputRef={ref}
      {...input}
    />
  );
}
