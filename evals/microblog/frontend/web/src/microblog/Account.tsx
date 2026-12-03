import { Field, Form, Submit } from "./fields";
import { useForm } from "react-hook-form";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { Card, Title } from "../ui";
import { errorCode } from "../api";
import { useSession, type Session } from "../session";
import { Problem } from "../shared/Problem";
import {
  saveProfile,
  myProfile,
  myProfileKey,
  profileKey,
  feedPrefix,
} from "./resources";
import type { Author } from "./types";

function ProfileForm({
  session,
  value,
}: {
  session: Session;
  value: Author | null;
}) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Author>({
    defaultValues: value ?? { handle: "", displayName: "" },
  });
  const mutation = useMutation({
    mutationFn: (input: Author) => saveProfile(session, input),
    onSuccess: async (who) => {
      client.setQueryData(myProfileKey, who);
      await Promise.all([
        client.invalidateQueries({ queryKey: profileKey(who.handle) }),
        client.invalidateQueries({ queryKey: feedPrefix }),
        client.invalidateQueries({ queryKey: ["microblog", "post"] }),
      ]);
    },
  });
  return (
    <Card>
      <Form onSubmit={handleSubmit((input) => mutation.mutate(input))}>
        <Field
          label={t("micro.handle")}
          readOnly={Boolean(value)}
          field={register("handle", {
            pattern: /^[a-z0-9_]{3,24}$/,
            required: true,
          })}
        />
        <Field
          label={t("micro.displayName")}
          field={register("displayName", {
            validate: (name) =>
              name.trim().length > 0 && [...name.trim()].length <= 80,
          })}
        />
        <Submit disabled={mutation.isPending}>{t("micro.save")}</Submit>
        {errors.handle && <p role="alert">{t("micro.handleRules")}</p>}
        {errors.displayName && <p role="alert">{t("micro.nameRequired")}</p>}
        {mutation.isError && <Problem code={errorCode(mutation.error)} />}
        {mutation.isSuccess && <p role="status">{t("micro.saved")}</p>}
      </Form>
    </Card>
  );
}
export function GuestMessage() {
  const session = useSession();
  const { t } = useTranslation();
  if (session === null) return <p role="status">{t("loadingSession")}</p>;
  return <p>{t(session ? "micro.signIn" : "signInUnavailable")}</p>;
}
export function AccountPage() {
  const session = useSession();
  const me = useQuery(myProfile(session));
  const { t } = useTranslation();
  if (!session?.subject) return <GuestMessage />;
  if (me.isPending) return <p role="status">{t("micro.loading")}</p>;
  if (me.isError)
    return (
      <Problem code={errorCode(me.error)} onRetry={() => void me.refetch()} />
    );
  return (
    <>
      <Title>{t("micro.account")}</Title>
      <ProfileForm
        key={me.data?.handle ?? ""}
        session={session}
        value={me.data}
      />
      {me.data && (
        <Link to={"/people/" + me.data.handle}>{t("micro.viewProfile")}</Link>
      )}
    </>
  );
}
