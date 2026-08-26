"use client";

import React from "react";

export default function PlaceholderFeature({ title, note }:{title:string,note?:string}){
  return (
    <div className="p-6">
      <h3 className="text-lg font-medium">{title}</h3>
      <p className="text-sm text-muted-foreground mt-2">{note ?? 'This feature is not implemented yet. We will add it when the backend APIs are available.'}</p>
    </div>
  );
}
