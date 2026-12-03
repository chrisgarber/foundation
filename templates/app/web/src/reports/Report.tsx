import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { errorCode, getJson } from "../api";
import type { Session } from "../session";
import { Card, Text } from "../ui";
import { ReportView } from "./ReportView";

function ReportQuery({ session }: { session: Session }) {
  const query = useQuery({
    queryKey: ["reports", "summary", session.subject],
    queryFn: async ({ signal }) =>
      getJson<{ project_count: number }>("/api/v1/reports/summary", {
        signal,
        cache: "no-store",
        headers: { Authorization: `Bearer ${await session.token()}` },
      }),
    gcTime: 0,
  });
  return (
    <ReportView
      count={query.data?.project_count}
      error={query.isError ? errorCode(query.error) : undefined}
      onRetry={() => void query.refetch()}
    />
  );
}

export function Report({ session }: { session: Session | null | undefined }) {
  const { t } = useTranslation();
  if (session?.subject) return <ReportQuery session={session} />;
  const message =
    session === undefined
      ? "signInUnavailable"
      : session === null
        ? "loadingSession"
        : "signInRequired";
  return (
    <Card>
      <Text>{t(message)}</Text>
    </Card>
  );
}
