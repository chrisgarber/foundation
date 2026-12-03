import { useTranslation } from "react-i18next";
import { Action } from "../ui";
import type { ErrorCode } from "../api";

export function Problem({
  code,
  onRetry,
}: {
  code: ErrorCode;
  onRetry?(): void;
}) {
  const { t } = useTranslation();
  const retryable = code === "unavailable" || code === "network_error";
  return (
    <>
      <p role="alert">{t(`errors.${code}`)}</p>
      {retryable && onRetry && <Action onClick={onRetry}>{t("retry")}</Action>}
    </>
  );
}
