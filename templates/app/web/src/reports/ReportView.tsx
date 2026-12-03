import { useTranslation } from "react-i18next";
import type { ErrorCode } from "../api";
import { Problem } from "../shared/Problem";
import { Card, Text } from "../ui";

interface Props {
  count?: number;
  error?: ErrorCode;
  onRetry(): void;
}
export function ReportView({ count, error, onRetry }: Props) {
  const { t } = useTranslation();
  if (error)
    return (
      <Card>
        <Problem code={error} onRetry={onRetry} />
      </Card>
    );
  return (
    <Card>
      {count === undefined ? (
        <p role="status">{t("loadingReport")}</p>
      ) : (
        <Text>{t("count", { count })}</Text>
      )}
    </Card>
  );
}
