"use server";

import { supabase } from "@/lib/supabase";
import { auth } from "@/auth";

export async function uploadAvatar(formData: FormData) {
    try {
        const session = await auth();
        if (!session?.user) {
            throw new Error("Unauthorized");
        }

        const file = formData.get("file") as File;
        if (!file) {
            throw new Error("No file provided");
        }

        const fileExt = file.name.split('.').pop();
        const fileName = `${session.user.id}-${Math.random()}.${fileExt}`;
        const filePath = `avatars/${fileName}`;

        // Convert file to Buffer for server-side upload
        const bytes = await file.arrayBuffer();
        const buffer = Buffer.from(bytes);

        const { data, error: uploadError } = await supabase.storage
            .from('avatars')
            .upload(filePath, buffer, {
                contentType: file.type,
                upsert: true
            });

        if (uploadError) {
            throw uploadError;
        }

        const { data: { publicUrl } } = supabase.storage
            .from('avatars')
            .getPublicUrl(filePath);

        return { success: true, url: publicUrl };
    } catch (error: any) {
        console.error("[UPLOAD_ACTION_ERROR]", error);
        return { success: false, error: error.message || "Failed to upload image" };
    }
}
