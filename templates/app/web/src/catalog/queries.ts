import { infiniteQueryOptions } from "@tanstack/react-query";
import { getJson } from "../api";

export interface Project {
  id: number;
  name: string;
}

const pageSize = 50;
export const projectsQuery = infiniteQueryOptions({
  queryKey: ["projects", "public"],
  initialPageParam: 0,
  queryFn: ({ pageParam, signal }) =>
    getJson<Project[]>(`/api/v1/projects?after=${pageParam}`, { signal }),
  getNextPageParam: (lastPage) =>
    lastPage.length === pageSize ? lastPage[lastPage.length - 1].id : undefined,
  staleTime: 30_000,
});
