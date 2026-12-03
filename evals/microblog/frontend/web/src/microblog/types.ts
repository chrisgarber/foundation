export interface Author {
  handle: string;
  displayName: string;
}
export interface Profile extends Author {
  followedByMe: boolean;
}
export interface Post {
  id: number;
  author: Author;
  body: string;
  replyTo: number | null;
  likeCount: number;
  likedByMe: boolean;
}
export interface Page {
  items: Post[];
  nextBefore: number | null;
}
export type Feed = { scope: "public" | "home" } | { repliesTo: number };
