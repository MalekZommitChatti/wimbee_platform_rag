"use client";

import { useState, useEffect } from "react";
import { userService } from "@/services/UserService";
import { User, UserRole } from "@/types/types";
import { UserCog, Plus, Trash2, Edit, X, Shield, User as UserIcon } from "lucide-react";

export function UserManagement() {
    const [users, setUsers] = useState<User[]>([]);
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [selectedUser, setSelectedUser] = useState<User | null>(null);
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
        const loadedUsers = await userService.getAllUsers();
        setUsers(loadedUsers);
    };

    const handleAddUser = async () => {
        if (!formData.email || !formData.name || !formData.jobTitle || !formData.password) {
            alert("Please fill in all fields including password");
            return;
        }

        await userService.createUser({
            ...formData,
            avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${formData.name}`,
        });
        await loadUsers();
        setIsAddModalOpen(false);
        resetForm();
    };

    const handleEditUser = async () => {
        if (!selectedUser) return;

        await userService.updateUser(selectedUser.id, formData);
        await loadUsers();
        setIsEditModalOpen(false);
        setSelectedUser(null);
        resetForm();
    };

    const handleDeleteUser = async (id: string) => {
        if (confirm("Are you sure you want to delete this user?")) {
            const success = await userService.deleteUser(id);
            if (success) {
                await loadUsers();
            }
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
    };

    return (
        <div className="space-y-8">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-foreground">User Management</h1>
                    <p className="mt-2 text-muted-foreground">Manage user accounts and permissions</p>
                </div>
                <button
                    onClick={() => setIsAddModalOpen(true)}
                    className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-primary to-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-primary/20 transition-all hover:shadow-xl hover:shadow-primary/30"
                >
                    <Plus className="h-4 w-4" />
                    Add User
                </button>
            </div>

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
                        {users.map((user) => (
                            <tr key={user.id} className="hover:bg-secondary/30 transition-colors">
                                <td className="px-6 py-4">
                                    <div className="flex items-center gap-3">
                                        <img
                                            src={user.avatar}
                                            alt={user.name}
                                            className="h-10 w-10 rounded-full border border-border"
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
                                        >
                                            <Edit className="h-4 w-4" />
                                        </button>
                                        <button
                                            onClick={() => handleDeleteUser(user.id)}
                                            className="rounded-lg p-2 text-red-600 hover:bg-red-500/10 transition-colors"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Add User Modal */}
            {isAddModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
                    <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl">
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

                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-foreground">Name</label>
                                <input
                                    type="text"
                                    value={formData.name}
                                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                    className="mt-1 block w-full rounded-xl border border-border bg-background px-4 py-2 text-foreground"
                                    placeholder="John Doe"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-foreground">Email</label>
                                <input
                                    type="email"
                                    value={formData.email}
                                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                    className="mt-1 block w-full rounded-xl border border-border bg-background px-4 py-2 text-foreground"
                                    placeholder="john@example.com"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-foreground">Job Title</label>
                                <input
                                    type="text"
                                    value={formData.jobTitle}
                                    onChange={(e) => setFormData({ ...formData, jobTitle: e.target.value })}
                                    className="mt-1 block w-full rounded-xl border border-border bg-background px-4 py-2 text-foreground"
                                    placeholder="Software Engineer"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-foreground">Password</label>
                                <input
                                    type="password"
                                    value={formData.password}
                                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                    className="mt-1 block w-full rounded-xl border border-border bg-background px-4 py-2 text-foreground"
                                    placeholder="Initial password"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-foreground">Role</label>
                                <select
                                    value={formData.role}
                                    onChange={(e) => setFormData({ ...formData, role: e.target.value as UserRole })}
                                    className="mt-1 block w-full rounded-xl border border-border bg-background px-4 py-2 text-foreground"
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
                                        className="mt-1 block w-full rounded-xl border border-border bg-background px-4 py-2 text-foreground"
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
                                className="flex-1 rounded-xl border border-border bg-secondary px-4 py-2 text-sm font-semibold text-foreground hover:bg-secondary/80"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleAddUser}
                                className="flex-1 rounded-xl bg-gradient-to-r from-primary to-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-primary/20"
                            >
                                Add User
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Edit User Modal */}
            {isEditModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
                    <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl">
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

                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-foreground">Name</label>
                                <input
                                    type="text"
                                    value={formData.name}
                                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                    className="mt-1 block w-full rounded-xl border border-border bg-background px-4 py-2 text-foreground"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-foreground">Email</label>
                                <input
                                    type="email"
                                    value={formData.email}
                                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                    className="mt-1 block w-full rounded-xl border border-border bg-background px-4 py-2 text-foreground"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-foreground">Job Title</label>
                                <input
                                    type="text"
                                    value={formData.jobTitle}
                                    onChange={(e) => setFormData({ ...formData, jobTitle: e.target.value })}
                                    className="mt-1 block w-full rounded-xl border border-border bg-background px-4 py-2 text-foreground"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-foreground">Role</label>
                                <select
                                    value={formData.role}
                                    onChange={(e) => setFormData({ ...formData, role: e.target.value as UserRole })}
                                    className="mt-1 block w-full rounded-xl border border-border bg-background px-4 py-2 text-foreground"
                                >
                                    <option value="user">User</option>
                                    <option value="admin">Admin</option>
                                </select>
                            </div>
                        </div>

                        <div className="mt-6 flex gap-3">
                            <button
                                onClick={() => {
                                    setIsEditModalOpen(false);
                                    setSelectedUser(null);
                                    resetForm();
                                }}
                                className="flex-1 rounded-xl border border-border bg-secondary px-4 py-2 text-sm font-semibold text-foreground hover:bg-secondary/80"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleEditUser}
                                className="flex-1 rounded-xl bg-gradient-to-r from-primary to-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-primary/20"
                            >
                                Save Changes
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
