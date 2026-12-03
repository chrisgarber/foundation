import { Button, Stack, TextInput, Textarea } from "@mantine/core";
import type { FieldProps, FormProps, SubmitProps } from "./formTypes";

export function Field({ field, label, readOnly }: FieldProps) {
  return <TextInput label={label} {...field} readOnly={readOnly} />;
}
export function BodyField({ field, label, disabled }: FieldProps) {
  return (
    <Textarea
      label={label}
      {...field}
      disabled={disabled}
      minRows={3}
      autosize
    />
  );
}
export function Submit({ children, disabled }: SubmitProps) {
  return (
    <Button
      type="submit"
      color="var(--app-action)"
      c="var(--app-on-action)"
      disabled={disabled}
    >
      {children}
    </Button>
  );
}
export function Form({ children, onSubmit }: FormProps) {
  return (
    <form onSubmit={onSubmit}>
      <Stack gap="sm">{children}</Stack>
    </form>
  );
}
