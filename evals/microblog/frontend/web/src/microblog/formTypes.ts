import type { ComponentProps, PropsWithChildren } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";

export type FormProps = PropsWithChildren<
  Pick<ComponentProps<"form">, "onSubmit">
>;
export type SubmitProps = PropsWithChildren<{ disabled: boolean }>;
export interface FieldProps {
  label: string;
  field: UseFormRegisterReturn;
  readOnly?: boolean;
  disabled?: boolean;
}
