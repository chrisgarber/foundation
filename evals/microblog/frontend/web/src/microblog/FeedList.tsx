import { useInfiniteQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Action } from "../ui";
import { errorCode } from "../api";
import { Problem } from "../shared/Problem";
import { useSession } from "../session";
import { feedPages } from "./resources";
import { PostItem } from "./PostItem";
import type { Feed } from "./types";

export function FeedList({ feed }: { feed: Feed }) {
  const session = useSession();
  const query = useInfiniteQuery(feedPages(session, feed));
  const { t } = useTranslation();
  const posts = query.data?.pages.flatMap((page) => page.items);
  return (
    <>
      {query.isPending && <p role="status">{t("micro.loading")}</p>}
      {posts?.length === 0 && (
        <p>{t("repliesTo" in feed ? "micro.noReplies" : "micro.noPosts")}</p>
      )}
      {posts?.map((value) => (
        <PostItem key={value.id} value={value} />
      ))}
      {query.isError && (
        <Problem
          code={errorCode(query.error)}
          onRetry={() => {
            if (query.isFetchNextPageError) void query.fetchNextPage();
            else void query.refetch();
          }}
        />
      )}
      {query.hasNextPage && !query.isFetchNextPageError && (
        <Action
          disabled={query.isFetching}
          onClick={() => void query.fetchNextPage()}
        >
          {t("more")}
        </Action>
      )}
    </>
  );
}
