import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Action, Card, Row, Text } from "../ui";

interface Props {
  author: ReactNode;
  thread: ReactNode;
  body: string;
  count: number;
  liked: boolean;
  pending: boolean;
  onLike?: () => void;
  onDelete?: () => void;
}

export function PostView({
  author,
  thread,
  body,
  count,
  liked,
  pending,
  onLike,
  onDelete,
}: Props) {
  const { t } = useTranslation();
  return (
    <article>
      <Card>
        <Row>
          {author}
          {thread}
        </Row>
        <Text>{body}</Text>
        <Row>
          <Text>{t("micro.likes", { count })}</Text>
          {onLike && (
            <Action onClick={onLike} disabled={pending}>
              {t(liked ? "micro.unlike" : "micro.like")}
            </Action>
          )}
          {onDelete && (
            <Action onClick={onDelete} disabled={pending}>
              {t("micro.delete")}
            </Action>
          )}
        </Row>
      </Card>
    </article>
  );
}
