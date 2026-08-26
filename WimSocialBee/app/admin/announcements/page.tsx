import React from "react";
import DeleteAnnouncementButton from "@/components/announcements/DeleteAnnouncementButton";
import { getCurrentUser } from "@/actions/user";
import {
  getAllAnnouncementsAdmin,
  createAnnouncement,
  updateAnnouncement,
  setAnnouncementPublished,
} from "@/actions/announcement";
import { getGroups } from "@/actions/group";
import AnnouncementCard from "@/components/announcements/AnnouncementCard";
import { PRIORITY_OPTIONS, getPriorityStyle } from "@/lib/announcement-theme";

// Tailwind's compiler only picks up class names it can see as literal
// strings in source, so the "peer-checked:" variants for each priority
// are spelled out in full here rather than built from interpolated pieces.
const PICKER_PEER_CLASSES: Record<string, string> = {
  normal:
    "peer-checked:border-transparent peer-checked:bg-slate-400/10 peer-checked:text-slate-500 dark:peer-checked:text-slate-300 peer-focus-visible:ring-2 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-slate-400",
  important:
    "peer-checked:border-transparent peer-checked:bg-amber-500/10 peer-checked:text-amber-600 dark:peer-checked:text-amber-400 peer-focus-visible:ring-2 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-amber-500",
  urgent:
    "peer-checked:border-transparent peer-checked:bg-red-500/10 peer-checked:text-red-600 dark:peer-checked:text-red-400 peer-focus-visible:ring-2 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-red-500",
};

function PriorityPicker({
  name,
  defaultValue = "normal",
}: {
  name: string;
  defaultValue?: string;
}) {
  return (
    <div className="flex gap-2">
      {PRIORITY_OPTIONS.map((option) => {
        const style = getPriorityStyle(option.value);
        return (
          <label key={option.value} className="cursor-pointer">
            <input
              type="radio"
              name={name}
              value={option.value}
              defaultChecked={defaultValue === option.value}
              className="peer sr-only"
            />
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground transition-all ${PICKER_PEER_CLASSES[option.value]}`}
            >
              <span
                aria-hidden
                className={`h-1.5 w-1.5 rounded-full ${style.bar}`}
              />
              {option.label}
            </span>
          </label>
        );
      })}
    </div>
  );
}

export default async function AdminAnnouncementsPage() {
  const currentUser = await getCurrentUser();

  /*
   * Admin protection
   */
  if (!currentUser || (currentUser.role || "").toLowerCase() !== "admin") {
    return (
      <div className="mx-auto max-w-4xl px-6 py-8">
        <h1 className="text-2xl font-semibold">403 - Forbidden</h1>
        <p className="mt-2 text-muted-foreground">
          You are not authorized to view this page.
        </p>
      </div>
    );
  }

  /*
   * Load announcements & groups
   */
  const [announcements, groups] = await Promise.all([
    getAllAnnouncementsAdmin({
      offset: 0,
      limit: 200,
    }),
    getGroups(),
  ]);

  const publishedCount = announcements.filter((a) => a.is_published).length;
  const draftCount = announcements.length - publishedCount;

  return (
    <div className="mx-auto max-w-7xl px-6 py-10">
      {/* Header */}
      <div className="mb-10 flex flex-col gap-6 border-b pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-2 font-mono text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Admin console
          </p>
          <h1 className="text-3xl font-semibold tracking-tight">
            Manage Announcements
          </h1>
          <p className="mt-1.5 text-muted-foreground">
            Create, edit, publish, and delete announcements.
          </p>
        </div>

        {/* Stats readout */}
        <dl className="flex gap-6 font-mono">
          <div>
            <dt className="text-[11px] uppercase tracking-wider text-muted-foreground">
              Total
            </dt>
            <dd className="text-2xl font-semibold tabular-nums">
              {announcements.length}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] uppercase tracking-wider text-muted-foreground">
              Live
            </dt>
            <dd className="text-2xl font-semibold tabular-nums text-emerald-500">
              {publishedCount}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] uppercase tracking-wider text-muted-foreground">
              Draft
            </dt>
            <dd className="text-2xl font-semibold tabular-nums text-muted-foreground">
              {draftCount}
            </dd>
          </div>
        </dl>
      </div>

      {/* ====================================================== */}
      {/* CREATE ANNOUNCEMENT */}
      {/* ====================================================== */}

      <section className="mb-10 rounded-xl border bg-card p-6 sm:p-8">
        <p className="mb-1 font-mono text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          New transmission
        </p>
        <h2 className="mb-6 text-lg font-semibold tracking-tight">
          Create Announcement
        </h2>

        <form action={createAnnouncement} className="grid gap-5">
          {/* Priority */}
          <div className="grid gap-2">
            <label className="text-sm font-medium">Priority</label>
            <PriorityPicker name="priority" defaultValue="normal" />
          </div>

          {/* Target Audience */}
          <div className="grid gap-2">
            <label className="text-sm font-medium">Target Audience</label>
            <div className="flex flex-col sm:flex-row gap-3">
              <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="radio"
                  name="target_audience"
                  value="everyone"
                  defaultChecked
                  className="rounded-full text-primary"
                />
                <span>Everyone (Company-wide)</span>
              </label>
              <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="radio"
                  name="target_audience"
                  value="groups"
                  className="rounded-full text-primary"
                />
                <span>Specific Groups</span>
              </label>
            </div>

            {groups.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2 p-3 rounded-xl bg-secondary/40 border border-border">
                <p className="w-full text-[11px] font-semibold text-muted-foreground">
                  Select Targeted Groups (if Specific Groups is chosen):
                </p>
                {groups.map((g) => (
                  <label
                    key={g.id}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-card border border-border text-xs cursor-pointer hover:bg-secondary"
                  >
                    <input
                      type="checkbox"
                      name="groupIds"
                      value={g.id}
                      className="rounded text-primary"
                    />
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: g.color || "#3b82f6" }}
                    />
                    <span>{g.name}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          {/* Title */}
          <div className="grid gap-2">
            <label htmlFor="create-title" className="text-sm font-medium">
              Title
            </label>
            <input
              id="create-title"
              name="title"
              type="text"
              placeholder="Announcement title"
              required
              className="w-full rounded-md border bg-background px-3 py-2.5 text-sm outline-none transition-shadow focus:ring-2 focus:ring-primary"
            />
          </div>

          {/* Content */}
          <div className="grid gap-2">
            <label htmlFor="create-content" className="text-sm font-medium">
              Content
            </label>
            <textarea
              id="create-content"
              name="content"
              placeholder="Write your announcement..."
              rows={5}
              className="w-full resize-y rounded-md border bg-background px-3 py-2.5 text-sm outline-none transition-shadow focus:ring-2 focus:ring-primary"
            />
          </div>

          {/* Submit */}
          <div>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-transform hover:opacity-90 active:scale-[0.98]"
            >
              <svg
                aria-hidden
                viewBox="0 0 20 20"
                fill="none"
                className="h-4 w-4"
              >
                <path
                  d="M2.5 10 17 3.5l-4 13.5-3.6-5.9L2.5 10Zm10.9 1.1L6.5 9.5"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              Broadcast Announcement
            </button>
          </div>
        </form>
      </section>

      {/* ====================================================== */}
      {/* EXISTING ANNOUNCEMENTS */}
      {/* ====================================================== */}

      <section>
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-semibold tracking-tight">
            Existing Announcements
          </h2>
          <span className="font-mono text-xs text-muted-foreground">
            {announcements.length} entr
            {announcements.length === 1 ? "y" : "ies"}
          </span>
        </div>

        {announcements.length === 0 ? (
          <div className="rounded-xl border border-dashed p-12 text-center">
            <p className="font-medium text-foreground">Nothing broadcast yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Create your first announcement above — it'll show up here.
            </p>
          </div>
        ) : (
          <div className="grid gap-5">
            {announcements.map((announcement, index) => (
              <div
                key={announcement.id}
                className="overflow-hidden rounded-xl border bg-card"
              >
                <div className="grid gap-0 lg:grid-cols-[minmax(0,1fr)_420px]">
                  {/* PREVIEW */}
                  <div className="border-b p-5 lg:border-b-0 lg:border-r">
                    <div className="mb-3 flex items-center gap-2">
                      <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                        {String(index + 1).padStart(3, "0")}
                      </span>
                      <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                        Preview
                      </h3>
                    </div>
                    <AnnouncementCard announcement={announcement} />
                  </div>

                  {/* MANAGEMENT */}
                  <div className="bg-muted/20 p-5">
                    <h3 className="mb-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                      Edit
                    </h3>

                    <form
                      action={updateAnnouncement}
                      className="grid gap-3"
                    >
                      <input type="hidden" name="id" value={announcement.id} />

                      <PriorityPicker
                        name="priority"
                        defaultValue={announcement.priority || "normal"}
                      />

                      <input
                        name="title"
                        type="text"
                        defaultValue={announcement.title}
                        placeholder="Title"
                        required
                        className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none transition-shadow focus:ring-2 focus:ring-primary"
                      />

                      <textarea
                        name="content"
                        defaultValue={announcement.content}
                        rows={4}
                        className="w-full resize-y rounded-md border bg-background px-3 py-2 text-sm outline-none transition-shadow focus:ring-2 focus:ring-primary"
                      />

                      <button
                        type="submit"
                        className="w-fit rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition-transform hover:opacity-90 active:scale-[0.98]"
                      >
                        Save Changes
                      </button>
                    </form>

                    <div className="mt-3 flex flex-wrap gap-2 border-t pt-3">
                      <form action={setAnnouncementPublished}>
                        <input type="hidden" name="id" value={announcement.id} />
                        <input
                          type="hidden"
                          name="publish"
                          value={announcement.is_published ? "false" : "true"}
                        />
                        <button
                          type="submit"
                          className="inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-sm font-medium transition-colors hover:bg-muted"
                        >
                          <span
                            aria-hidden
                            className={`h-1.5 w-1.5 rounded-full ${
                              announcement.is_published
                                ? "bg-emerald-500"
                                : "bg-muted-foreground/40"
                            }`}
                          />
                          {announcement.is_published ? "Unpublish" : "Publish"}
                        </button>
                      </form>

                      <DeleteAnnouncementButton id={announcement.id} />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}