import { create } from "zustand";
import { persist } from "zustand/middleware";
import { safeJSONStorage } from "@/lib/utils/safe-storage";
import { addPost, removePost, type FeedPost } from "@/lib/feed/feed";

// The posts sellers make for Discover (drops and links to their own TikTok, Instagram or
// Facebook posts) and which feed items this person has hearted (ROADMAP.md §16 phase 7h).
// Everything is saved on this phone, like the rest of the prototype, so a post shows in
// Discover on the same device; one shared feed across phones comes with the backend.
// There are no counts anywhere: a heart is only for the person who tapped it.
type FeedState = {
  posts: FeedPost[];
  likedKeys: string[];
  hasHydrated: boolean;
  setHasHydrated: (value: boolean) => void;
  publish: (post: FeedPost, now: number) => void;
  remove: (id: string) => void;
  toggleLike: (key: string) => void;
};

export const useFeedStore = create<FeedState>()(
  persist(
    (set) => ({
      posts: [],
      likedKeys: [],
      hasHydrated: false,
      setHasHydrated: (value) => set({ hasHydrated: value }),
      publish: (post, now) => set((state) => ({ posts: addPost(state.posts, post, now) })),
      remove: (id) => set((state) => ({ posts: removePost(state.posts, id) })),
      toggleLike: (key) =>
        set((state) => ({
          likedKeys: state.likedKeys.includes(key)
            ? state.likedKeys.filter((k) => k !== key)
            : [...state.likedKeys, key],
        })),
    }),
    {
      name: "grapplive-feed",
      storage: safeJSONStorage,
      version: 1,
      partialize: (state) => ({ posts: state.posts, likedKeys: state.likedKeys }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);
