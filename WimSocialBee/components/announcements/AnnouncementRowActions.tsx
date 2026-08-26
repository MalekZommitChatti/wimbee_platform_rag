"use client";

import React from "react";

type Props = {
  id: string;
  isPublished: boolean;
  onSetPublished: (id: string, publish: boolean) => Promise<any>;
  onDelete: (id: string) => Promise<any>;
};

export default function AnnouncementRowActions({
  id,
  isPublished,
  onSetPublished,
  onDelete,
}: Props) {
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      <button
        type="button"
        onClick={() => onSetPublished(id, !isPublished)}
        className="inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-sm font-medium transition-colors hover:bg-muted"
      >
        <span
          aria-hidden
          className={`h-1.5 w-1.5 rounded-full ${
            isPublished ? "bg-emerald-500" : "bg-muted-foreground/40"
          }`}
        />
        {isPublished ? "Unpublish" : "Publish"}
      </button>

      <button
        type="button"
        onClick={() => {
          if (confirm("Delete this announcement? This can't be undone.")) {
            onDelete(id);
          }
        }}
        className="inline-flex items-center gap-1.5 rounded-md border border-transparent px-3 py-2 text-sm font-medium text-destructive transition-colors hover:border-destructive/30 hover:bg-destructive/10"
      >
        Delete
      </button>
    </div>
  );
}