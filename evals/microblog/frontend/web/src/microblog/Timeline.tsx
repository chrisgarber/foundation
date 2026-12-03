import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Title } from "../ui";
import { errorCode } from "../api";
import { useSession } from "../session";
import { Problem } from "../shared/Problem";
import { myProfile } from "./resources";
import { FeedList } from "./FeedList";
import { Compose } from "./Compose";
import { GuestMessage } from "./Account";

export function Timeline({ scope }: { scope: "public" | "home" }) {
  const session = useSession();
  if (scope === "home" && !session?.subject) return <GuestMessage />;
  return <TimelineContent scope={scope} />;
}
function TimelineContent({ scope }: { scope: "public" | "home" }) {
  const { t } = useTranslation();
  const session = useSession();
  const viewer = useQuery(myProfile(session));
  return (
    <>
      <Title>{t(scope === "public" ? "micro.public" : "micro.home")}</Title>
      {session?.subject && viewer.data && <Compose session={session} />}
      {viewer.isError && (
        <Problem
          code={errorCode(viewer.error)}
          onRetry={() => void viewer.refetch()}
        />
      )}
      {viewer.data === null && <Link to="/account">{t("micro.register")}</Link>}
      {(scope === "public" || viewer.data) && <FeedList feed={{ scope }} />}
    </>
  );
}
