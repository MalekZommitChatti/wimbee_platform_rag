"use client";

import React from "react";
import { useTheme } from "next-themes";

export default function AppearanceSettings() {
  const { theme, setTheme, resolvedTheme } = useTheme();

  const options = [
    { key: 'light', label: 'Light' },
    { key: 'dark', label: 'Dark' },
    { key: 'system', label: 'System' },
  ];

  const onSelect = (k: string) => setTheme(k);

  return (
    <div className="p-6">
      <h3 className="text-lg font-medium">Appearance</h3>
      <p className="text-sm text-muted-foreground mt-1">Choose theme preference for the application.</p>

      <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
        {options.map(o => (
          <button key={o.key} onClick={() => onSelect(o.key)} className={`rounded-lg border p-3 text-left ${resolvedTheme === o.key || theme === o.key ? 'border-primary bg-primary/5' : 'border-border bg-background'}`}>
            <div className="font-medium">{o.label}</div>
            <div className="text-xs text-muted-foreground mt-1">{o.key === 'system' ? 'Follow OS preference' : `${o.label} appearance`}</div>
          </button>
        ))}
      </div>

      <div className="mt-4 text-sm text-muted-foreground">Selected: {resolvedTheme || theme}</div>
    </div>
  );
}
