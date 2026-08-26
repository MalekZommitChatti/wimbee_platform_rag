"use client";

import React, { useState } from "react";
import { deleteAnnouncement } from "@/actions/announcement";
import { ConfirmationDialog } from "@/components/ui/Feedback";
import { useRouter } from "next/navigation";

type Props = {
  id: string;
};

export default function DeleteAnnouncementButton({ id }: Props) {
  const router = useRouter();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDelete = async () => {
    /*
     * Guard: ensure the announcement ID is valid and not undefined.
     * The server-side deleteAnnouncement() also validates, but we
     * prevent the call entirely on the client to avoid unnecessary
     * network round-trips.
     */
    if (!id || typeof id !== "string" || id.trim() === "") {
      setError("Invalid announcement ID. Please try again.");
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.set("id", id);
      await deleteAnnouncement(formData);

      /*
       * Success: close the modal.  The server action calls
       * revalidatePath, which triggers Next.js to re-render the
       * parent server component so the deleted card disappears.
       * router.refresh() is a belt-and-suspenders fallback.
       */
      setIsDialogOpen(false);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to delete announcement. Please try again."
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError(null);
          setIsDialogOpen(true);
        }}
        className="inline-flex items-center gap-1.5 rounded-md border border-transparent px-3 py-2 text-sm font-medium text-destructive transition-colors hover:border-destructive/30 hover:bg-destructive/10"
      >
        <svg
          aria-hidden
          viewBox="0 0 20 20"
          fill="none"
          className="h-4 w-4"
        >
          <path
            d="M4 6h12M8 6V4.5A1.5 1.5 0 0 1 9.5 3h1A1.5 1.5 0 0 1 12 4.5V6m2 0-.6 9.4a1.5 1.5 0 0 1-1.5 1.4H8.1a1.5 1.5 0 0 1-1.5-1.4L6 6"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        Delete
      </button>

      <ConfirmationDialog
        open={isDialogOpen}
        title="Delete announcement?"
        message="Are you sure you want to delete this announcement? This action cannot be undone."
        confirmLabel="Delete"
        cancelLabel="Cancel"
        isLoading={isLoading}
        error={error}
        onCancel={() => !isLoading && setIsDialogOpen(false)}
        onConfirm={handleDelete}
      />
    </>
  );
}
