"use client";

import React, {
    useState,
    useEffect,
    useRef,
    useCallback,
    forwardRef,
    useImperativeHandle,
} from "react";
import { searchUsersForMention } from "@/actions/user";
import { Loader2, User as UserIcon } from "lucide-react";

export interface MentionUser {
    id: string;
    name: string;
    email: string;
    avatar: string;
    jobTitle: string;
    role: string;
    category: string;
}

export interface Mention {
    id: string;
    name: string;
}

export interface MentionInputHandle {
    insertText: (text: string) => void;
}

export interface MentionInputProps {
    value: string;
    onChange: (value: string) => void;
    onMentionsChange?: (mentions: Mention[]) => void;

    placeholder?: string;
    rows?: number;
    multiline?: boolean;
    className?: string;
    disabled?: boolean;
    autoFocus?: boolean;

    onKeyDown?: (
        e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>
    ) => void;

    id?: string;
}

/**
 * Renders the text while highlighting selected mentions in blue.
 *
 * Example:
 *
 * Hello @Admin User
 *
 * becomes:
 *
 * Hello [@Admin User]  <- blue
 */
function renderHighlightedText(
    text: string,
    mentions: Mention[]
): React.ReactNode[] {
    if (!text) return [];

    if (mentions.length === 0) {
        return [text];
    }

    const escapedNames = mentions
        .map((mention) =>
            mention.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
        )
        .sort((a, b) => b.length - a.length);

    if (escapedNames.length === 0) {
        return [text];
    }

    const regex = new RegExp(
        `(@(?:${escapedNames.join("|")}))(?=\\s|$|[.,!?;:)])`,
        "g"
    );

    const elements: React.ReactNode[] = [];

    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = regex.exec(text)) !== null) {
        // Normal text before mention
        if (match.index > lastIndex) {
            elements.push(
                <span key={`text-${lastIndex}`}>
                    {text.slice(lastIndex, match.index)}
                </span>
            );
        }

        // BLUE MENTION
        elements.push(
            <span
                key={`mention-${match.index}`}
className="font-semibold text-primary bg-primary/10 rounded-md px-1"            >
                {match[0]}
            </span>
        );

        lastIndex = match.index + match[0].length;
    }

    // Remaining normal text
    if (lastIndex < text.length) {
        elements.push(
            <span key={`text-${lastIndex}`}>
                {text.slice(lastIndex)}
            </span>
        );
    }

    return elements;
}

export const MentionInput = forwardRef<MentionInputHandle, MentionInputProps>(function MentionInput({
    value,
    onChange,
    onMentionsChange,
    placeholder = "Write something...",
    rows = 3,
    multiline = false,
    className = "",
    disabled = false,
    autoFocus = false,
    onKeyDown,
    id,
}: MentionInputProps, ref) {
    const inputRef =
        useRef<HTMLTextAreaElement | HTMLInputElement | null>(null);

    useImperativeHandle(ref, () => ({
        insertText: (textToInsert: string) => {
            const input = inputRef.current;
            if (!input) {
                onChange(value + textToInsert);
                return;
            }
            const start = input.selectionStart ?? value.length;
            const end = input.selectionEnd ?? value.length;
            const nextValue = value.slice(0, start) + textToInsert + value.slice(end);
            onChange(nextValue);
            setTimeout(() => {
                input.focus();
                input.setSelectionRange(start + textToInsert.length, start + textToInsert.length);
            }, 0);
        }
    }), [value, onChange]);

    const dropdownRef = useRef<HTMLDivElement>(null);

    const [isOpen, setIsOpen] = useState(false);
    const [query, setQuery] = useState("");
    const [users, setUsers] = useState<MentionUser[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [selectedIndex, setSelectedIndex] = useState(0);

    const [mentionMatch, setMentionMatch] = useState<{
        start: number;
        end: number;
    } | null>(null);

    const [mentions, setMentions] = useState<Mention[]>([]);

    /**
     * Keep parent informed whenever mentions change.
     */
    const updateMentions = useCallback(
        (nextMentions: Mention[]) => {
            setMentions(nextMentions);
            onMentionsChange?.(nextMentions);
        },
        [onMentionsChange]
    );

    /**
     * Detect @ trigger from text before cursor.
     */
    const checkMentionTrigger = useCallback(() => {
        const input = inputRef.current;

        if (!input) return;

        const cursor = input.selectionStart || 0;
        const textBeforeCursor = value.slice(0, cursor);

        const match = textBeforeCursor.match(
            /(?:^|\s)@([a-zA-Z0-9_.\s-]*)$/
        );

        if (!match) {
            setIsOpen(false);
            setMentionMatch(null);
            return;
        }

        const queryText = match[1];

        if (queryText.includes("\n")) {
            setIsOpen(false);
            setMentionMatch(null);
            return;
        }

        const atIndex = textBeforeCursor.lastIndexOf("@");

        setMentionMatch({
            start: atIndex,
            end: cursor,
        });

        setQuery(queryText);
        setIsOpen(true);
        setSelectedIndex(0);
    }, [value]);

    /**
     * Search users with debounce.
     */
    useEffect(() => {
        if (!isOpen) {
            setUsers([]);
            return;
        }

        let isCancelled = false;

        setIsLoading(true);

        const timeoutId = setTimeout(async () => {
            try {
                const results = await searchUsersForMention(query, 8);

                if (!isCancelled) {
                    setUsers(results);
                    setSelectedIndex(0);
                }
            } catch (error) {
                console.error(
                    "[MentionInput] Error searching users:",
                    error
                );

                if (!isCancelled) {
                    setUsers([]);
                }
            } finally {
                if (!isCancelled) {
                    setIsLoading(false);
                }
            }
        }, 150);

        return () => {
            isCancelled = true;
            clearTimeout(timeoutId);
        };
    }, [isOpen, query]);

    /**
     * Remove mentions whose visible text no longer exists.
     */
    useEffect(() => {
        if (mentions.length === 0) return;

        const validMentions = mentions.filter((mention) => {
            return value.includes(`@${mention.name}`);
        });

        if (validMentions.length !== mentions.length) {
            updateMentions(validMentions);
        }
    }, [value, mentions, updateMentions]);

    /**
     * Insert selected user.
     *
     * The editor stores:
     *
     * @Admin User
     *
     * Metadata stores:
     *
     * {
     *   id: "...",
     *   name: "Admin User"
     * }
     */
    const handleSelectUser = (user: MentionUser) => {
        if (!mentionMatch || !inputRef.current) return;

        const beforeMention = value.slice(
            0,
            mentionMatch.start
        );

        const afterMention = value.slice(
            mentionMatch.end
        );

        const mentionText = `@${user.name} `;

        const nextValue =
            beforeMention +
            mentionText +
            afterMention;

        onChange(nextValue);

        const alreadyExists = mentions.some(
            (mention) => mention.id === user.id
        );

        const nextMentions = alreadyExists
            ? mentions
            : [
                ...mentions,
                {
                    id: user.id,
                    name: user.name,
                },
            ];

        updateMentions(nextMentions);

        setIsOpen(false);
        setMentionMatch(null);
        setQuery("");

        // Put cursor after inserted mention
        const newCursorPos =
            beforeMention.length +
            mentionText.length;

        setTimeout(() => {
            if (inputRef.current) {
                inputRef.current.focus();

                inputRef.current.setSelectionRange(
                    newCursorPos,
                    newCursorPos
                );
            }
        }, 0);
    };

    /**
     * Close dropdown when clicking outside.
     */
    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (
                dropdownRef.current &&
                !dropdownRef.current.contains(
                    e.target as Node
                ) &&
                inputRef.current &&
                !inputRef.current.contains(
                    e.target as Node
                )
            ) {
                setIsOpen(false);
            }
        };

        document.addEventListener(
            "mousedown",
            handleClickOutside
        );

        return () => {
            document.removeEventListener(
                "mousedown",
                handleClickOutside
            );
        };
    }, []);

    /**
     * Keyboard navigation.
     */
    const handleInputKeyDown = (
        e: React.KeyboardEvent<
            HTMLInputElement | HTMLTextAreaElement
        >
    ) => {
        if (isOpen && users.length > 0) {
            if (e.key === "ArrowDown") {
                e.preventDefault();

                setSelectedIndex(
                    (prev) =>
                        (prev + 1) % users.length
                );

                return;
            }

            if (e.key === "ArrowUp") {
                e.preventDefault();

                setSelectedIndex(
                    (prev) =>
                        (prev - 1 + users.length) %
                        users.length
                );

                return;
            }

            if (
                e.key === "Enter" ||
                e.key === "Tab"
            ) {
                e.preventDefault();

                handleSelectUser(
                    users[selectedIndex]
                );

                return;
            }

            if (e.key === "Escape") {
                e.preventDefault();

                setIsOpen(false);

                return;
            }
        }

        onKeyDown?.(e);
    };

    /**
     * Input change.
     */
    const handleInputChange = (
        e: React.ChangeEvent<
            HTMLInputElement | HTMLTextAreaElement
        >
    ) => {
        onChange(e.target.value);
    };

    /**
     * Detect mention after typing.
     */
    const handleKeyUp = (
        e: React.KeyboardEvent<
            HTMLInputElement | HTMLTextAreaElement
        >
    ) => {
        if (
            [
                "ArrowDown",
                "ArrowUp",
                "Enter",
                "Tab",
                "Escape",
            ].includes(e.key) &&
            isOpen
        ) {
            return;
        }

        checkMentionTrigger();
    };

    const handleClick = () => {
        checkMentionTrigger();
    };

    return (
        <div className="relative w-full">
            {multiline ? (
                /*
                 * TEXTAREA WITH HIGHLIGHT LAYER
                 */
                <div className="relative w-full">
                    {/* 
                     * Colored text layer.
                     *
                     * This is what the user sees.
                     * Mentions are blue here.
                     */}
                    <div
                        aria-hidden="true"
className={`${className} pointer-events-none absolute inset-0 z-0 overflow-hidden whitespace-pre-wrap break-words`}                    >
                        {value ? (
                            renderHighlightedText(
                                value,
                                mentions
                            )
                        ) : (
                            <span className="text-muted-foreground">
                                {placeholder}
                            </span>
                        )}
                    </div>

                    {/*
                     * Real editable textarea.
                     *
                     * Text itself is transparent so the
                     * highlighted layer underneath is visible.
                     */}
                   <textarea
    id={id}
    ref={
        inputRef as React.RefObject<HTMLTextAreaElement>
    }
    value={value}
    onChange={handleInputChange}
    onKeyDown={handleInputKeyDown}
    onKeyUp={handleKeyUp}
    onClick={handleClick}
    rows={rows}
    disabled={disabled}
    autoFocus={autoFocus}
    placeholder=""
    className={`${className} relative z-10 bg-transparent text-transparent caret-foreground`}
    style={{
        WebkitTextFillColor: "transparent",
    }}
        />

                </div>
            ) : (
                /*
                 * NORMAL INPUT
                 */
                <input
                    id={id}
                    type="text"
                    ref={
                        inputRef as React.RefObject<HTMLInputElement>
                    }
                    value={value}
                    onChange={handleInputChange}
                    onKeyDown={handleInputKeyDown}
                    onKeyUp={handleKeyUp}
                    onClick={handleClick}
                    placeholder={placeholder}
                    disabled={disabled}
                    autoFocus={autoFocus}
                    className={className}
                />
            )}

            {/*
             * MENTION SUGGESTIONS DROPDOWN
             */}
            {isOpen && (
                <div
                    ref={dropdownRef}
                    className="absolute left-0 z-50 mt-1 max-h-60 w-full min-w-[260px] max-w-sm overflow-y-auto rounded-xl border border-border bg-card p-1 shadow-xl backdrop-blur-md animate-in fade-in slide-in-from-top-1"
                >
                    {isLoading ? (
                        <div className="flex items-center justify-center gap-2 py-4 text-xs text-muted-foreground">
                            <Loader2 className="h-4 w-4 animate-spin text-primary" />
                            <span>
                                Searching users...
                            </span>
                        </div>
                    ) : users.length === 0 ? (
                        <div className="px-3 py-3 text-center text-xs text-muted-foreground">
                            {query
                                ? `No users matching "@${query}"`
                                : "No users found"}
                        </div>
                    ) : (
                        <div className="space-y-0.5">
                            <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                                Suggestions
                            </div>

                            {users.map(
                                (user, idx) => {
                                    const isSelected =
                                        idx ===
                                        selectedIndex;

                                    return (
                                        <button
                                            key={
                                                user.id
                                            }
                                            type="button"
                                            onMouseEnter={() =>
                                                setSelectedIndex(
                                                    idx
                                                )
                                            }
                                            onClick={() =>
                                                handleSelectUser(
                                                    user
                                                )
                                            }
                                            className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors ${isSelected
                                                    ? "bg-primary text-primary-foreground"
                                                    : "text-foreground hover:bg-secondary/70"
                                                }`}
                                        >
                                            {/* Avatar */}
                                            <div className="h-7 w-7 flex-shrink-0 overflow-hidden rounded-full border border-border/50 bg-secondary">
                                                {user.avatar ? (
                                                    <img
                                                        src={
                                                            user.avatar
                                                        }
                                                        alt={
                                                            user.name
                                                        }
                                                        className="h-full w-full object-cover"
                                                    />
                                                ) : (
                                                    <UserIcon className="h-full w-full p-1 text-muted-foreground" />
                                                )}
                                            </div>

                                            {/* User info */}
                                            <div className="min-w-0 flex-1">
                                                <div className="flex items-center justify-between gap-1">
                                                    <span className="truncate text-xs font-medium">
                                                        {
                                                            user.name
                                                        }
                                                    </span>

                                                    {user.role ===
                                                        "admin" && (
                                                            <span
                                                                className={`rounded px-1 py-0.5 text-[9px] font-semibold uppercase ${isSelected
                                                                        ? "bg-primary-foreground/20 text-primary-foreground"
                                                                        : "bg-primary/10 text-primary"
                                                                    }`}
                                                            >
                                                                Admin
                                                            </span>
                                                        )}
                                                </div>

                                                {(user.jobTitle ||
                                                    user.category) && (
                                                        <div
                                                            className={`truncate text-[11px] ${isSelected
                                                                    ? "text-primary-foreground/80"
                                                                    : "text-muted-foreground"
                                                                }`}
                                                        >
                                                            {user.jobTitle ||
                                                                user.category}
                                                        </div>
                                                    )}
                                            </div>
                                        </button>
                                    );
                                }
                            )}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
});

/**
 * Convert user-facing mentions into the database format.
 *
 * Example:
 *
 * Hello @Admin User
 *
 * becomes:
 *
 * Hello @[Admin User](user:UUID)
 */
export function serializeMentions(
    text: string,
    mentions: Mention[]
): string {
    if (
        !text ||
        mentions.length === 0
    ) {
        return text;
    }

    let result = text;

    const replacements: {
        index: number;
        length: number;
        value: string;
    }[] = [];

    for (const mention of mentions) {
        const visibleMention =
            `@${mention.name}`;

        let searchStart = 0;

        while (true) {
            const index = result.indexOf(
                visibleMention,
                searchStart
            );

            if (index === -1) break;

            /*
             * Make sure this isn't part of an email
             * or another word.
             */
            const charBefore =
                index > 0
                    ? result[index - 1]
                    : "";

            if (
                !charBefore ||
                /\s/.test(charBefore) ||
                charBefore === "("
            ) {
                replacements.push({
                    index,
                    length:
                        visibleMention.length,
                    value:
                        `@[${mention.name}](user:${mention.id})`,
                });

                break;
            }

            searchStart =
                index +
                visibleMention.length;
        }
    }

    /*
     * Replace from right to left.
     */
    replacements
        .sort(
            (a, b) =>
                b.index - a.index
        )
        .forEach(
            (replacement) => {
                result =
                    result.slice(
                        0,
                        replacement.index
                    ) +
                    replacement.value +
                    result.slice(
                        replacement.index +
                        replacement.length
                    );
            }
        );

    return result;
}