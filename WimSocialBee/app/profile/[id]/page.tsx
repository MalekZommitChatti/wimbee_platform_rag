import Link from "next/link";
import { ArrowLeft, Briefcase, Mail, UserCircle } from "lucide-react";
import { getUserById } from "@/actions/user";

export default async function PublicProfilePage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    const user = await getUserById(id);

    if (!user || user.isPrivate) {
        return (
            <div className="min-h-screen bg-background px-6 py-10">
                <div className="mx-auto max-w-xl rounded-2xl border border-border bg-card p-8 text-center shadow-sm">
                    <h1 className="text-2xl font-bold text-foreground">Private profile</h1>
                    <p className="mt-3 text-sm text-muted-foreground">
                        This user has restricted their profile to accepted connections.
                    </p>
                    <Link
                        href="/"
                        className="mt-6 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
                    >
                        <ArrowLeft className="h-4 w-4" />
                        Back to feed
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-background px-6 py-8">
            <div className="mx-auto max-w-3xl">
                <Link
                    href="/"
                    className="mb-6 inline-flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                >
                    <ArrowLeft className="h-4 w-4" />
                    Back to feed
                </Link>

                <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
                    <div className="bg-gradient-to-r from-primary/10 via-secondary to-secondary/70 p-8">
                        <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left">
                            <div className="h-24 w-24 overflow-hidden rounded-full border-4 border-background bg-secondary shadow-lg">
                                <img
                                    src={user.avatar}
                                    alt={user.name}
                                    className="h-full w-full object-cover"
                                />
                            </div>

                            <div className="space-y-2">
                                <div className="inline-flex items-center gap-2 rounded-full bg-background/80 px-3 py-1 text-xs font-medium text-foreground">
                                    <UserCircle className="h-3.5 w-3.5" />
                                    {user.role === "admin" ? "Admin" : "Member"}
                                </div>
                                <h1 className="text-3xl font-bold text-foreground">{user.name}</h1>
                                <p className="text-base text-muted-foreground">{user.jobTitle || "Team member"}</p>
                            </div>
                        </div>
                    </div>

                    <div className="grid gap-4 p-6 sm:grid-cols-2">
                        <div className="rounded-xl border border-border bg-secondary/30 p-4">
                            <div className="mb-2 flex items-center gap-2 text-sm font-medium text-foreground">
                                <Mail className="h-4 w-4 text-primary" />
                                Email
                            </div>
                            <p className="text-sm text-muted-foreground">{user.email}</p>
                        </div>

                        <div className="rounded-xl border border-border bg-secondary/30 p-4">
                            <div className="mb-2 flex items-center gap-2 text-sm font-medium text-foreground">
                                <Briefcase className="h-4 w-4 text-primary" />
                                Role
                            </div>
                            <p className="text-sm text-muted-foreground">{user.jobTitle || "Not specified"}</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
