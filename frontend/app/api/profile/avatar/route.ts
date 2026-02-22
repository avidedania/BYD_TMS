import { createClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";

// POST /api/profile/avatar - Upload user avatar
export async function POST(request: NextRequest) {
    try {
        const supabase = await createClient();
        const formData = await request.formData();
        const file = formData.get("file") as File;

        if (!file) {
            return NextResponse.json(
                { success: false, error: "File is required" },
                { status: 400 }
            );
        }

        // Validate file type
        const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
        if (!allowedTypes.includes(file.type)) {
            return NextResponse.json(
                { success: false, error: "Only image files are allowed" },
                { status: 400 }
            );
        }

        // Validate file size (2MB max)
        const maxSize = 2 * 1024 * 1024;
        if (file.size > maxSize) {
            return NextResponse.json(
                { success: false, error: "File size must be less than 2MB" },
                { status: 400 }
            );
        }

        // Get current user
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError || !user) {
            return NextResponse.json(
                { success: false, error: "Unauthorized" },
                { status: 401 }
            );
        }

        // Generate file path
        const fileExt = file.name.split('.').pop();
        const fileName = `${user.id}/avatar.${fileExt}`;

        // Upload to Supabase Storage
        const { data: uploadData, error: uploadError } = await supabase.storage
            .from('avatars')
            .upload(fileName, file, {
                contentType: file.type,
                upsert: true // Replace existing avatar
            });

        if (uploadError) {
            console.error("Error uploading avatar:", uploadError);
            return NextResponse.json(
                { success: false, error: uploadError.message },
                { status: 500 }
            );
        }

        // Get public URL
        const { data: { publicUrl } } = supabase.storage
            .from('avatars')
            .getPublicUrl(fileName);

        // Update user profile with avatar URL
        let tableName = null;
        const { data: admin } = await supabase.from("admins").select("id").eq("id", user.id).single();
        if (admin) tableName = "admins";

        if (!tableName) {
            const { data: employee } = await supabase.from("employees").select("id").eq("id", user.id).single();
            if (employee) tableName = "employees";
        }

        if (!tableName) {
            const { data: client } = await supabase.from("clients").select("id").eq("id", user.id).single();
            if (client) tableName = "clients";
        }

        if (tableName) {
            await supabase
                .from(tableName)
                .update({ avatar_url: publicUrl })
                .eq("id", user.id);
        }

        return NextResponse.json({
            success: true,
            data: {
                avatar_url: publicUrl,
                path: uploadData.path
            }
        });
    } catch (error: any) {
        console.error("Error in POST /api/profile/avatar:", error);
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        );
    }
}
