"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { IconArrowLeft, IconPhoto, IconTrash } from "@tabler/icons-react";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { useCurrentSellerId, useCurrentSellerName } from "@/lib/hooks/useCurrentSellerId";
import { useNow } from "@/lib/hooks/useNow";
import { useCatalogStore } from "@/lib/store/useCatalogStore";
import { useFeedStore } from "@/lib/store/useFeedStore";
import { getSellerById } from "@/lib/mock-data/sellers";
import { MAX_IMAGE_BYTES, compressImageFile } from "@/lib/utils/image-upload";
import { parsePostLink } from "@/lib/feed/links";
import { platformInfo } from "@/lib/feed/platforms";
import { postedLabel, timeLeftLabel } from "@/lib/feed/time";
import { DROP_LIFETIME_MS, MAX_CAPTION, MAX_TAGGED_PRODUCTS, type FeedPost } from "@/lib/feed/feed";

// A seller's way to post to Discover (ROADMAP.md §16 phase 7h): a "drop" (a photo that stays
// for 24 hours) or a link to one of their own TikTok, Instagram or Facebook posts tied to the
// products it shows. Photos are shrunk before they are saved; videos are never uploaded.
type Mode = "drop" | "link";

function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

const field =
  "w-full rounded-xl border border-gl-border-strong bg-white px-3.5 py-3 text-base text-gl-text outline-none transition-colors placeholder:text-gl-text-muted focus:border-gl-brand focus:ring-2 focus:ring-gl-brand-soft-bg field-bare";

function PhotoPicker({ value, onChange, label, optional }: { value: string | null; onChange: (v: string | null) => void; label: string; optional?: boolean }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > MAX_IMAGE_BYTES) {
      setError("That photo is too large. Try a smaller one.");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      onChange(await compressImageFile(file, { maxDimension: 720, quality: 0.7 }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="mb-1.5 text-sm font-semibold text-gl-text">
        {label}
        {optional ? <span className="font-normal text-gl-text-secondary"> (optional)</span> : null}
      </div>
      <input ref={inputRef} type="file" accept="image/*" onChange={pick} className="hidden" />
      {value ? (
        <div className="relative overflow-hidden rounded-xl border border-gl-border">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value} alt="Your photo" className="aspect-square w-full object-cover" />
          <button
            type="button"
            onClick={() => onChange(null)}
            className="absolute right-2 top-2 flex h-10 items-center gap-1.5 rounded-lg bg-white/95 px-3 text-sm font-semibold text-gl-text"
          >
            <IconTrash size={16} aria-hidden="true" />
            Remove
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          className="flex h-32 w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-gl-border-strong bg-gl-bg-muted text-sm text-gl-text-secondary active:bg-gl-border"
        >
          <IconPhoto size={26} aria-hidden="true" />
          {busy ? "Getting your photo ready…" : "Add a photo"}
        </button>
      )}
      {error ? (
        <p role="alert" className="mt-1.5 text-xs text-gl-red">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export default function PostToFeedPage() {
  const { isChecking } = useRequireAuth("sell");
  const router = useRouter();
  const now = useNow();
  const sellerId = useCurrentSellerId();
  const identityName = useCurrentSellerName();
  const sellerName = identityName ?? getSellerById(sellerId)?.name ?? "My shop";

  const products = useCatalogStore((s) => s.products);
  const myProducts = products.filter((p) => p.sellerId === sellerId && p.status === "live");
  const allPosts = useFeedStore((s) => s.posts);
  const myPosts = allPosts.filter((p) => p.sellerId === sellerId);
  const publish = useFeedStore((s) => s.publish);
  const remove = useFeedStore((s) => s.remove);

  const [mode, setMode] = useState<Mode>("drop");
  const [caption, setCaption] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [dropProduct, setDropProduct] = useState("");
  const [linkText, setLinkText] = useState("");
  const [tagged, setTagged] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const parsed = linkText.trim() ? parsePostLink(linkText) : null;
  const canPost = mode === "drop" ? photo !== null : parsed?.ok === true;

  const reset = () => {
    setCaption("");
    setPhoto(null);
    setDropProduct("");
    setLinkText("");
    setTagged([]);
  };

  const submit = () => {
    if (!canPost) return;
    const at = Date.now();
    const base = { id: newId(), sellerId, sellerName, createdAt: at, caption: caption.trim() };
    let post: FeedPost;
    if (mode === "drop" && photo) {
      post = { ...base, kind: "drop", image: photo, productId: dropProduct || undefined };
    } else if (mode === "link" && parsed?.ok) {
      post = { ...base, kind: "link", platform: parsed.platform, url: parsed.url, productIds: tagged, cover: photo ?? undefined };
    } else {
      return;
    }
    publish(post, at);
    setMessage(
      post.kind === "drop"
        ? "Your drop is live in Discover for 24 hours."
        : "Your post is in Discover."
    );
    reset();
  };

  const toggleTag = (id: string) =>
    setTagged((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : cur.length >= MAX_TAGGED_PRODUCTS ? cur : [...cur, id]));

  if (isChecking) return null;

  return (
    <div className="min-h-dvh bg-white px-4 pb-10 pt-4">
      <div className="mb-5 flex items-center gap-2">
        <button
          type="button"
          onClick={() => router.back()}
          aria-label="Back"
          className="flex h-11 w-11 items-center justify-center rounded-full active:bg-gl-bg-muted"
        >
          <IconArrowLeft size={22} aria-hidden="true" />
        </button>
        <h1 className="text-lg font-extrabold tracking-tight text-gl-text">Post to Discover</h1>
      </div>

      <div role="tablist" aria-label="What to post" className="flex gap-1 rounded-xl bg-gl-bg-muted p-1">
        {(["drop", "link"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => {
              setMode(m);
              setMessage(null);
            }}
            className={`h-11 flex-1 rounded-lg text-sm font-semibold transition-colors ${
              mode === m ? "bg-white text-gl-text shadow-sm" : "text-gl-text-secondary"
            }`}
          >
            {m === "drop" ? "Drop · 24 hours" : "Link to a post"}
          </button>
        ))}
      </div>
      <p className="mt-3 text-sm text-gl-text-secondary">
        {mode === "drop"
          ? "A photo with a short line and a product. It stays in Discover for 24 hours."
          : "Paste a link to your TikTok, Instagram or Facebook post and tie it to what it shows. Buyers watch it on that app and shop here."}
      </p>

      <div className="mt-5 space-y-5">
        {mode === "link" ? (
          <div>
            <label htmlFor="post-link" className="mb-1.5 block text-sm font-semibold text-gl-text">
              Link
            </label>
            <input
              id="post-link"
              type="url"
              inputMode="url"
              autoComplete="off"
              placeholder="tiktok.com/@yourshop/video/…"
              value={linkText}
              onChange={(e) => setLinkText(e.target.value)}
              aria-invalid={parsed && !parsed.ok ? true : undefined}
              aria-describedby="post-link-help"
              className={field}
            />
            <p id="post-link-help" role={parsed && !parsed.ok ? "alert" : undefined} className={`mt-1.5 text-xs ${parsed && !parsed.ok ? "text-gl-red" : "text-gl-text-secondary"}`}>
              {parsed?.ok ? `${platformInfo[parsed.platform].label} link` : parsed ? parsed.reason : "TikTok, Instagram or Facebook"}
            </p>
          </div>
        ) : null}

        <PhotoPicker
          value={photo}
          onChange={setPhoto}
          label={mode === "drop" ? "Photo" : "Cover photo"}
          optional={mode === "link"}
        />

        <div>
          <label htmlFor="post-caption" className="mb-1.5 block text-sm font-semibold text-gl-text">
            Caption <span className="font-normal text-gl-text-secondary">(optional)</span>
          </label>
          <textarea
            id="post-caption"
            rows={2}
            maxLength={MAX_CAPTION}
            placeholder={mode === "drop" ? "Restocked today, just 5 left" : "Three ways to style this dress"}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            className={`${field} resize-none`}
          />
          <div className="mt-1 text-right text-xs text-gl-text-secondary">
            {caption.length}/{MAX_CAPTION}
          </div>
        </div>

        {mode === "drop" ? (
          <div>
            <label htmlFor="drop-product" className="mb-1.5 block text-sm font-semibold text-gl-text">
              Product <span className="font-normal text-gl-text-secondary">(optional)</span>
            </label>
            <select id="drop-product" value={dropProduct} onChange={(e) => setDropProduct(e.target.value)} className={field}>
              <option value="">No product, link to my shop</option>
              {myProducts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · GHS {p.priceGHS}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <fieldset>
            <legend className="mb-1.5 text-sm font-semibold text-gl-text">
              Products in this post <span className="font-normal text-gl-text-secondary">(up to {MAX_TAGGED_PRODUCTS})</span>
            </legend>
            {myProducts.length === 0 ? (
              <p className="text-sm text-gl-text-secondary">Add a product first, then you can tie it to a post.</p>
            ) : (
              <div className="space-y-2">
                {myProducts.map((p) => {
                  const on = tagged.includes(p.id);
                  const full = !on && tagged.length >= MAX_TAGGED_PRODUCTS;
                  return (
                    <label
                      key={p.id}
                      className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 text-sm ${
                        on ? "border-gl-brand bg-gl-brand-soft-bg" : "border-gl-border"
                      } ${full ? "opacity-50" : ""}`}
                    >
                      <input type="checkbox" checked={on} disabled={full} onChange={() => toggleTag(p.id)} className="h-5 w-5 accent-[#D23F1B]" />
                      <span className="flex-1 text-gl-text">{p.name}</span>
                      <span className="text-gl-text-secondary">GHS {p.priceGHS}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </fieldset>
        )}

        <div>
          <button
            type="button"
            onClick={submit}
            disabled={!canPost}
            className="h-14 w-full rounded-xl bg-gl-brand text-base font-bold text-white transition-transform active:scale-[0.98] disabled:opacity-40 disabled:active:scale-100"
          >
            {mode === "drop" ? "Post drop" : "Post link"}
          </button>
          {message ? (
            <p role="status" className="mt-2 text-sm font-semibold text-gl-green">
              {message}
            </p>
          ) : null}
        </div>
      </div>

      <section className="mt-9">
        <h2 className="text-base font-extrabold text-gl-text">Your posts</h2>
        {myPosts.length === 0 ? (
          <p className="mt-2 text-sm text-gl-text-secondary">Nothing posted yet.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {myPosts.map((p) => {
              const drop = p.kind === "drop";
              const expiresAt = drop ? p.createdAt + DROP_LIFETIME_MS : 0;
              const expired = drop && now >= expiresAt;
              return (
                <li key={p.id} className="flex items-center gap-3 rounded-xl border border-gl-border p-2.5">
                  {drop || p.cover ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={drop ? p.image : (p.cover as string)} alt="" className="h-14 w-14 shrink-0 rounded-lg object-cover" />
                  ) : (
                    <div className="h-14 w-14 shrink-0 rounded-lg gl-shimmer" aria-hidden="true" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-gl-text">
                      {p.caption || (drop ? "Drop" : `${platformInfo[p.platform].label} post`)}
                    </div>
                    <div className="text-xs text-gl-text-secondary">
                      {drop ? `Drop · ${expired ? "Ended" : timeLeftLabel(expiresAt - now)}` : `${platformInfo[p.platform].label} link`} ·{" "}
                      {postedLabel(p.createdAt, now)}
                    </div>
                  </div>
                  {confirmDelete === p.id ? (
                    <div className="flex shrink-0 gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          remove(p.id);
                          setConfirmDelete(null);
                        }}
                        className="h-10 rounded-lg bg-gl-red px-3 text-sm font-bold text-white"
                      >
                        Delete
                      </button>
                      <button type="button" onClick={() => setConfirmDelete(null)} className="h-10 rounded-lg border border-gl-border-strong px-3 text-sm font-semibold text-gl-text">
                        Keep
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(p.id)}
                      aria-label="Delete post"
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-gl-text-secondary active:bg-gl-bg-muted"
                    >
                      <IconTrash size={20} aria-hidden="true" />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
