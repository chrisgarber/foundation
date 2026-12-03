import { useParams } from "react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Title, Text, Action } from "../ui";
import { errorCode } from "../api";
import { useSession } from "../session";
import { Problem } from "../shared/Problem";
import {
  follow,
  myProfile,
  profile,
  profileKey,
  feedPrefix,
} from "./resources";

export function ProfilePage() {
  const { handle = "" } = useParams();
  const { t } = useTranslation();
  const session = useSession();
  const client = useQueryClient();
  const person = useQuery(profile(session, handle));
  const viewer = useQuery(myProfile(session));
  const update = useMutation({
    mutationFn: (next: boolean) => {
      if (!session?.subject) throw new Error("Missing session");
      return follow(session, handle, next);
    },
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: profileKey(handle) }),
        client.invalidateQueries({
          queryKey: [...feedPrefix, { scope: "home" }],
        }),
      ]),
  });
  if (person.isPending) return <p role="status">{t("micro.loading")}</p>;
  if (!person.data)
    return (
      <Problem
        code={errorCode(person.error)}
        onRetry={() => void person.refetch()}
      />
    );
  return (
    <>
      <Title>{person.data.displayName}</Title>
      <Text>@{person.data.handle}</Text>
      {viewer.data && viewer.data.handle !== handle && (
        <Action
          disabled={update.isPending}
          onClick={() => update.mutate(!person.data.followedByMe)}
        >
          {t(person.data.followedByMe ? "micro.unfollow" : "micro.follow")}
        </Action>
      )}
      {update.isError && <Problem code={errorCode(update.error)} />}
    </>
  );
}
