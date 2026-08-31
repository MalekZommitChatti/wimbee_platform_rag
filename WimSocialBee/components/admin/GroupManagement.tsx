"use client";

import { useEffect, useState, useTransition, useRef } from "react";
import {
    Users,
    Plus,
    Search,
    Trash2,
    Edit2,
    UserPlus,
    UserMinus,
    X,
    Loader2,
    Shield,
    AlertCircle,
    CheckCircle2,
    FolderKanban,
    RefreshCw
} from "lucide-react";
import {
    getGroups,
    getGroupById,
    createGroup,
    updateGroup,
    deleteGroup,
    addGroupMember,
    removeGroupMember,
    searchUsersForGroup,
    GroupItem
} from "@/actions/group";
import { ConfirmationDialog, FeedbackMessage } from "@/components/ui/Feedback";

const GROUP_COLORS = [
    "#3b82f6", // Blue
    "#8b5cf6", // Violet
    "#ec4899", // Pink
    "#f59e0b", // Amber
    "#10b981", // Emerald
    "#06b6d4", // Cyan
    "#6366f1", // Indigo
    "#f97316", // Orange
];

export function GroupManagement() {
    const [groups, setGroups] = useState<GroupItem[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);
    const [searchQuery, setSearchQuery] = useState("");

    // Create / Edit Modal state
    const [isFormModalOpen, setIsFormModalOpen] = useState(false);
    const [editingGroup, setEditingGroup] = useState<GroupItem | null>(null);
    const [formName, setFormName] = useState("");
    const [formDescription, setFormDescription] = useState("");
    const [formColor, setFormColor] = useState(GROUP_COLORS[0]);
    const [isSubmittingForm, setIsSubmittingForm] = useState(false);

    // Delete Modal state
    const [groupToDelete, setGroupToDelete] = useState<GroupItem | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    // Members Modal state
    const [selectedGroupForMembers, setSelectedGroupForMembers] = useState<GroupItem | null>(null);
    const [isLoadingMembers, setIsLoadingMembers] = useState(false);
    const [userSearchQuery, setUserSearchQuery] = useState("");
    const [searchResults, setSearchResults] = useState<any[]>([]);
    const [isSearchingUsers, setIsSearchingUsers] = useState(false);
    const [isMemberActionLoading, setIsMemberActionLoading] = useState<string | null>(null);

    const [isPending, startTransition] = useTransition();
    // Debounce timer ref for user search
    const userSearchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        loadGroups();
    }, []);

    const loadGroups = async () => {
        setIsLoading(true);
        setError(null);
        try {
            const data = await getGroups();
            setGroups(data);
        } catch (err: any) {
            setError(err.message || "Failed to load groups.");
        } finally {
            setIsLoading(false);
        }
    };

    const handleOpenCreateModal = () => {
        setEditingGroup(null);
        setFormName("");
        setFormDescription("");
        setFormColor(GROUP_COLORS[0]);
        setIsFormModalOpen(true);
    };

    const handleOpenEditModal = (group: GroupItem) => {
        setEditingGroup(group);
        setFormName(group.name);
        setFormDescription(group.description || "");
        setFormColor(group.color || GROUP_COLORS[0]);
        setIsFormModalOpen(true);
    };

    const handleSaveGroup = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!formName.trim()) return;

        setIsSubmittingForm(true);
        setFeedback(null);

        try {
            if (editingGroup) {
                await updateGroup(editingGroup.id, {
                    name: formName,
                    description: formDescription,
                    color: formColor,
                });
                setFeedback({ type: "success", message: "Group updated successfully." });
            } else {
                await createGroup({
                    name: formName,
                    description: formDescription,
                    color: formColor,
                });
                setFeedback({ type: "success", message: "Group created successfully." });
            }
            setIsFormModalOpen(false);
            await loadGroups();
        } catch (err: any) {
            setFeedback({ type: "error", message: err.message || "Failed to save group." });
        } finally {
            setIsSubmittingForm(false);
        }
    };

    const confirmDeleteGroup = async () => {
        if (!groupToDelete) return;
        setIsDeleting(true);
        try {
            await deleteGroup(groupToDelete.id);
            setFeedback({ type: "success", message: `Group "${groupToDelete.name}" deleted.` });
            setGroupToDelete(null);
            await loadGroups();
        } catch (err: any) {
            setFeedback({ type: "error", message: err.message || "Failed to delete group." });
        } finally {
            setIsDeleting(false);
        }
    };

    const handleOpenMembersModal = async (group: GroupItem) => {
        setSelectedGroupForMembers(group);
        setUserSearchQuery("");
        setSearchResults([]);
        setIsLoadingMembers(true);
        try {
            const detailed = await getGroupById(group.id);
            if (detailed) {
                setSelectedGroupForMembers(detailed);
            }
        } catch (err) {
            console.error("Failed to load members:", err);
        } finally {
            setIsLoadingMembers(false);
        }
    };

    const handleSearchUsers = (query: string) => {
        setUserSearchQuery(query);
        if (!query.trim()) {
            setSearchResults([]);
            // Cancel any pending search
            if (userSearchTimerRef.current) clearTimeout(userSearchTimerRef.current);
            return;
        }
        // Debounce: cancel previous timer and start a new one
        if (userSearchTimerRef.current) clearTimeout(userSearchTimerRef.current);
        userSearchTimerRef.current = setTimeout(async () => {
            setIsSearchingUsers(true);
            try {
                const results = await searchUsersForGroup(query, selectedGroupForMembers?.id);
                setSearchResults(results);
            } catch (err) {
                console.error("Failed to search users:", err);
            } finally {
                setIsSearchingUsers(false);
            }
        }, 300);
    };

    const handleAddMember = async (userId: string) => {
        if (!selectedGroupForMembers) return;
        setIsMemberActionLoading(userId);
        try {
            await addGroupMember(selectedGroupForMembers.id, userId);
            const detailed = await getGroupById(selectedGroupForMembers.id);
            if (detailed) {
                setSelectedGroupForMembers(detailed);
            }
            // Update search results list item status
            setSearchResults(prev => prev.map(u => u.id === userId ? { ...u, isMember: true } : u));
            await loadGroups();
        } catch (err: any) {
            setFeedback({ type: "error", message: err.message || "Failed to add member." });
        } finally {
            setIsMemberActionLoading(null);
        }
    };

    const handleRemoveMember = async (userId: string) => {
        if (!selectedGroupForMembers) return;
        setIsMemberActionLoading(userId);
        try {
            await removeGroupMember(selectedGroupForMembers.id, userId);
            const detailed = await getGroupById(selectedGroupForMembers.id);
            if (detailed) {
                setSelectedGroupForMembers(detailed);
            }
            setSearchResults(prev => prev.map(u => u.id === userId ? { ...u, isMember: false } : u));
            await loadGroups();
        } catch (err: any) {
            setFeedback({ type: "error", message: err.message || "Failed to remove member." });
        } finally {
            setIsMemberActionLoading(null);
        }
    };

    const filteredGroups = groups.filter((g) =>
        g.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (g.description || "").toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
                        <Users className="h-7 w-7 text-primary" />
                        Groups Management
                    </h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Organize team members into independent groups for audience targeting and granular communications.
                    </p>
                </div>

                <button
                    onClick={handleOpenCreateModal}
                    className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold text-sm hover:bg-primary/90 transition-all shadow-sm active:scale-95 shrink-0"
                >
                    <Plus className="h-4 w-4" />
                    <span>Create Group</span>
                </button>
            </div>

            {/* Feedback message banner */}
            {feedback && (
                <FeedbackMessage
                    message={feedback.message}
                    onDismiss={() => setFeedback(null)}
                />
            )}

            {/* Controls / Search Bar */}
            <div className="flex items-center gap-3">
                <div className="relative flex-1 max-w-md">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <input
                        type="text"
                        placeholder="Search groups by name or description..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 rounded-xl bg-card border border-border text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                </div>
                <button
                    onClick={loadGroups}
                    disabled={isLoading}
                    className="p-2 rounded-xl border border-border bg-card hover:bg-secondary text-muted-foreground hover:text-foreground transition-all disabled:opacity-50"
                    title="Refresh groups"
                >
                    <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
                </button>
            </div>

            {/* Error state */}
            {error && (
                <div className="flex items-center gap-3 p-4 rounded-2xl border border-destructive/20 bg-destructive/10 text-destructive text-sm">
                    <AlertCircle className="h-5 w-5 shrink-0" />
                    <span>{error}</span>
                </div>
            )}

            {/* Main Content / Group Grid */}
            {isLoading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {[1, 2, 3, 4, 5, 6].map((n) => (
                        <div key={n} className="rounded-2xl border border-border bg-card p-5 space-y-3 animate-pulse">
                            <div className="flex items-center justify-between">
                                <div className="h-4 w-28 bg-muted rounded" />
                                <div className="h-3 w-12 bg-muted rounded-full" />
                            </div>
                            <div className="h-3 w-full bg-muted rounded" />
                            <div className="h-8 w-full bg-muted rounded-xl mt-4" />
                        </div>
                    ))}
                </div>
            ) : filteredGroups.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 rounded-2xl border border-dashed border-border bg-card text-center p-6">
                    <div className="p-4 rounded-2xl bg-secondary/80 text-muted-foreground mb-3">
                        <FolderKanban className="h-8 w-8 opacity-60" />
                    </div>
                    <h3 className="text-base font-semibold text-foreground">
                        {searchQuery ? "No matching groups found" : "No groups created yet"}
                    </h3>
                    <p className="text-xs text-muted-foreground mt-1 max-w-sm">
                        {searchQuery
                            ? "Try refining your search keyword or clear the search input."
                            : "Create your first group to start segmenting posts and announcements for specific audiences."}
                    </p>
                    {!searchQuery && (
                        <button
                            onClick={handleOpenCreateModal}
                            className="mt-4 flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 transition-all shadow-xs"
                        >
                            <Plus className="h-3.5 w-3.5" />
                            <span>Create First Group</span>
                        </button>
                    )}
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredGroups.map((group) => (
                        <div
                            key={group.id}
                            className="rounded-2xl border border-border bg-card p-5 shadow-xs hover:shadow-sm transition-all duration-200 flex flex-col justify-between"
                        >
                            <div className="space-y-2">
                                <div className="flex items-start justify-between gap-3">
                                    <div className="flex items-center gap-2.5">
                                        <div
                                            className="w-3.5 h-3.5 rounded-full shrink-0 shadow-xs"
                                            style={{ backgroundColor: group.color || "#3b82f6" }}
                                        />
                                        <h3 className="font-semibold text-base text-foreground truncate max-w-[180px]">
                                            {group.name}
                                        </h3>
                                    </div>
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-secondary text-xs font-medium text-muted-foreground border border-border/60 shrink-0">
                                        <Users className="h-3 w-3" />
                                        {group.member_count} {group.member_count === 1 ? "member" : "members"}
                                    </span>
                                </div>

                                <p className="text-xs text-muted-foreground line-clamp-2 min-h-[32px]">
                                    {group.description || "No description provided for this group."}
                                </p>
                            </div>

                            <div className="mt-5 pt-4 border-t border-border flex items-center justify-between gap-2">
                                <button
                                    onClick={() => handleOpenMembersModal(group)}
                                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-secondary/70 hover:bg-secondary text-foreground text-xs font-medium transition-colors"
                                >
                                    <Users className="h-3.5 w-3.5 text-primary" />
                                    <span>Members ({group.member_count})</span>
                                </button>

                                <div className="flex items-center gap-1">
                                    <button
                                        onClick={() => handleOpenEditModal(group)}
                                        className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
                                        title="Edit Group"
                                    >
                                        <Edit2 className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                        onClick={() => setGroupToDelete(group)}
                                        className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                                        title="Delete Group"
                                    >
                                        <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Create / Edit Group Modal */}
            {isFormModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-black/50 backdrop-blur-xs" onClick={() => setIsFormModalOpen(false)} />
                    <div className="relative z-10 w-full max-w-md bg-card border border-border rounded-2xl shadow-xl p-6 animate-in fade-in zoom-in-95 duration-200">
                        <div className="flex items-center justify-between pb-4 border-b border-border mb-4">
                            <h2 className="text-lg font-bold text-foreground">
                                {editingGroup ? "Edit Group" : "Create New Group"}
                            </h2>
                            <button
                                onClick={() => setIsFormModalOpen(false)}
                                className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <form onSubmit={handleSaveGroup} className="space-y-4">
                            <div>
                                <label className="block text-xs font-semibold text-foreground mb-1.5">
                                    Group Name <span className="text-destructive">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    placeholder="e.g. Engineering, Marketing, Executives"
                                    value={formName}
                                    onChange={(e) => setFormName(e.target.value)}
                                    className="w-full px-3.5 py-2 rounded-xl bg-background border border-border text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-foreground mb-1.5">
                                    Description (Optional)
                                </label>
                                <textarea
                                    rows={3}
                                    placeholder="Describe the purpose or audience of this group..."
                                    value={formDescription}
                                    onChange={(e) => setFormDescription(e.target.value)}
                                    className="w-full px-3.5 py-2 rounded-xl bg-background border border-border text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 resize-none"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-foreground mb-2">
                                    Group Color Badge
                                </label>
                                <div className="flex items-center gap-2.5 flex-wrap">
                                    {GROUP_COLORS.map((c) => (
                                        <button
                                            key={c}
                                            type="button"
                                            onClick={() => setFormColor(c)}
                                            className={`w-7 h-7 rounded-full transition-transform ${formColor === c ? 'ring-2 ring-offset-2 ring-primary scale-110' : 'hover:scale-105'
                                                }`}
                                            style={{ backgroundColor: c }}
                                        />
                                    ))}
                                </div>
                            </div>

                            <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-border mt-6">
                                <button
                                    type="button"
                                    onClick={() => setIsFormModalOpen(false)}
                                    className="px-4 py-2 rounded-xl border border-border text-xs font-medium text-muted-foreground hover:bg-secondary hover:text-foreground transition-all"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSubmittingForm || !formName.trim()}
                                    className="flex items-center gap-2 px-5 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 disabled:opacity-50 transition-all shadow-xs"
                                >
                                    {isSubmittingForm && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                                    <span>
                                        {isSubmittingForm
                                            ? (editingGroup ? "Updating..." : "Creating...")
                                            : (editingGroup ? "Save Changes" : "Create Group")}
                                    </span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Members Management Modal */}
            {selectedGroupForMembers && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-black/50 backdrop-blur-xs" onClick={() => setSelectedGroupForMembers(null)} />
                    <div className="relative z-10 w-full max-w-2xl bg-card border border-border rounded-2xl shadow-xl p-6 max-h-[90vh] flex flex-col animate-in fade-in zoom-in-95 duration-200">
                        {/* Modal Header */}
                        <div className="flex items-center justify-between pb-4 border-b border-border shrink-0">
                            <div className="flex items-center gap-2.5">
                                <div
                                    className="w-3.5 h-3.5 rounded-full shrink-0"
                                    style={{ backgroundColor: selectedGroupForMembers.color || "#3b82f6" }}
                                />
                                <div>
                                    <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
                                        {selectedGroupForMembers.name}
                                        <span className="text-xs font-normal text-muted-foreground">
                                            ({selectedGroupForMembers.members?.length || 0} members)
                                        </span>
                                    </h2>
                                    <p className="text-xs text-muted-foreground">
                                        Manage user memberships for this group.
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={() => setSelectedGroupForMembers(null)}
                                className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        {/* Search Users to Add */}
                        <div className="pt-4 pb-3 shrink-0">
                            <label className="block text-xs font-semibold text-foreground mb-1.5">
                                Add Users to Group
                            </label>
                            <div className="relative">
                                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <input
                                    type="text"
                                    placeholder="Search by name or email to add members..."
                                    value={userSearchQuery}
                                    onChange={(e) => handleSearchUsers(e.target.value)}
                                    className="w-full pl-10 pr-4 py-2 rounded-xl bg-background border border-border text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
                                />
                                {isSearchingUsers && (
                                    <Loader2 className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-primary" />
                                )}
                            </div>

                            {/* Search Results Dropdown List */}
                            {searchResults.length > 0 && (
                                <div className="mt-2 p-2 rounded-xl bg-card border border-border shadow-md max-h-48 overflow-y-auto space-y-1">
                                    {searchResults.map((user) => (
                                        <div
                                            key={user.id}
                                            className="flex items-center justify-between p-2 rounded-lg hover:bg-secondary/60 transition-colors"
                                        >
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                <img
                                                    src={user.avatar}
                                                    alt={user.name}
                                                    className="w-7 h-7 rounded-full bg-secondary shrink-0"
                                                />
                                                <div className="min-w-0">
                                                    <p className="text-xs font-semibold text-foreground truncate">{user.name}</p>
                                                    <p className="text-[11px] text-muted-foreground truncate">{user.email} &middot; {user.jobTitle}</p>
                                                </div>
                                            </div>

                                            {user.isMember ? (
                                                <span className="text-[11px] font-medium text-muted-foreground px-2 py-0.5 rounded bg-secondary">
                                                    Already in group
                                                </span>
                                            ) : (
                                                <button
                                                    onClick={() => handleAddMember(user.id)}
                                                    disabled={isMemberActionLoading === user.id}
                                                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 disabled:opacity-50 transition-all"
                                                >
                                                    {isMemberActionLoading === user.id ? (
                                                        <>
                                                            <Loader2 className="h-3 w-3 animate-spin" />
                                                            <span>Adding...</span>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <UserPlus className="h-3 w-3" />
                                                            <span>Add</span>
                                                        </>
                                                    )}
                                                </button>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Current Member List */}
                        <div className="flex-1 overflow-y-auto pt-2 space-y-2 no-scrollbar">
                            <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">
                                Current Group Members ({selectedGroupForMembers.members?.length || 0})
                            </h3>

                            {isLoadingMembers ? (
                                <div className="flex items-center justify-center py-8 text-muted-foreground">
                                    <Loader2 className="h-5 w-5 animate-spin text-primary mr-2" />
                                    <span className="text-xs">Loading members...</span>
                                </div>
                            ) : !selectedGroupForMembers.members || selectedGroupForMembers.members.length === 0 ? (
                                <div className="text-center py-8 text-muted-foreground text-xs border border-dashed border-border rounded-xl p-4">
                                    No members in this group yet. Use the search box above to add team members.
                                </div>
                            ) : (
                                <div className="space-y-1.5">
                                    {selectedGroupForMembers.members.map((member) => (
                                        <div
                                            key={member.id}
                                            className="flex items-center justify-between p-2.5 rounded-xl bg-secondary/40 border border-border/50 hover:bg-secondary/70 transition-colors"
                                        >
                                            <div className="flex items-center gap-3 min-w-0">
                                                <img
                                                    src={member.avatar}
                                                    alt={member.name}
                                                    className="w-8 h-8 rounded-full bg-secondary shrink-0"
                                                />
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-2">
                                                        <p className="text-xs font-semibold text-foreground truncate">{member.name}</p>
                                                        {member.role === "admin" && (
                                                            <span className="px-1.5 py-0.2 rounded text-[10px] font-semibold bg-primary/10 text-primary border border-primary/20">
                                                                Admin
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="text-[11px] text-muted-foreground truncate">{member.email} &middot; {member.jobTitle}</p>
                                                </div>
                                            </div>

                                            <button
                                                onClick={() => handleRemoveMember(member.user_id)}
                                                disabled={isMemberActionLoading === member.user_id}
                                                className="flex items-center gap-1 p-1.5 px-2 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors disabled:opacity-50 text-xs"
                                                title="Remove user from group"
                                            >
                                                {isMemberActionLoading === member.user_id ? (
                                                    <>
                                                        <Loader2 className="h-3.5 w-3.5 animate-spin text-destructive" />
                                                        <span className="text-[11px] text-destructive">Removing...</span>
                                                    </>
                                                ) : (
                                                    <UserMinus className="h-3.5 w-3.5" />
                                                )}
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Modal Footer */}
                        <div className="pt-4 border-t border-border mt-4 flex justify-end shrink-0">
                            <button
                                onClick={() => setSelectedGroupForMembers(null)}
                                className="px-4 py-2 rounded-xl bg-secondary text-foreground text-xs font-semibold hover:bg-secondary/80 transition-all"
                            >
                                Done
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Confirmation Dialog for Group Deletion */}
            <ConfirmationDialog
                open={groupToDelete !== null}
                title={`Delete Group "${groupToDelete?.name}"?`}
                message="This group will be deleted. Targeted posts and announcements will no longer be restricted by this group. User memberships will be removed."
                confirmLabel={isDeleting ? "Deleting..." : "Delete Group"}
                cancelLabel="Cancel"
                onCancel={() => setGroupToDelete(null)}
                onConfirm={confirmDeleteGroup}
            />
        </div>
    );
}
