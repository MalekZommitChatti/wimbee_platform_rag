"use client";

import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "next/navigation";
import { User, Mail, Briefcase, Save, ArrowLeft, Upload, RefreshCcw } from "lucide-react";
import Link from "next/link";
import { uploadAvatar } from "@/actions/upload";
import { updateCurrentUserProfile } from "@/actions/user";

export default function ProfilePage() {
    const { currentUser, updateProfile, isAuthenticated, status } = useAuth();
    const router = useRouter();
    const isInitialized = useRef(false);
    const [isDirty, setIsDirty] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

    const fileInputRef = useRef<HTMLInputElement>(null);
    const [formData, setFormData] = useState({
        name: "",
        jobTitle: "",
        avatar: "",
    });

    useEffect(() => {
        if (currentUser && (!isInitialized.current || !isDirty)) {
            setFormData({
                name: currentUser.name || "",
                jobTitle: currentUser.jobTitle || "",
                avatar: currentUser.avatar || "",
            });
            isInitialized.current = true;
        }
    }, [currentUser, isDirty]);

    useEffect(() => {
        if (status === "unauthenticated") {
            router.push("/login");
        }
    }, [status, router]);

    if (status === "loading") {
        return (
            <div className="flex min-h-screen items-center justify-center bg-background">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
            </div>
        );
    }

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setIsDirty(true);
        setFormData((prev) => ({ ...prev, [name]: value }));
    };

    const handleGenerateAvatar = () => {
        setIsDirty(true);
        const randomSeed = Math.random().toString(36).substring(7);
        const newAvatar = `https://api.dicebear.com/7.x/avataaars/svg?seed=${randomSeed}`;
        setFormData(prev => ({ ...prev, avatar: newAvatar }));
    };

    const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !currentUser) return;

        setIsUploading(true);
        setMessage(null);

        try {
            const uploadFormData = new FormData();
            uploadFormData.append("file", file);
            
            const result = await uploadAvatar(uploadFormData);

            if (!result.success) {
                throw new Error(result.error);
            }

            setFormData(prev => ({ ...prev, avatar: result.url! }));
            setIsDirty(true);
            setMessage({ type: "success", text: "Image uploaded! Still need to save changes." });
        } catch (error: any) {
            console.error("Upload error:", error);
            setMessage({ type: "error", text: error.message || "Failed to upload image." });
        } finally {
            setIsUploading(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!currentUser) return;
        
        setIsSaving(true);
        setMessage(null);

        try {
            // Use the session-based update action for better reliability
            await updateCurrentUserProfile({
                name: formData.name,
                jobTitle: formData.jobTitle,
                image: formData.avatar
            });

            // Update local context for immediate UI feedback
            updateProfile(formData);
            setIsDirty(false);
            
            setMessage({ type: "success", text: "Profile updated successfully!" });
        } catch (error: any) {
            console.error("Update error:", error);
            setMessage({ type: "error", text: error.message || "Failed to update profile." });
        } finally {
            setIsSaving(false);
        }
    };

    if (!currentUser) return null;

    return (
        <div className="min-h-screen bg-background">
            <div className="mx-auto max-w-2xl">
                <div className="mb-8 flex items-center gap-4">
                    <Link
                        href="/"
                        className="rounded-full bg-secondary p-2 text-muted-foreground transition-colors hover:bg-secondary/80 hover:text-foreground"
                    >
                        <ArrowLeft className="h-5 w-5" />
                    </Link>
                    <h1 className="text-2xl font-bold text-foreground">Edit Profile</h1>
                </div>

                <div className="rounded-2xl border border-border bg-card p-8 shadow-sm">
                    <div className="mb-8 flex flex-col items-center gap-6">
                        <div className="relative group">
                            <div className="h-32 w-32 overflow-hidden rounded-full border-4 border-background shadow-xl">
                                <img
                                    src={formData.avatar || currentUser.avatar}
                                    alt="Profile Preview"
                                    className="h-full w-full object-cover"
                                />
                            </div>
                            {isUploading && (
                                <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50">
                                    <div className="h-6 w-6 animate-spin rounded-full border-2 border-white border-t-transparent"></div>
                                </div>
                            )}
                        </div>
                        
                        <div className="flex flex-wrap justify-center gap-3">
                            <input
                                type="file"
                                ref={fileInputRef}
                                onChange={handleUpload}
                                accept="image/*"
                                className="hidden"
                            />
                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                disabled={isUploading}
                                className="flex items-center gap-2 rounded-xl bg-secondary px-4 py-2 text-sm font-medium transition-colors hover:bg-secondary/80 disabled:opacity-50"
                            >
                                <Upload className="h-4 w-4" />
                                Upload Photo
                            </button>
                            <button
                                type="button"
                                onClick={handleGenerateAvatar}
                                className="flex items-center gap-2 rounded-xl bg-secondary px-4 py-2 text-sm font-medium transition-colors hover:bg-secondary/80"
                            >
                                <RefreshCcw className="h-4 w-4" />
                                Create Avatar
                            </button>
                        </div>

                        <div className="text-center">
                            <h2 className="text-xl font-semibold text-foreground">{currentUser.name}</h2>
                            <p className="text-sm text-muted-foreground">{currentUser.email}</p>
                        </div>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-6">
                        {message && (
                            <div
                                className={`rounded-lg p-4 text-sm ${message.type === "success"
                                    ? "bg-green-500/10 text-green-500"
                                    : "bg-red-500/10 text-red-500"
                                    }`}
                            >
                                {message.text}
                            </div>
                        )}

                        <div className="space-y-2">
                            <label htmlFor="name" className="text-sm font-medium text-foreground">
                                Full Name
                            </label>
                            <div className="relative">
                                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                                    <User className="h-5 w-5 text-muted-foreground" />
                                </div>
                                <input
                                    type="text"
                                    id="name"
                                    name="name"
                                    value={formData.name}
                                    onChange={handleChange}
                                    className="block w-full rounded-xl border border-border bg-secondary/50 py-2.5 pl-10 pr-3 text-sm text-foreground placeholder-muted-foreground focus:border-accent focus:ring-1 focus:ring-accent"
                                    placeholder="Your full name"
                                    required
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label htmlFor="jobTitle" className="text-sm font-medium text-foreground">
                                Job Title
                            </label>
                            <div className="relative">
                                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                                    <Briefcase className="h-5 w-5 text-muted-foreground" />
                                </div>
                                <input
                                    type="text"
                                    id="jobTitle"
                                    name="jobTitle"
                                    value={formData.jobTitle}
                                    onChange={handleChange}
                                    className="block w-full rounded-xl border border-border bg-secondary/50 py-2.5 pl-10 pr-3 text-sm text-foreground placeholder-muted-foreground focus:border-accent focus:ring-1 focus:ring-accent"
                                    placeholder="Your job title"
                                    required
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label htmlFor="email" className="text-sm font-medium text-foreground">
                                Email Address
                            </label>
                            <div className="relative">
                                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                                    <Mail className="h-5 w-5 text-muted-foreground" />
                                </div>
                                <input
                                    type="email"
                                    id="email"
                                    value={currentUser.email}
                                    disabled
                                    className="block w-full cursor-not-allowed rounded-xl border border-border bg-secondary/30 py-2.5 pl-10 pr-3 text-sm text-muted-foreground"
                                />
                            </div>
                            <p className="text-xs text-muted-foreground">Email cannot be changed</p>
                        </div>

                        <div className="space-y-2">
                            <label htmlFor="avatar" className="text-sm font-medium text-foreground">
                                Avatar URL
                            </label>
                            <input
                                type="text"
                                id="avatar"
                                name="avatar"
                                value={formData.avatar}
                                onChange={handleChange}
                                className="block w-full rounded-xl border border-border bg-secondary/50 py-2.5 px-3 text-sm text-foreground placeholder-muted-foreground focus:border-accent focus:ring-1 focus:ring-accent"
                                placeholder="https://..."
                            />
                            <p className="text-xs text-muted-foreground">
                                Enter a URL for your profile picture (e.g., from DiceBear or Gravatar)
                            </p>
                        </div>

                        <div className="pt-4">
                            <button
                                type="submit"
                                disabled={isSaving}
                                className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-semibold text-primary-foreground transition-all hover:bg-primary/90 disabled:opacity-50"
                            >
                                {isSaving ? (
                                    "Saving..."
                                ) : (
                                    <>
                                        <Save className="h-4 w-4" />
                                        Save Changes
                                    </>
                                )}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
}
