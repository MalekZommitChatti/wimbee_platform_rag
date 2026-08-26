"use client";


import { useEffect, useState, useRef } from "react";

export function RightSidebar() {
    const [leaves, setLeaves] = useState<any[]>([]);
    const [loadingLeaves, setLoadingLeaves] = useState(true);
    const [isLoadingMore, setIsLoadingMore] = useState(false);
    const [hasMore, setHasMore] = useState(true);
    const pageSize = 8;
    const offsetRef = useRef(0);
    const seenKeysRef = useRef(new Set<string>());

    useEffect(() => {
        let mounted = true;

        const loadAll = async () => {
            try {
                const res = await fetch(`/api/orangehrm/leaves`);
                if (!mounted) return;
                if (res.ok) {
                    const json = await res.json();
                    const data = (json && json.data) ? json.data : (Array.isArray(json) ? json : (json?.data || []));
                    // store all leaves
                    // dedupe and store seen keys
                    const allItems: any[] = [];
                    for (const item of data) {
                        const key = item?.id || item?.employee?.id || item?.employeeName || JSON.stringify(item);
                        if (!seenKeysRef.current.has(key)) {
                            seenKeysRef.current.add(key);
                            allItems.push(item);
                        }
                    }

                    // set initial page
                    setLeaves(allItems.slice(0, pageSize));
                    offsetRef.current = Math.min(pageSize, allItems.length);
                    setHasMore(allItems.length > pageSize);
                    // store full list in ref for paging
                    (window as any).__allLeavesCache = allItems;
                } else {
                    setHasMore(false);
                }
            } catch (err) {
                console.error("Failed to fetch all leaves", err);
                setHasMore(false);
            } finally {
                setLoadingLeaves(false);
            }
        };

        loadAll();

        const onScroll = () => {
            if (!hasMore || isLoadingMore) return;
            const scrollPosition = window.innerHeight + window.scrollY;
            const threshold = document.documentElement.scrollHeight - 400;
            if (scrollPosition >= threshold) {
                // load next page from in-memory cache
                const allItems: any[] = (window as any).__allLeavesCache || [];
                if (!allItems || allItems.length === 0) return;
                setIsLoadingMore(true);
                const start = offsetRef.current;
                const next = allItems.slice(start, start + pageSize);
                if (next.length > 0) {
                    setLeaves((prev) => [...prev, ...next]);
                    offsetRef.current += next.length;
                    if (offsetRef.current >= allItems.length) {
                        setHasMore(false);
                    }
                } else {
                    setHasMore(false);
                }
                setIsLoadingMore(false);
            }
        };

        window.addEventListener("scroll", onScroll, { passive: true });

        return () => {
            mounted = false;
            window.removeEventListener("scroll", onScroll);
        };
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    return (
        <aside className="hidden xl:flex flex-col w-80 fixed right-0 top-16 bottom-0 overflow-y-auto p-4 border-l border-border bg-card/50 backdrop-blur-sm">



            {/* Employees on Leave */}
            <div className="mb-6">
                <div className="flex items-center justify-between mb-3">
                    <h3 className="font-semibold text-muted-foreground">On Leave Today</h3>
                </div>
                <div className="space-y-3">
                    {loadingLeaves ? (
                        <div className="text-xs text-muted-foreground italic">Loading...</div>
                    ) : leaves.length > 0 ? (
                        <div className="space-y-3 pr-2">
                            {leaves.map((leave, i) => {
                                const displayName =
                                    leave?.employee?.fullName || leave?.employeeName || leave?.personName || leave?.longTitle || leave?.title || "Unknown";
                                const displayRole = leave?.jobTitle || leave?.subUnit || leave?.department || "Employee";
                                const displayType = leave?.leaveTypeName || "Leave";
                                const start = leave?.startDate || leave?.from || leave?.start;
                                const end = leave?.endDate || leave?.to || leave?.end;
                                const period = start && end ? `${new Date(start).toLocaleDateString()} — ${new Date(end).toLocaleDateString()}` : (start ? `${new Date(start).toLocaleDateString()}` : "—");
                                const avatar = leave?.employee?.image || leave?.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(displayName)}`;
                                const status = !leave?.isCancelled ? "On leave" : "Cancelled";

                                return (
                                    <LeaveItem
                                        key={i}
                                        name={displayName}
                                        type={displayType}
                                        role={displayRole}
                                        period={period}
                                        avatar={avatar}
                                        status={status}
                                    />
                                );
                            })}
                        </div>
                    ) : (
                        <div className="text-xs text-muted-foreground italic">No employees on leave today.</div>
                    )}
                    {isLoadingMore && (
                        <div className="mt-2 flex items-center justify-center text-xs text-muted-foreground">Loading more...</div>
                    )}
                </div>
            </div>


        </aside>
    );
}


function LeaveItem({
    name,
    type,
    role,
    period,
    avatar,
    status,
}: {
    name: string;
    type: string;
    role?: string;
    period?: string;
    avatar?: string;
    status?: string;
}) {
    const badgeClasses = status === "Cancelled"
        ? "text-sm px-2 py-0.5 rounded-full bg-muted-foreground/10 text-muted-foreground"
        : "text-sm px-2 py-0.5 rounded-full bg-primary/10 text-primary";

    const getInitials = (fullName: string) => {
        if (!fullName) return "";
        const parts = fullName.trim().split(/\s+/).filter(Boolean);
        if (parts.length === 0) return "";
        if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
        const first = parts[0].charAt(0).toUpperCase();
        const last = parts[parts.length - 1].charAt(0).toUpperCase();
        return `${first}${last}`;
    };

    const initials = getInitials(name) || name.charAt(0).toUpperCase();

    return (
        <div className="flex items-center gap-3 p-3 rounded-lg border border-border bg-card hover:shadow-md transition-shadow">
            <div className="h-10 w-10 flex-shrink-0 rounded-full overflow-hidden border border-border bg-secondary flex items-center justify-center text-sm font-semibold text-foreground">
                {initials}
            </div>

            <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                    <div className="truncate">
                        <p className="text-sm font-medium truncate">{name}</p>
                        {role && <p className="text-xs text-muted-foreground truncate">{role}</p>}
                    </div>
                    <div className="flex-shrink-0">
                        <span className={badgeClasses}>{status || type}</span>
                    </div>
                </div>
                {period && <p className="mt-1 text-xs text-muted-foreground">{period}</p>}
            </div>
        </div>
    );
}


