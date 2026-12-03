import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { errorCode } from "../api";
import { useSession } from "../session";
import { Problem } from "../shared/Problem";
import { like, removePost, postKey, feedPrefix, myProfile } from "./resources";
import { PostView } from "./PostView";
import type { Post } from "./types";

export function PostItem({
  value,
  onRemoved,
}: {
  value: Post;
  onRemoved?: () => void;
}) {
  const session = useSession();
  const viewer = useQuery(myProfile(session));
  const { t } = useTranslation();
  const client = useQueryClient();
  const change = useMutation({
    mutationFn: (action: "like" | "delete") => {
      if (!session?.subject) throw new Error("Missing session");
      return action === "like"
        ? like(session, value.id, !value.likedByMe)
        : removePost(session, value.id);
    },
    onSuccess: async (_, action) => {
      if (action === "delete") onRemoved?.();
      await Promise.all([
        client.invalidateQueries({ queryKey: feedPrefix }),
        client.invalidateQueries({ queryKey: postKey(value.id) }),
      ]);
    },
  });
  return (
    <>
      <PostView
        body={value.body}
        count={value.likeCount}
        liked={value.likedByMe}
        pending={change.isPending}
        author={
          <Link to={"/people/" + value.author.handle}>
            {value.author.displayName} (@{value.author.handle})
          </Link>
        }
        thread={<Link to={"/thread/" + value.id}>{t("micro.thread")}</Link>}
        onLike={viewer.data ? () => change.mutate("like") : undefined}
        onDelete={
          viewer.data?.handle === value.author.handle
            ? () => change.mutate("delete")
            : undefined
        }
      />
      {change.isError && <Problem code={errorCode(change.error)} />}
    </>
  );
}
