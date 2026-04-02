"use client";


import { useEffect, useState } from "react";

export function RightSidebar() {
    const [leaves, setLeaves] = useState<any[]>([]);
    const [loadingLeaves, setLoadingLeaves] = useState(true);

    useEffect(() => {
        async function fetchLeaves() {
            try {
                const res = await fetch("/api/orangehrm/leaves");
                if (res.ok) {
                    const json = await res.json();
                    if (json && json.data) {
                        setLeaves(json.data);
                    }
                }
            } catch (err) {
                console.error("Failed to fetch leaves", err);
            } finally {
                setLoadingLeaves(false);
            }
        }
        fetchLeaves();
    }, []);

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
                        leaves.map((leave, i) => (
                            <LeaveItem key={i} name={leave.longTitle || leave.title} type={leave.leaveTypeName} />
                        ))
                    ) : (
                        <div className="text-xs text-muted-foreground italic">No employees on leave today.</div>
                    )}
                </div>
            </div>


        </aside>
    );
}


function LeaveItem({ name, type }: { name: string, type: string }) {
    return (
        <div className="flex items-center space-x-3">
            <div className="h-8 w-8 rounded-full bg-secondary flex items-center justify-center text-xs font-bold">
                {name.charAt(0)}
            </div>
            <div>
                <p className="text-sm font-medium">{name}</p>
                <p className="text-xs text-muted-foreground">{type}</p>
            </div>
        </div>
    );
}


