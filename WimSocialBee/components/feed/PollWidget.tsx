"use client";

import { useState } from "react";
import { CheckCircle2, Clock, Loader2, BarChart2 } from "lucide-react";
import { postService } from "@/services/PostService";
import type { PollOption } from "@/types/types";

interface PollWidgetProps {
    postId: string;
    options: PollOption[];
    pollEndsAt?: string;
}

export function PollWidget({ postId, options: initialOptions, pollEndsAt }: PollWidgetProps) {
    const [options, setOptions] = useState<PollOption[]>(initialOptions);
    const [isVoting, setIsVoting] = useState(false);
    const [votingOptionId, setVotingOptionId] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const hasVoted = options.some((o) => o.hasVoted);
    const totalVotes = options.reduce((sum, o) => sum + o.voteCount, 0);
    const isEnded = pollEndsAt ? new Date(pollEndsAt) < new Date() : false;
    const showResults = hasVoted || isEnded;

    const handleVote = async (optionId: string) => {
        if (hasVoted || isEnded || isVoting) return;

        setIsVoting(true);
        setVotingOptionId(optionId);
        setError(null);

        try {
            const updatedOptions = await postService.votePoll(optionId);
            setOptions(updatedOptions);
        } catch (err: any) {
            console.error("Vote error:", err);
            setError(err?.message || "Failed to vote");
        } finally {
            setIsVoting(false);
            setVotingOptionId(null);
        }
    };

    const formatEndDate = (dateStr: string) => {
        const date = new Date(dateStr);
        const now = new Date();
        if (date < now) return "Poll ended";

        const diff = date.getTime() - now.getTime();
        const hours = Math.floor(diff / (1000 * 60 * 60));
        const days = Math.floor(hours / 24);

        if (days > 0) return `Ends in ${days}d ${hours % 24}h`;
        if (hours > 0) return `Ends in ${hours}h`;
        const minutes = Math.floor(diff / (1000 * 60));
        return `Ends in ${minutes}m`;
    };

    return (
        <div
            className="mt-3.5 mb-1 space-y-2.5"
            onClick={(e) => e.stopPropagation()}
            data-interactive="true"
        >
            {/* Options list */}
            <div className="space-y-2">
                {options.map((option) => {
                    const percentage = totalVotes > 0 ? Math.round((option.voteCount / totalVotes) * 100) : 0;
                    const isVotingThis = votingOptionId === option.id;

                    return (
                        <button
                            key={option.id}
                            type="button"
                            onClick={() => handleVote(option.id)}
                            disabled={showResults || isVoting}
                            className={`
                                group relative w-full rounded-xl border text-left text-sm transition-all overflow-hidden
                                ${showResults
                                    ? option.hasVoted
                                        ? "border-primary/40 bg-primary/5 ring-1 ring-primary/20"
                                        : "border-border/80 bg-secondary/30"
                                    : "border-border bg-secondary/20 hover:border-primary/50 hover:bg-primary/5 cursor-pointer active:scale-[0.995]"
                                }
                                ${isVoting && !isVotingThis ? "opacity-60" : ""}
                                disabled:cursor-default
                            `}
                        >
                            {/* Animated progress bar fill */}
                            {showResults && (
                                <div
                                    className={`absolute inset-y-0 left-0 transition-all duration-700 ease-out rounded-xl ${
                                        option.hasVoted 
                                            ? "bg-primary/20" 
                                            : "bg-muted/50 dark:bg-muted/30"
                                    }`}
                                    style={{ width: `${percentage}%` }}
                                />
                            )}

                            <div className="relative flex items-center justify-between px-3.5 py-3 gap-3">
                                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                    {showResults ? (
                                        option.hasVoted ? (
                                            <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
                                        ) : (
                                            <div className="h-4 w-4 rounded-full border border-border/80 shrink-0" />
                                        )
                                    ) : (
                                        <div className="h-4 w-4 rounded-full border border-border group-hover:border-primary/60 shrink-0 transition-colors" />
                                    )}
                                    <span className={`truncate ${option.hasVoted ? "font-semibold text-primary" : "text-foreground"}`}>
                                        {option.optionText}
                                    </span>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                    {isVotingThis && (
                                        <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                                    )}
                                    {showResults && (
                                        <span className={`text-xs font-semibold tabular-nums ${option.hasVoted ? "text-primary font-bold" : "text-muted-foreground"}`}>
                                            {percentage}%
                                        </span>
                                    )}
                                </div>
                            </div>
                        </button>
                    );
                })}
            </div>

            {/* Poll metadata footer */}
            <div className="flex items-center justify-between pt-1 px-1 text-xs text-muted-foreground">
                <div className="flex items-center gap-1.5 font-medium">
                    <BarChart2 className="h-3.5 w-3.5 opacity-75" />
                    <span>{totalVotes} {totalVotes === 1 ? "vote" : "votes"}</span>
                </div>
                {pollEndsAt && (
                    <div className={`flex items-center gap-1 text-[11px] font-medium ${isEnded ? "text-red-500 font-semibold" : "text-muted-foreground"}`}>
                        <Clock className="h-3 w-3" />
                        <span>{formatEndDate(pollEndsAt)}</span>
                    </div>
                )}
            </div>

            {/* Error message if voting failed */}
            {error && (
                <p className="text-xs text-red-500 mt-1 px-1">{error}</p>
            )}

            {/* Ended banner */}
            {isEnded && (
                <div className="rounded-lg bg-secondary/50 border border-border px-3 py-1.5 text-center text-xs text-muted-foreground">
                    This poll has ended. Voting is closed.
                </div>
            )}
        </div>
    );
}
