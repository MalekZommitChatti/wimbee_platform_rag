"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Upload,
  Sparkles,
  Save,
  Loader2,
  User,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { uploadAvatar } from "../../actions/upload";
import { updateCurrentUserProfile } from "../../actions/user";

export default function ProfileSettings() {
  const { currentUser, updateProfile } = useAuth();

  const [name, setName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [imageUrl, setImageUrl] = useState("");

  useEffect(() => {
    if (!currentUser) return;

    setName(currentUser.name ?? "");
    setJobTitle(currentUser.jobTitle ?? "");
    setImageUrl(currentUser.avatar ?? "");
  }, [currentUser]);

  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const fileRef = useRef<HTMLInputElement | null>(null);
  const router = useRouter();

  const onPickFile = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    setMessage(null);

    const file = e.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setMessage({
        type: "error",
        text: "Please select a valid image file.",
      });
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setMessage({
        type: "error",
        text: "Image too large. Maximum size is 5MB.",
      });
      return;
    }

    try {
      setUploading(true);

      const formData = new FormData();
      formData.append("file", file);

      const res = await uploadAvatar(formData);

      if (res?.url) {
        setImageUrl(res.url);

        setMessage({
          type: "success",
          text: "Image uploaded. Click Save Changes to apply it.",
        });
      } else {
        setMessage({
          type: "error",
          text: "Upload failed. Please try again.",
        });
      }
    } catch (err) {
      console.error("Avatar upload failed:", err);

      setMessage({
        type: "error",
        text: "Upload failed. Please try again.",
      });
    } finally {
      setUploading(false);

      // Allow selecting the same file again
      if (fileRef.current) {
        fileRef.current.value = "";
      }
    }
  };

  const onCreateAvatar = async () => {
    setMessage(null);

    const seed = (currentUser?.id ?? "user").toString();

    const url = `https://api.dicebear.com/8.x/identicon/svg?seed=${encodeURIComponent(
      seed
    )}`;

    setImageUrl(url);

    setMessage({
      type: "success",
      text: "Avatar generated. Click Save Changes to apply it.",
    });
  };

  const onSave = async () => {
    setMessage(null);
    setSaving(true);

    try {
      const updates: {
        name?: string;
        jobTitle?: string;
        image?: string;
      } = {};

      // Only send fields that actually changed
      if (name !== (currentUser?.name ?? "")) {
        updates.name = name;
      }

      if (jobTitle !== (currentUser?.jobTitle ?? "")) {
        updates.jobTitle = jobTitle;
      }

      if (imageUrl !== (currentUser?.avatar ?? "")) {
        updates.image = imageUrl;
      }

      if (Object.keys(updates).length === 0) {
        setMessage({
          type: "success",
          text: "No changes to save.",
        });
        return;
      }

      const result = await updateCurrentUserProfile(updates);

      if (!result?.success || !result.user) {
        throw new Error("Failed to update profile");
      }

      // IMPORTANT:
      // Use the actual values returned by Supabase.
      updateProfile({
        name: result.user.name,
        jobTitle: result.user.jobTitle,
        avatar: result.user.avatar,
      });

      // Also synchronize local component state
      setName(result.user.name);
      setJobTitle(result.user.jobTitle);
      setImageUrl(result.user.avatar);

      setMessage({
        type: "success",
        text: "Profile saved successfully.",
      });

      router.refresh();
    } catch (err) {
      console.error("Profile save failed:", err);

      setMessage({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Failed to save profile. Please try again.",
      });
    } finally {
      setSaving(false);
    }
  };

  const isBusy = saving || uploading;

  return (
    <section className="space-y-8">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-foreground">
          Profile
        </h2>

        <p className="mt-1 text-sm text-muted-foreground">
          Manage your personal information and profile picture.
        </p>
      </div>

      {/* Profile content */}
      <div className="grid grid-cols-1 xl:grid-cols-[280px_1fr] gap-10">
        {/* Avatar */}
        <div className="flex flex-col items-center">
          <div className="relative">
            <div className="h-36 w-36 overflow-hidden rounded-full border-4 border-background bg-muted shadow-md ring-1 ring-border">
              {imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={imageUrl}
                  alt="Profile avatar"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center">
                  <User className="h-16 w-16 text-muted-foreground" />
                </div>
              )}
            </div>

            {uploading && (
              <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50">
                <Loader2 className="h-7 w-7 animate-spin text-white" />
              </div>
            )}
          </div>

          <div className="mt-5 flex w-full flex-col items-center gap-2 sm:flex-row sm:justify-center xl:flex-col">
            {/* Upload */}
            <label
              className={`
                inline-flex h-11 cursor-pointer items-center justify-center
                gap-2 rounded-lg border border-border
                bg-background px-4 text-sm font-medium
                text-foreground shadow-sm
                transition-all duration-200
                hover:bg-muted hover:shadow
                active:scale-[0.98]
                ${isBusy ? "pointer-events-none opacity-60" : ""}
              `}
            >
              {uploading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}

              {uploading ? "Uploading..." : "Upload Photo"}

              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                ref={fileRef}
                onChange={onPickFile}
                disabled={isBusy}
                className="hidden"
              />
            </label>

            {/* Create Avatar */}
            <button
              type="button"
              onClick={onCreateAvatar}
              disabled={isBusy}
              className="
                inline-flex h-11 items-center justify-center
                gap-2 rounded-lg border border-border
                bg-muted/50 px-4 text-sm font-medium
                text-foreground
                shadow-sm
                transition-all duration-200
                hover:bg-muted hover:shadow
                active:scale-[0.98]
                disabled:cursor-not-allowed disabled:opacity-50
              "
            >
              <Sparkles className="h-4 w-4" />
              Create Avatar
            </button>
          </div>

          <p className="mt-3 text-center text-xs leading-5 text-muted-foreground">
            JPG, PNG, WEBP or GIF.
            <br />
            Maximum file size: 5MB.
          </p>
        </div>

        {/* Form */}
        <div className="space-y-6">
          {/* Full name */}
          <div>
            <label
              htmlFor="profile-name"
              className="mb-2 block text-sm font-medium text-foreground"
            >
              Full Name
            </label>

            <input
              id="profile-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={isBusy}
              placeholder="Enter your full name"
              className="
                h-11 w-full rounded-lg border border-border
                bg-background px-4 text-sm text-foreground
                outline-none transition-all
                placeholder:text-muted-foreground
                hover:border-foreground/20
                focus:border-primary
                focus:ring-2 focus:ring-primary/20
                disabled:cursor-not-allowed disabled:opacity-60
              "
            />
          </div>

          {/* Job title */}
          <div>
            <label
              htmlFor="profile-job-title"
              className="mb-2 block text-sm font-medium text-foreground"
            >
              Job Title
            </label>

            <input
              id="profile-job-title"
              type="text"
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              disabled={isBusy}
              placeholder="e.g. Full-Stack Developer"
              className="
                h-11 w-full rounded-lg border border-border
                bg-background px-4 text-sm text-foreground
                outline-none transition-all
                placeholder:text-muted-foreground
                hover:border-foreground/20
                focus:border-primary
                focus:ring-2 focus:ring-primary/20
                disabled:cursor-not-allowed disabled:opacity-60
              "
            />
          </div>

          {/* Email */}
          <div>
            <label
              htmlFor="profile-email"
              className="mb-2 block text-sm font-medium text-foreground"
            >
              Email
            </label>

            <input
              id="profile-email"
              type="email"
              value={currentUser?.email ?? ""}
              readOnly
              className="
                h-11 w-full rounded-lg border border-border
                bg-muted/50 px-4 text-sm text-muted-foreground
                outline-none
              "
            />

            <p className="mt-2 text-xs text-muted-foreground">
              Your email address is managed by your authentication provider
              and cannot be changed here.
            </p>
          </div>

          {/* Feedback */}
          {message && (
            <div
              className={`
                flex items-start gap-3 rounded-lg border px-4 py-3 text-sm
                ${
                  message.type === "success"
                    ? "border-green-500/20 bg-green-500/10 text-green-700 dark:text-green-400"
                    : "border-red-500/20 bg-red-500/10 text-red-700 dark:text-red-400"
                }
              `}
            >
              {message.type === "success" ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              )}

              <span>{message.text}</span>
            </div>
          )}

          {/* Save */}
          <div className="flex justify-end border-t border-border pt-6">
            <button
              type="button"
              onClick={onSave}
              disabled={isBusy}
              className="
                inline-flex h-11 min-w-[150px] items-center
                justify-center gap-2 rounded-lg
                bg-primary px-6 text-sm font-semibold
                text-primary-foreground
                shadow-sm
                transition-all duration-200
                hover:opacity-90 hover:shadow-md
                active:scale-[0.98]
                disabled:cursor-not-allowed disabled:opacity-50
              "
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  Save Changes
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}