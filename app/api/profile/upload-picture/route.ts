import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
    try {
        const formData = await request.formData();
        const file = formData.get("file") as File;
        const userIdHeader = request.headers.get("x-user-id");

        if (!file) {
            return NextResponse.json(
                { success: false, error: "No file uploaded" },
                { status: 400 }
            );
        }

        // Use Service Role Key to bypass RLS
        const supabase = createClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.SUPABASE_SERVICE_ROLE_KEY!
        );

        let userId = "";

        if (userIdHeader) {
            userId = userIdHeader;
        } else {
            return NextResponse.json(
                { success: false, error: "Unauthorized" },
                { status: 401 }
            );
        }

        // Validate file type
        if (!file.type.startsWith("image/")) {
            return NextResponse.json(
                { success: false, error: "Invalid file type. Please upload an image." },
                { status: 400 }
            );
        }

        // Validate file size (e.g., 5MB limit)
        if (file.size > 5 * 1024 * 1024) {
            return NextResponse.json(
                { success: false, error: "File size exceeds 5MB limit." },
                { status: 400 }
            );
        }

        const fileExt = file.name.split(".").pop();
        const fileName = `${userId}-${Date.now()}.${fileExt}`;
        const filePath = `${userId}/${fileName}`;

        // Upload to Storage
        const { error: uploadError } = await supabase.storage
            .from("profile_pictures")
            .upload(filePath, file);

        if (uploadError) {
            console.error("Storage upload error:", uploadError);
            return NextResponse.json(
                { success: false, error: "Failed to upload image" },
                { status: 500 }
            );
        }

        // Get Public URL
        const { data: { publicUrl } } = supabase.storage
            .from("profile_pictures")
            .getPublicUrl(filePath);

        // Update User Profile in DB
        const updates = { profile_picture_url: publicUrl, updated_at: new Date().toISOString() };

        // Try updating Admin
        const { error: adminError } = await supabase
            .from('admins')
            .update(updates)
            .eq('id', userId);

        if (adminError) {
            // Not an admin or error, try Employee
            const { error: empError } = await supabase
                .from('employees')
                .update(updates)
                .eq('id', userId);

            if (empError) {
                // Not an employee, try Client
                await supabase
                    .from('clients')
                    .update(updates)
                    .eq('id', userId);
            }
        }

        return NextResponse.json({
            success: true,
            data: { publicUrl },
        });

    } catch (error) {
        console.error("Profile picture upload error:", error);
        return NextResponse.json(
            { success: false, error: "Internal server error" },
            { status: 500 }
        );
    }
}
