import { useRef, useState } from "react";
import { Loader2, Upload } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

/**
 * Uploads an image to the public `studio-assets` bucket and returns its URL.
 *
 * The panel previously only accepted a pasted URL for logos and favicons, which
 * meant an operator had to host the file somewhere else first. The bucket already
 * exists and is public, so upload is the shorter path.
 *
 * Path convention: <userId>/sites/<siteId>/branding/<timestamp>-<safe-name>.
 *
 * The leading user id is not cosmetic: the bucket's insert policy is
 * `(storage.foldername(name))[1] = auth.uid()`, so anything else is rejected by
 * RLS. Keeping the site id after it means one site's assets cannot overwrite
 * another's, and the timestamp means replacing a logo never serves a stale
 * cached image from the same URL.
 */

const MAX_BYTES = 2 * 1024 * 1024;
const ACCEPTED = ["image/png", "image/jpeg", "image/svg+xml", "image/webp", "image/x-icon"];

const safeName = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "asset";

export function useBrandingUpload(siteId: string) {
  const [uploading, setUploading] = useState(false);

  const upload = async (file: File): Promise<string | null> => {
    if (!ACCEPTED.includes(file.type)) {
      toast.error("Use a PNG, JPEG, SVG, WebP or ICO file.");
      return null;
    }
    if (file.size > MAX_BYTES) {
      toast.error("That image is larger than 2 MB. Please shrink it first.");
      return null;
    }

    setUploading(true);
    try {
      const { data: auth } = await supabase.auth.getUser();
      const userId = auth?.user?.id;
      if (!userId) throw new Error("You are signed out. Reload and sign in again.");

      const path = `${userId}/sites/${siteId}/branding/${Date.now()}-${safeName(file.name)}`;
      const { error } = await supabase.storage
        .from("studio-assets")
        .upload(path, file, { cacheControl: "31536000", upsert: false, contentType: file.type });
      if (error) throw error;

      const { data } = supabase.storage.from("studio-assets").getPublicUrl(path);
      if (!data?.publicUrl) throw new Error("Upload succeeded but no public URL was returned.");
      return data.publicUrl;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not upload that image.");
      return null;
    } finally {
      setUploading(false);
    }
  };

  return { upload, uploading };
}

/** A file-picker button that reports the uploaded URL. */
export const ImageUploadButton = ({
  siteId,
  label,
  onUploaded,
}: {
  siteId: string;
  label: string;
  onUploaded: (url: string) => void;
}) => {
  const input = useRef<HTMLInputElement>(null);
  const { upload, uploading } = useBrandingUpload(siteId);

  return (
    <>
      <input
        ref={input}
        type="file"
        accept={ACCEPTED.join(",")}
        className="hidden"
        onChange={async (event) => {
          const file = event.target.files?.[0];
          // Reset first so choosing the same file twice still fires a change.
          event.target.value = "";
          if (!file) return;
          const url = await upload(file);
          if (url) onUploaded(url);
        }}
      />
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={uploading}
        className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs text-foreground hover:bg-white/10 disabled:opacity-60"
      >
        {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
        {uploading ? "Uploading…" : label}
      </button>
    </>
  );
};
