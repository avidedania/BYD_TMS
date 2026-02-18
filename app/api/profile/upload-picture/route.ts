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

        const fileExt = file.name.split(".").pop() || "jpg";
        const fileName = `${userId}-${Date.now()}.${fileExt}`;
        const filePath = `${userId}/${fileName}`;

        // Upload to Storage (service role bypasses RLS)
        const { data: uploadData, error: uploadError } = await supabase.storage
            .from("profile_pictures")
            .upload(filePath, file, {
                upsert: true, // Replace if exists
                contentType: file.type,
                cacheControl: '3600'
            });

        if (uploadError) {
            console.error("Storage upload error:", uploadError);
            // If bucket doesn't exist, provide helpful error
            if (uploadError.message?.includes('Bucket') || uploadError.message?.includes('not found')) {
                return NextResponse.json(
                    { success: false, error: "Storage bucket 'profile_pictures' not found. Please create it in Supabase Storage." },
                    { status: 500 }
                );
            }
            return NextResponse.json(
                { success: false, error: uploadError.message || "Failed to upload image to storage" },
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
        const { data: adminData, error: adminError } = await supabase
            .from('admins')
            .update(updates)
            .eq('id', userId)
            .select()
            .single();

        if (!adminError && adminData) {
            return NextResponse.json({
                success: true,
                data: { publicUrl },
            });
        }

        // Not an admin or error, try Employee
        const { data: empData, error: empError } = await supabase
            .from('employees')
            .update(updates)
            .eq('id', userId)
            .select()
            .single();

        if (!empError && empData) {
            return NextResponse.json({
                success: true,
                data: { publicUrl },
            });
        }

        // Not an employee, try Client
        const { data: clientData, error: clientError } = await supabase
            .from('clients')
            .update(updates)
            .eq('id', userId)
            .select()
            .single();

        if (clientError) {
            console.error("Failed to update profile picture in any table:", { adminError, empError, clientError });
            // Still return success since file was uploaded, but log the error
            return NextResponse.json({
                success: true,
                data: { publicUrl },
                warning: "Profile picture uploaded but database update may have failed"
            });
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
