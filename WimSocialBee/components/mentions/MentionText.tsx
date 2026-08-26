"use client";

import React from "react";
import Link from "next/link";

interface MentionTextProps {
    text: string;
    className?: string;
    linkClassName?: string;
}

/**
 * Supports:
 *
 * @[Admin User](user:123)
 * @[Admin User](id:123)
 * @Admin User
 *
 * Structured mentions are preferred because they contain the user ID.
 */

const STRUCTURED_MENTION_REGEX =
    /@\[([^\]]+)\]\((?:user:|id:)([^)]+)\)/g;

/**
 * Render a mention with the same pill/highlight style
 * used for mentions inside posts and comments.
 */
function MentionBadge({
    children,
    userId,
    className = "",
}: {
    children: React.ReactNode;
    userId?: string;
    className?: string;
}) {
    if (userId) {
        return (
            <Link
                href={`/profile/${encodeURIComponent(userId)}`}
                onClick={(e) => e.stopPropagation()}
                className={`inline-flex items-center rounded-full bg-blue-500/10 px-2 py-0.5 font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-500/20 hover:text-blue-700 dark:hover:text-blue-300 transition-colors cursor-pointer ${className}`}
                data-interactive="true"
            >
                {children}
            </Link>
        );
    }

    return (
        <span
            className={`inline-flex items-center rounded-full bg-blue-500/10 px-2 py-0.5 font-semibold text-blue-600 dark:text-blue-400 ${className}`}
        >
            {children}
        </span>
    );
}

/**
 * Render text containing serialized mentions.
 *
 * Example:
 *
 * Hello @[Admin User](user:123)
 *
 * becomes:
 *
 * Hello [@Admin User]
 *
 * where the mention is displayed as a blue pill with clickable profile navigation.
 */
export function MentionText({
    text,
    className = "",
}: MentionTextProps) {
    if (!text) {
        return null;
    }

    const elements: React.ReactNode[] = [];
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    STRUCTURED_MENTION_REGEX.lastIndex = 0;

    while (
        (match = STRUCTURED_MENTION_REGEX.exec(text)) !== null
    ) {
        // Normal text before the mention
        if (match.index > lastIndex) {
            elements.push(
                <React.Fragment key={`text-${lastIndex}`}>
                    {text.slice(lastIndex, match.index)}
                </React.Fragment>
            );
        }

        const displayName = match[1];
        const userId = match[2];

        elements.push(
            <MentionBadge key={`mention-${match.index}`} userId={userId}>
                @{displayName}
            </MentionBadge>
        );

        lastIndex =
            match.index + match[0].length;
    }

    // Remaining text
    if (lastIndex < text.length) {
        elements.push(
            <React.Fragment key={`text-${lastIndex}`}>
                {text.slice(lastIndex)}
            </React.Fragment>
        );
    }

    /**
     * If the text is not serialized yet, also support
     * normal visible mentions such as:
     *
     * @Admin
     * @Finance dxc
     *
     * This is useful for comments that were already stored
     * before serialization was introduced.
     */
    if (elements.length === 0) {
        return (
            <span className={className}>
                {renderPlainMentions(text)}
            </span>
        );
    }

    return (
        <span className={className}>
            {elements}
        </span>
    );
}

/**
 * Render plain @mentions.
 *
 * This is mainly a fallback for older comments/posts
 * that contain @Name instead of the serialized format.
 */
function renderPlainMentions(text: string): React.ReactNode[] {
    /**
     * Match @Name until punctuation or whitespace.
     *
     * For multi-word names, this intentionally allows spaces.
     *
     * Example:
     * @Admin
     * @Finance dxc
     * @Admin User
     */
    const regex =
        /(^|\s)(@[A-Za-z0-9][A-Za-z0-9._-]*(?:\s+[A-Za-z0-9][A-Za-z0-9._-]*)*)/g;

    const result: React.ReactNode[] = [];

    let lastIndex = 0;
    let match: RegExpExecArray | null;

    regex.lastIndex = 0;

    while ((match = regex.exec(text)) !== null) {
        const mentionStart =
            match.index + match[1].length;

        // Normal text before mention
        if (mentionStart > lastIndex) {
            result.push(
                <React.Fragment key={`plain-${lastIndex}`}>
                    {text.slice(lastIndex, mentionStart)}
                </React.Fragment>
            );
        }

        result.push(
            <MentionBadge key={`plain-mention-${mentionStart}`}>
                {match[2]}
            </MentionBadge>
        );

        lastIndex =
            mentionStart + match[2].length;
    }

    // Remaining text
    if (lastIndex < text.length) {
        result.push(
            <React.Fragment key={`plain-${lastIndex}`}>
                {text.slice(lastIndex)}
            </React.Fragment>
        );
    }

    return result;
}

export default MentionText;