import { useTranslation } from "react-i18next";
import { useForm, useWatch } from "react-hook-form";
import { Action, Card, SearchField, Text } from "../ui";
import { Problem } from "../shared/Problem";
import type { ErrorCode } from "../api";
import type { Project } from "./queries";
import { ProjectTable } from "./ProjectTable";

interface Props {
  projects: Project[];
  loading: boolean;
  loadingMore: boolean;
  hasMore: boolean;
  error?: ErrorCode;
  onMore(): void;
  onRetry(): void;
}

function FilteredProjects({ projects }: { projects: Project[] }) {
  const { t, i18n } = useTranslation();
  const { register, control } = useForm({ defaultValues: { filter: "" } });
  const filter = useWatch({ control, name: "filter" })
    .trim()
    .toLocaleLowerCase(i18n.language);
  const rows = projects.filter((p) =>
    p.name.toLocaleLowerCase(i18n.language).includes(filter),
  );
  return (
    <>
      <SearchField label={t("filterProjects")} field={register("filter")} />
      {rows.length ? (
        <ProjectTable projects={rows} />
      ) : (
        <Text>{t("noMatches")}</Text>
      )}
    </>
  );
}

export function CatalogView(props: Props) {
  const { t } = useTranslation();
  return (
    <Card>
      {props.loading && <p role="status">{t("loading")}</p>}
      {props.projects.length > 0 && (
        <FilteredProjects projects={props.projects} />
      )}
      {!props.projects.length && !props.loading && !props.error && (
        <Text>{t("empty")}</Text>
      )}
      {props.error && <Problem code={props.error} onRetry={props.onRetry} />}
      {props.hasMore && !props.error && (
        <Action disabled={props.loadingMore} onClick={props.onMore}>
          {t(props.loadingMore ? "loadingMore" : "more")}
        </Action>
      )}
    </Card>
  );
}
