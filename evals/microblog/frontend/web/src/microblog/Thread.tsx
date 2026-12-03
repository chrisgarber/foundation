import { Link, useNavigate, useParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Title } from "../ui";
import { errorCode } from "../api";
import { useSession } from "../session";
import { Problem } from "../shared/Problem";
import { myProfile, post } from "./resources";
import { FeedList } from "./FeedList";
import { Compose } from "./Compose";
import { PostItem } from "./PostItem";

function Thread({ id }: { id: number }) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const session = useSession();
  const root = useQuery(post(session, id));
  const viewer = useQuery(myProfile(session));
  if (root.isPending) return <p role="status">{t("micro.loading")}</p>;
  if (!root.data)
    return (
      <Problem
        code={errorCode(root.error)}
        onRetry={() => void root.refetch()}
      />
    );
  return (
    <>
      <Title>{t("micro.thread")}</Title>
      {root.data.replyTo !== null && (
        <Link to={"/thread/" + root.data.replyTo}>{t("micro.parent")}</Link>
      )}
      <PostItem value={root.data} onRemoved={() => navigate("/")} />
      {viewer.data && session && <Compose session={session} replyTo={id} />}
      <h2>{t("micro.replies")}</h2>
      <FeedList feed={{ repliesTo: id }} />
    </>
  );
}
export function ThreadPage() {
  const { id } = useParams();
  const { t } = useTranslation();
  const number = Number(id);
  return Number.isSafeInteger(number) && number > 0 ? (
    <Thread key={number} id={number} />
  ) : (
    <Title>{t("notFound")}</Title>
  );
}
