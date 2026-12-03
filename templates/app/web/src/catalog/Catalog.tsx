import { useInfiniteQuery } from "@tanstack/react-query";
import { errorCode } from "../api";
import { CatalogView } from "./CatalogView";
import { projectsQuery } from "./queries";

export function Catalog() {
  const query = useInfiniteQuery(projectsQuery);
  return (
    <CatalogView
      projects={query.data?.pages.flat() ?? []}
      loading={query.isPending}
      loadingMore={query.isFetchingNextPage}
      error={query.isError ? errorCode(query.error) : undefined}
      hasMore={query.hasNextPage}
      onMore={() => void query.fetchNextPage()}
      onRetry={() =>
        void (query.isFetchNextPageError
          ? query.fetchNextPage()
          : query.refetch())
      }
    />
  );
}
