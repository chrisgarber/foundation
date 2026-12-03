import { Button, Stack, TextField } from "@mui/material";
import type { FieldProps, FormProps, SubmitProps } from "./formTypes";

export function Field({
  field: { ref, ...field },
  label,
  readOnly,
}: FieldProps) {
  return (
    <TextField
      label={label}
      {...field}
      inputRef={ref}
      slotProps={{ input: { readOnly } }}
      size="small"
    />
  );
}
export function BodyField({
  field: { ref, ...field },
  label,
  disabled,
}: FieldProps) {
  return (
    <TextField
      label={label}
      {...field}
      inputRef={ref}
      disabled={disabled}
      multiline
      minRows={3}
    />
  );
}
export function Submit({ children, disabled }: SubmitProps) {
  return (
    <Button type="submit" variant="contained" disabled={disabled}>
      {children}
    </Button>
  );
}
export function Form({ children, onSubmit }: FormProps) {
  return (
    <Stack component="form" onSubmit={onSubmit} spacing={2}>
      {children}
    </Stack>
  );
}
