"use client";

import React, { Suspense } from "react";

// This wrapper uses emoji-picker-react library if available. It keeps the integration minimal and
// provides a consistent onSelect(emoji) callback.

type EmojiPickerProps = {
  onSelect: (emoji: string) => void;
  onClose?: () => void;
};

// Lazy import inside component to avoid SSR issues
export function EmojiPicker({ onSelect, onClose }: EmojiPickerProps) {
  // dynamic import of emoji-picker-react
  const Picker = React.lazy(async () => {
    try {
      const mod = await import("emoji-picker-react");
      // Some versions export default component, some named; normalize
      const Component = (mod && (mod.default || mod)) as any;
      return { default: (props: any) => <Component {...props} /> } as any;
    } catch (err) {
      console.error("Failed to load emoji-picker-react", err);
      // Return a fallback component
      const Fallback = ({ onEmojiClick }: any) => (
        <div className="p-3 text-sm text-muted-foreground">Emoji picker is unavailable.</div>
      );
      return { default: Fallback } as any;
    }
  });

  const handleEmojiClick = (emojiData: any, e?: any) => {
    if (!emojiData) return;
    // emojiData might be string or object with emoji property
    const emoji = emojiData?.emoji || emojiData?.unified || String(emojiData);
    if (emoji) onSelect(emoji);
  };

  return (
    <div className="rounded-xl border border-border bg-card p-2 shadow-md">
      <Suspense fallback={<div className="text-sm text-muted-foreground p-6">Loading emojis...</div>}>
        {/* @ts-ignore */}
        <Picker
          onEmojiClick={(data: any, event: any) => handleEmojiClick(data, event)}
          disableAutoFocus
          native
        />
      </Suspense>
      {onClose && (
        <div className="mt-2 text-right">
          <button onClick={onClose} className="text-sm text-muted-foreground hover:text-foreground">Close</button>
        </div>
      )}
    </div>
  );
}
