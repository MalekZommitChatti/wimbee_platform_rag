"use client";

import React from "react";
import Link from "next/link";

// ─── Types ────────────────────────────────────────────────────────────────────

export type HashtagContext = "post" | "prompt";

interface HashtagTextProps {
    /** The raw text that may contain @mentions and #hashtags */
    text: string;
    /**
     * Controls which URL the hashtag links to:
     *  - "post"   → /hashtags/{tag}
     *  - "prompt" → /prompts/hashtags/{tag}
     */
    hashtagContext?: HashtagContext;
    className?: string;
}

// ─── Regex ────────────────────────────────────────────────────────────────────

/**
 * Structured mention: @[Display Name](user:uuid) or @[Display Name](id:uuid)
 */
const STRUCTURED_MENTION_RE = /@\[([^\]]+)\]\((?:user:|id:)([^)]+)\)/g;

/**
 * Plain mention fallback: @Word or @Multi Word (stops at punctuation).
 * Captured as group 2 after an optional whitespace/start-of-string guard.
 */
const PLAIN_MENTION_RE =
    /(^|\s)(@[A-Za-z0-9][A-Za-z0-9._-]*(?:\s+[A-Za-z0-9][A-Za-z0-9._-]*)*)/g;

/**
 * Hashtag: #Letter followed by letters/digits/underscores.
 * Must start with a letter so #123 is not matched.
 * Stops at any punctuation, whitespace, or end of string.
 */
const HASHTAG_RE = /#([a-zA-Z][a-zA-Z0-9_]*)/g;

// ─── Token types ──────────────────────────────────────────────────────────────

type StructuredMentionToken = {
    kind: "structured-mention";
    start: number;
    end: number;
    displayName: string;
    userId?: string;
};

type HashtagToken = {
    kind: "hashtag";
    start: number;
    end: number;
    tag: string; // original-case tag (without #)
};

type Token = StructuredMentionToken | HashtagToken;

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Build href for a hashtag depending on context */
function hashtagHref(tag: string, context: HashtagContext): string {
    const encoded = encodeURIComponent(tag);
    return context === "prompt"
        ? `/prompts/hashtags/${encoded}`
        : `/hashtags/${encoded}`;
}

/**
 * Collect all tokens (structured mentions + hashtags) from `text`,
 * sorted by their start position so we can do a single left-to-right walk.
 *
 * Overlapping tokens are skipped (first one wins).
 */
function collectTokens(text: string): Token[] {
    const tokens: Token[] = [];

    let m: RegExpExecArray | null;

    // --- structured mentions ---
    STRUCTURED_MENTION_RE.lastIndex = 0;
    while ((m = STRUCTURED_MENTION_RE.exec(text)) !== null) {
        tokens.push({
            kind: "structured-mention",
            start: m.index,
            end: m.index + m[0].length,
            displayName: m[1],
            userId: m[2],
        });
    }

    // --- hashtags ---
    HASHTAG_RE.lastIndex = 0;
    while ((m = HASHTAG_RE.exec(text)) !== null) {
        tokens.push({
            kind: "hashtag",
            start: m.index,
            end: m.index + m[0].length,
            tag: m[1],
        });
    }

    // Sort by start position; remove overlaps (first-wins)
    tokens.sort((a, b) => a.start - b.start);
    const deduped: Token[] = [];
    let cursor = 0;
    for (const tok of tokens) {
        if (tok.start >= cursor) {
            deduped.push(tok);
            cursor = tok.end;
        }
    }
    return deduped;
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function MentionBadge({
    children,
    userId,
}: {
    children: React.ReactNode;
    userId?: string;
}) {
    if (userId) {
        return (
            <Link
                href={`/profile/${encodeURIComponent(userId)}`}
                onClick={(e) => e.stopPropagation()}
                className="inline-flex items-center rounded-full bg-blue-500/10 px-2 py-0.5 font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-500/20 hover:text-blue-700 dark:hover:text-blue-300 transition-colors cursor-pointer"
                data-interactive="true"
            >
                {children}
            </Link>
        );
    }
    return (
        <span className="inline-flex items-center rounded-full bg-blue-500/10 px-2 py-0.5 font-semibold text-blue-600 dark:text-blue-400">
            {children}
        </span>
    );
}

function HashtagBadge({
    tag,
    context,
}: {
    tag: string;
    context: HashtagContext;
}) {
    return (
        <Link
            href={hashtagHref(tag, context)}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center rounded-full bg-violet-500/10 px-1.5 py-0.5 text-[0.85em] font-semibold text-violet-600 dark:text-violet-400 transition-colors hover:bg-violet-500/20 hover:text-violet-700 dark:hover:text-violet-300 cursor-pointer"
            data-interactive="true"
        >
            #{tag}
        </Link>
    );
}

// ─── Main component ───────────────────────────────────────────────────────────

/**
 * Renders rich text that may contain:
 *   - Structured @mentions: @[Name](user:uuid)
 *   - #Hashtags
 *   - Plain text (preserved as-is, including emojis, GIF captions, etc.)
 *
 * When no structured mentions are found the component falls back to rendering
 * plain @mention style (legacy support).
 */
export function HashtagText({
    text,
    hashtagContext = "post",
    className = "",
}: HashtagTextProps) {
    if (!text) return null;

    const tokens = collectTokens(text);

    // ── Case A: structured mentions or hashtags found ───────────────────────
    if (tokens.length > 0) {
        const elements: React.ReactNode[] = [];
        let pos = 0;

        for (const tok of tokens) {
            // Plain text before this token
            if (tok.start > pos) {
                elements.push(
                    <React.Fragment key={`txt-${pos}`}>
                        {text.slice(pos, tok.start)}
                    </React.Fragment>
                );
            }

            if (tok.kind === "structured-mention") {
                elements.push(
                    <MentionBadge key={`m-${tok.start}`} userId={tok.userId}>
                        @{tok.displayName}
                    </MentionBadge>
                );
            } else {
                elements.push(
                    <HashtagBadge
                        key={`h-${tok.start}`}
                        tag={tok.tag}
                        context={hashtagContext}
                    />
                );
            }

            pos = tok.end;
        }

        // Remaining text
        if (pos < text.length) {
            elements.push(
                <React.Fragment key={`txt-${pos}`}>
                    {text.slice(pos)}
                </React.Fragment>
            );
        }

        return <span className={className}>{elements}</span>;
    }

    // ── Case B: no structured mentions/hashtags — legacy plain @mention render
    return (
        <span className={className}>
            {renderPlainMentions(text, hashtagContext)}
        </span>
    );
}

// ─── Legacy plain-mention renderer (with hashtag support) ────────────────────

/**
 * Fallback for older text that uses @Name style mentions.
 * Also highlights hashtags in this pass.
 */
function renderPlainMentions(
    text: string,
    context: HashtagContext
): React.ReactNode[] {
    type PlainToken =
        | { kind: "plain-mention"; start: number; end: number; raw: string }
        | { kind: "hashtag"; start: number; end: number; tag: string };

    const tokens: PlainToken[] = [];

    let m: RegExpExecArray | null;

    PLAIN_MENTION_RE.lastIndex = 0;
    while ((m = PLAIN_MENTION_RE.exec(text)) !== null) {
        const mentionStart = m.index + m[1].length;
        tokens.push({
            kind: "plain-mention",
            start: mentionStart,
            end: mentionStart + m[2].length,
            raw: m[2],
        });
    }

    HASHTAG_RE.lastIndex = 0;
    while ((m = HASHTAG_RE.exec(text)) !== null) {
        tokens.push({
            kind: "hashtag",
            start: m.index,
            end: m.index + m[0].length,
            tag: m[1],
        });
    }

    tokens.sort((a, b) => a.start - b.start);
    // Deduplicate overlaps
    const deduped: PlainToken[] = [];
    let cursor = 0;
    for (const tok of tokens) {
        if (tok.start >= cursor) {
            deduped.push(tok);
            cursor = tok.end;
        }
    }

    const result: React.ReactNode[] = [];
    let pos = 0;

    for (const tok of deduped) {
        if (tok.start > pos) {
            result.push(
                <React.Fragment key={`pt-${pos}`}>
                    {text.slice(pos, tok.start)}
                </React.Fragment>
            );
        }

        if (tok.kind === "plain-mention") {
            result.push(
                <MentionBadge key={`pm-${tok.start}`}>{tok.raw}</MentionBadge>
            );
        } else {
            result.push(
                <HashtagBadge
                    key={`ph-${tok.start}`}
                    tag={tok.tag}
                    context={context}
                />
            );
        }

        pos = tok.end;
    }

    if (pos < text.length) {
        result.push(
            <React.Fragment key={`pt-${pos}`}>
                {text.slice(pos)}
            </React.Fragment>
        );
    }

    return result;
}

export default HashtagText;
