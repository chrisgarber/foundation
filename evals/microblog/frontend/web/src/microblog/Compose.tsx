import { BodyField, Form, Submit } from "./fields";
import { useRef } from "react";
import { useForm } from "react-hook-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { errorCode } from "../api";
import type { Session } from "../session";
import { Card } from "../ui";
import { Problem } from "../shared/Problem";
import { publish, feedPrefix } from "./resources";

export function Compose({
  session,
  replyTo = null,
}: {
  session: Session;
  replyTo?: number | null;
}) {
  const { t } = useTranslation();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<{ body: string }>();
  const client = useQueryClient();
  // Keep a request ID across ambiguous network failures. A changed payload is a new intent.
  const last = useRef<{ body: string; requestId: string } | undefined>(
    undefined,
  );
  const mutation = useMutation({
    mutationFn: ({ body }: { body: string }) => {
      if (last.current?.body !== body)
        last.current = { body, requestId: crypto.randomUUID() };
      return publish(session, { ...last.current, replyTo });
    },
    onSuccess: async () => {
      last.current = undefined;
      reset({ body: "" });
      await client.invalidateQueries({ queryKey: feedPrefix });
    },
  });
  return (
    <Card>
      <Form onSubmit={handleSubmit((value) => mutation.mutate(value))}>
        <BodyField
          label={t(replyTo === null ? "micro.writePost" : "micro.writeReply")}
          disabled={mutation.isPending}
          field={register("body", {
            validate: (value) =>
              value.trim().length > 0 && [...value.trim()].length <= 280,
          })}
        />
        <Submit disabled={mutation.isPending}>
          {t(replyTo === null ? "micro.publish" : "micro.reply")}
        </Submit>
        {errors.body && <p role="alert">{t("micro.invalidBody")}</p>}
        {mutation.isError && <Problem code={errorCode(mutation.error)} />}
      </Form>
    </Card>
  );
}
