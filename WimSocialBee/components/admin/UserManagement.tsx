"use client";

import { useState, useEffect } from "react";
import { userService } from "@/services/UserService";
import { User, UserRole } from "@/types/types";
import { UserCog, Plus, Trash2, Edit, X, Shield, User as UserIcon, Loader2, CheckCircle2, AlertCircle, Users } from "lucide-react";
import { ConfirmationDialog, FeedbackMessage } from "@/components/ui/Feedback";
import { MetricCard } from "@/components/ui/charts";

export function UserManagement() {
    const [users, setUsers] = useState<User[]>([]);
    const [isLoadingUsers, setIsLoadingUsers] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [page, setPage] = useState(1);
    const pageSize = 8;
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [selectedUser, setSelectedUser] = useState<User | null>(null);
    const [pageFeedback, setPageFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);
    const [modalFeedback, setModalFeedback] = useState<string | null>(null);
    const [userToDelete, setUserToDelete] = useState<string | null>(null);
    const [formData, setFormData] = useState({
        email: "",
        name: "",
        password: "",
        category: "Public",
        role: "user" as UserRole,
        jobTitle: "",
    });

    useEffect(() => {
        loadUsers();
    }, []);

    const loadUsers = async () => {
        setIsLoadingUsers(true);
        try {
            const loadedUsers = await userService.getAllUsers();
            setUsers(loadedUsers);
        } catch (err: any) {
            console.error("Failed to load users:", err);
            setPageFeedback({ type: "error", message: "Failed to load users. Please refresh the page." });
        } finally {
            setIsLoadingUsers(false);
        }
    };

    // derived paginated users
    const totalPages = Math.max(1, Math.ceil(users.length / pageSize));
    const paginatedUsers = users.slice((page - 1) * pageSize, page * pageSize);

    useEffect(() => {
        if (page > totalPages) setPage(totalPages);
    }, [users.length, totalPages, page]);

    const handleAddUser = async () => {
        if (!formData.email || !formData.name || !formData.jobTitle || !formData.password) {
            setModalFeedback("Please fill in all required fields including password.");
            return;
        }

        setIsSubmitting(true);
        setModalFeedback(null);
        try {
            await userService.createUser({
                ...formData,
                avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(formData.name)}`,
            });
            await loadUsers();
            setIsAddModalOpen(false);
            resetForm();
            setPageFeedback({ type: "success", message: `User "${formData.name}" added successfully.` });
        } catch (err: any) {
            console.error("Failed to add user:", err);
            setModalFeedback(err?.message || "Failed to create user. Please verify the email and details.");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleEditUser = async () => {
        if (!selectedUser) return;
        if (!formData.name || !formData.email || !formData.jobTitle) {
            setModalFeedback("Name, Email, and Job Title cannot be empty.");
            return;
        }

        setIsSubmitting(true);
        setModalFeedback(null);
        try {
            const updated = await userService.updateUser(selectedUser.id, {
                name: formData.name,
                email: formData.email,
                role: formData.role,
                category: formData.role === "admin" ? "Top Management" : formData.category,
                jobTitle: formData.jobTitle,
            });

            if (!updated) {
                throw new Error("Update returned no data.");
            }

            await loadUsers();
            setIsEditModalOpen(false);
            setSelectedUser(null);
            resetForm();
            setPageFeedback({ type: "success", message: `User "${formData.name}" updated successfully.` });
        } catch (err: any) {
            console.error("Failed to update user:", err);
            setModalFeedback(err?.message || "Failed to update user. Please try again.");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDeleteUser = async (id: string) => {
        setIsDeleting(true);
        try {
            const success = await userService.deleteUser(id);
            if (success) {
                await loadUsers();
                setPageFeedback({ type: "success", message: "User deleted successfully." });
            } else {
                setPageFeedback({ type: "error", message: "Failed to delete user." });
            }
        } catch (err: any) {
            console.error("Delete error:", err);
            setPageFeedback({ type: "error", message: err?.message || "Failed to delete user." });
        } finally {
            setIsDeleting(false);
            setUserToDelete(null);
        }
    };

    const openEditModal = (user: User) => {
        setSelectedUser(user);
        setFormData({
            email: user.email,
            name: user.name,
            password: "",
            category: user.category || "Public",
            role: user.role,
            jobTitle: user.jobTitle,
        });
        setModalFeedback(null);
        setIsEditModalOpen(true);
    };

    const resetForm = () => {
        setFormData({
            email: "",
            name: "",
            password: "",
            category: "Public",
            role: "user",
            jobTitle: "",
        });
        setModalFeedback(null);
    };

    return (
        <div className="space-y-8">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-foreground">User Management</h1>
                    <p className="mt-2 text-muted-foreground">Manage user accounts, roles, and permissions</p>
                </div>
                <button
                    onClick={() => {
                        resetForm();
                        setIsAddModalOpen(true);
                    }}
                    className="flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/20 transition-all hover:bg-blue-700 hover:shadow-primary/40 active:scale-95 w-full sm:w-auto"
                >
                    <Plus className="h-4 w-4" />
                    Add User
                </button>
            </div>

            {/* Quick Metrics */}
            {!isLoadingUsers && users.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <MetricCard
                        title="Total Members"
                        value={users.length}
                        sublabel="Registered platform users"
                        icon={Users}
                        iconColor="text-primary bg-primary/10"
                    />
                    <MetricCard
                        title="Administrators"
                        value={users.filter((u) => u.role === "admin").length}
                        sublabel="System admin privileges"
                        icon={Shield}
                        iconColor="text-amber-500 bg-amber-500/10"
                    />
                    <MetricCard
                        title="Departments"
                        value={new Set(users.map((u) => u.category || "Public")).size}
                        sublabel="Active enterprise categories"
                        icon={UserCog}
                        iconColor="text-violet-500 bg-violet-500/10"
                    />
                </div>
            )}

            {/* In-page Feedback Banner */}
            {pageFeedback && (
                <div
                    className={`flex items-center justify-between rounded-xl border p-4 transition-all animate-in fade-in slide-in-from-top-2 ${
                        pageFeedback.type === "success"
                            ? "border-green-500/20 bg-green-500/10 text-green-700 dark:text-green-400"
                            : "border-red-500/20 bg-red-500/10 text-red-700 dark:text-red-400"
                    }`}
                >
                    <div className="flex items-center gap-3">
                        {pageFeedback.type === "success" ? (
                            <CheckCircle2 className="h-5 w-5 shrink-0" />
                        ) : (
                            <AlertCircle className="h-5 w-5 shrink-0" />
                        )}
                        <span className="text-sm font-medium">{pageFeedback.message}</span>
                    </div>
                    <button
                        onClick={() => setPageFeedback(null)}
                        className="rounded-lg p-1 hover:bg-black/5 dark:hover:bg-white/5"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>
            )}

            <div className="rounded-2xl border border-border bg-card overflow-hidden">
                <table className="w-full">
                    <thead className="bg-secondary/50">
                        <tr>
                            <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">User</th>
                            <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">Email</th>
                            <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">Role</th>
                            <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">Category</th>
                            <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">Job Title</th>
                            <th className="px-6 py-4 text-right text-sm font-semibold text-foreground">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                        {isLoadingUsers ? (
                            <tr>
                                <td colSpan={6} className="px-6 py-16 text-center">
                                    <div className="flex flex-col items-center justify-center gap-3">
                                        <Loader2 className="h-8 w-8 animate-spin text-primary" />
                                        <span className="text-sm font-medium text-muted-foreground">
                                            Loading users...
                                        </span>
                                    </div>
                                </td>
                            </tr>
                        ) : paginatedUsers.length === 0 ? (
                            <tr>
                                <td colSpan={6} className="px-6 py-12 text-center text-sm text-muted-foreground">
                                    No users found. Click "Add User" to create one.
                                </td>
                            </tr>
                        ) : (
                            paginatedUsers.map((user) => (
                                <tr key={user.id} className="hover:bg-secondary/30 transition-colors">
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-3">
                                            <img
                                                src={user.avatar}
                                                alt={user.name}
                                                className="h-10 w-10 rounded-full border border-border object-cover"
                                            />
                                            <span className="font-medium text-foreground">{user.name}</span>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 text-sm text-muted-foreground">{user.email}</td>
                                    <td className="px-6 py-4">
                                        {user.role === "admin" ? (
                                            <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 px-3 py-1 text-xs font-semibold text-white">
                                                <Shield className="h-3 w-3" />
                                                Admin
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-foreground">
                                                <UserIcon className="h-3 w-3" />
                                                User
                                            </span>
                                        )}
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary border border-primary/20">
                                            {user.category || "Public"}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 text-sm text-muted-foreground">{user.jobTitle}</td>
                                    <td className="px-6 py-4">
                                        <div className="flex items-center justify-end gap-2">
                                            <button
                                                onClick={() => openEditModal(user)}
                                                className="rounded-lg p-2 text-primary hover:bg-primary/10 transition-colors"
                                                title="Edit user"
                                            >
                                                <Edit className="h-4 w-4" />
                                            </button>
                                            <button
                                                onClick={() => setUserToDelete(user.id)}
                                                className="rounded-lg p-2 text-red-600 hover:bg-red-500/10 transition-colors"
                                                title="Delete user"
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {/* Pagination Controls */}
            {!isLoadingUsers && users.length > 0 && (
                <div className="mt-4 flex items-center justify-between">
                    <div className="text-sm text-muted-foreground">
                        Showing {(page - 1) * pageSize + 1} - {Math.min(page * pageSize, users.length)} of {users.length}
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                            disabled={page === 1}
                            className="rounded-lg px-3 py-1 text-sm border border-border bg-card disabled:opacity-50 hover:bg-secondary transition-colors"
                        >
                            Previous
                        </button>
                        <div className="hidden sm:flex items-center gap-1">
                            {Array.from({ length: totalPages }).map((_, i) => (
                                <button
                                    key={i}
                                    onClick={() => setPage(i + 1)}
                                    className={`px-3 py-1 rounded-lg text-sm transition-colors ${
                                        page === i + 1
                                            ? "bg-primary text-primary-foreground font-semibold"
                                            : "bg-card border border-border hover:bg-secondary"
                                    }`}
                                >
                                    {i + 1}
                                </button>
                            ))}
                        </div>
                        <button
                            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                            disabled={page === totalPages}
                            className="rounded-lg px-3 py-1 text-sm border border-border bg-card disabled:opacity-50 hover:bg-secondary transition-colors"
                        >
                            Next
                        </button>
                    </div>
                </div>
            )}

            {/* Add User Modal */}
            {isAddModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
                    <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl animate-in zoom-in-95 duration-200">
                        <div className="mb-4 flex items-center justify-between">
                            <h2 className="text-2xl font-bold text-foreground">Add New User</h2>
                            <button
                                onClick={() => {
                                    setIsAddModalOpen(false);
                                    resetForm();
                                }}
                                className="rounded-lg p-1 text-muted-foreground hover:bg-secondary"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        {modalFeedback && (
                            <div className="mb-4">
                                <FeedbackMessage
                                    message={modalFeedback}
                                    variant="validation"
                                    onDismiss={() => setModalFeedback(null)}
                                />
                            </div>
                        )}

                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-foreground">Name</label>
                                <input
                                    type="text"
                                    value={formData.name}
                                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                    className="mt-1 block w-full rounded-xl border border-border bg-background px-4 py-2 text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                                    placeholder="John Doe"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-foreground">Email</label>
                                <input
                                    type="email"
                                    value={formData.email}
                                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                    className="mt-1 block w-full rounded-xl border border-border bg-background px-4 py-2 text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                                    placeholder="john@example.com"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-foreground">Job Title</label>
                                <input
                                    type="text"
                                    value={formData.jobTitle}
                                    onChange={(e) => setFormData({ ...formData, jobTitle: e.target.value })}
                                    className="mt-1 block w-full rounded-xl border border-border bg-background px-4 py-2 text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                                    placeholder="Software Engineer"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-foreground">Password</label>
                                <input
                                    type="password"
                                    value={formData.password}
                                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                    className="mt-1 block w-full rounded-xl border border-border bg-background px-4 py-2 text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                                    placeholder="Initial password"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-foreground">Role</label>
                                <select
                                    value={formData.role}
                                    onChange={(e) => setFormData({ ...formData, role: e.target.value as UserRole })}
                                    className="mt-1 block w-full rounded-xl border border-border bg-background px-4 py-2 text-foreground focus:border-primary focus:outline-none"
                                >
                                    <option value="user">User</option>
                                    <option value="admin">Admin</option>
                                </select>
                            </div>
                            {formData.role === "user" && (
                                <div>
                                    <label className="block text-sm font-medium text-foreground">Category</label>
                                    <select
                                        value={formData.category}
                                        onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                                        className="mt-1 block w-full rounded-xl border border-border bg-background px-4 py-2 text-foreground focus:border-primary focus:outline-none"
                                    >
                                        <option value="Top Management">Top Management</option>
                                        <option value="Operation">Operation</option>
                                        <option value="HR">HR</option>
                                        <option value="Sales">Sales</option>
                                        <option value="Finance">Finance</option>
                                        <option value="Public">Public</option>
                                    </select>
                                </div>
                            )}
                        </div>

                        <div className="mt-6 flex gap-3">
                            <button
                                onClick={() => {
                                    setIsAddModalOpen(false);
                                    resetForm();
                                }}
                                disabled={isSubmitting}
                                className="flex-1 rounded-xl border border-border bg-secondary px-4 py-2 text-sm font-semibold text-foreground hover:bg-secondary/80 disabled:opacity-50"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleAddUser}
                                disabled={isSubmitting}
                                className="flex-1 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/20 active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2"
                            >
                                {isSubmitting ? (
                                    <>
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                        <span>Adding...</span>
                                    </>
                                ) : (
                                    "Add User"
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Edit User Modal */}
            {isEditModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
                    <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl animate-in zoom-in-95 duration-200">
                        <div className="mb-4 flex items-center justify-between">
                            <h2 className="text-2xl font-bold text-foreground">Edit User</h2>
                            <button
                                onClick={() => {
                                    setIsEditModalOpen(false);
                                    setSelectedUser(null);
                                    resetForm();
                                }}
                                className="rounded-lg p-1 text-muted-foreground hover:bg-secondary"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        {modalFeedback && (
                            <div className="mb-4">
                                <FeedbackMessage
                                    message={modalFeedback}
                                    variant="validation"
                                    onDismiss={() => setModalFeedback(null)}
                                />
                            </div>
                        )}

                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-foreground">Name</label>
                                <input
                                    type="text"
                                    value={formData.name}
                                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                    className="mt-1 block w-full rounded-xl border border-border bg-background px-4 py-2 text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-foreground">Email</label>
                                <input
                                    type="email"
                                    value={formData.email}
                                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                    className="mt-1 block w-full rounded-xl border border-border bg-background px-4 py-2 text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-foreground">Job Title</label>
                                <input
                                    type="text"
                                    value={formData.jobTitle}
                                    onChange={(e) => setFormData({ ...formData, jobTitle: e.target.value })}
                                    className="mt-1 block w-full rounded-xl border border-border bg-background px-4 py-2 text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-foreground">Role</label>
                                <select
                                    value={formData.role}
                                    onChange={(e) => setFormData({ ...formData, role: e.target.value as UserRole })}
                                    className="mt-1 block w-full rounded-xl border border-border bg-background px-4 py-2 text-foreground focus:border-primary focus:outline-none"
                                >
                                    <option value="user">User</option>
                                    <option value="admin">Admin</option>
                                </select>
                            </div>
                            {formData.role === "user" && (
                                <div>
                                    <label className="block text-sm font-medium text-foreground">Category</label>
                                    <select
                                        value={formData.category}
                                        onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                                        className="mt-1 block w-full rounded-xl border border-border bg-background px-4 py-2 text-foreground focus:border-primary focus:outline-none"
                                    >
                                        <option value="Top Management">Top Management</option>
                                        <option value="Operation">Operation</option>
                                        <option value="HR">HR</option>
                                        <option value="Sales">Sales</option>
                                        <option value="Finance">Finance</option>
                                        <option value="Public">Public</option>
                                    </select>
                                </div>
                            )}
                        </div>

                        <div className="mt-6 flex gap-3">
                            <button
                                onClick={() => {
                                    setIsEditModalOpen(false);
                                    setSelectedUser(null);
                                    resetForm();
                                }}
                                disabled={isSubmitting}
                                className="flex-1 rounded-xl border border-border bg-secondary px-4 py-2 text-sm font-semibold text-foreground hover:bg-secondary/80 disabled:opacity-50"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleEditUser}
                                disabled={isSubmitting}
                                className="flex-1 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/20 active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2"
                            >
                                {isSubmitting ? (
                                    <>
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                        <span>Saving...</span>
                                    </>
                                ) : (
                                    "Save Changes"
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <ConfirmationDialog
                open={userToDelete !== null}
                title="Delete user?"
                message="This user account and its access will be permanently removed."
                confirmLabel={isDeleting ? "Deleting..." : "Delete user"}
                onCancel={() => !isDeleting && setUserToDelete(null)}
                onConfirm={() => userToDelete && !isDeleting && handleDeleteUser(userToDelete)}
            />
        </div>
    );
}
