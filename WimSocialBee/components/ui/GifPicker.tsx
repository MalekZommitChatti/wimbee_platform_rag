"use client";

import React, { useEffect, useState } from "react";

interface GifPickerProps {
  onSelect: (gifUrl: string) => void;
  onClose?: () => void;
}

export function GifPicker({ onSelect, onClose }: GifPickerProps) {
  const [query, setQuery] = useState<string>("trending");
  const [gifs, setGifs] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const apiKey = process.env.NEXT_PUBLIC_GIPHY_API_KEY;

  useEffect(() => {
    // initial load
    fetchGifs(query);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function fetchGifs(q: string) {
    if (!apiKey) {
      setError("GIF provider API key is not configured. Please set NEXT_PUBLIC_GIPHY_API_KEY.");
      setGifs([]);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const safeQuery = encodeURIComponent(q || "");
      let url: string;
      if (!q || q.toLowerCase() === "trending") {
        url = `https://api.giphy.com/v1/gifs/trending?api_key=${apiKey}&limit=24&rating=pg-13`;
      } else {
        url = `https://api.giphy.com/v1/gifs/search?api_key=${apiKey}&q=${safeQuery}&limit=24&rating=pg-13`;
      }

      const res = await fetch(url);
      if (!res.ok) throw new Error(`GIPHY API error: ${res.status}`);
      const data = await res.json();
      // GIPHY returns { data: [...] }
      const items = (data.data || []).map((r: any) => {
        const image = r.images?.fixed_width || r.images?.original || {};
        const gifUrl = image?.url || image?.mp4 || r.url;
        const preview = image?.url || r.url;
        return {
          id: r.id,
          url: gifUrl,
          preview,
        };
      });
      setGifs(items);
    } catch (err: any) {
      console.error("[GifPicker]", err);
      setError(err?.message || String(err));
      setGifs([]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-lg rounded-xl border border-border bg-card p-3 shadow-md">
      <div className="mb-2 flex items-center gap-2">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search GIFs"
          className="flex-1 rounded-lg border border-border bg-secondary/30 px-3 py-2 text-sm outline-none"
        />
        <button
          onClick={() => fetchGifs(query)}
          className="rounded-lg bg-accent px-3 py-2 text-sm font-medium text-accent-foreground"
        >
          Search
        </button>
        {onClose && (
          <button
            onClick={onClose}
            className="rounded-lg px-2 py-2 text-sm text-muted-foreground hover:bg-secondary"
            title="Close GIF picker"
          >
            Close
          </button>
        )}
      </div>

      {error && (
        <div className="mb-2 text-sm text-red-500">{error}</div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">Loading GIFs...</div>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          {gifs.length === 0 && (
            <div className="col-span-3 text-sm text-muted-foreground">No GIFs found.</div>
          )}
          {gifs.map((g) => (
            <button
              key={g.id}
              onClick={() => onSelect(g.url)}
              className="overflow-hidden rounded-md bg-secondary/10 p-0"
            >
              <img src={g.preview} alt="gif" className="h-24 w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
