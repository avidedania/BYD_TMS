import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const storage_path = searchParams.get("storage_path");

        if (!storage_path) {
            return NextResponse.json(
                { success: false, error: "storage_path is required" },
                { status: 400 }
            );
        }

        const supabase = createClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.SUPABASE_SERVICE_ROLE_KEY!,
            {
                auth: {
                    autoRefreshToken: false,
                    persistSession: false,
                },
            }
        );

        // Try different buckets
        const buckets = ["attachments", "task-attachments"];
        let signedUrl: string | null = null;

        for (const bucket of buckets) {
            try {
                const { data, error } = await supabase.storage
                    .from(bucket)
                    .createSignedUrl(storage_path, 3600); // 1 hour expiry

                if (!error && data?.signedUrl) {
                    signedUrl = data.signedUrl;
                    break;
                }
            } catch (e) {
                // Try next bucket
                continue;
            }
        }

        // If signed URL fails, try public URL
        if (!signedUrl) {
            const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
            signedUrl = `${supabaseUrl}/storage/v1/object/public/attachments/${storage_path}`;
        }

        return NextResponse.json({
            success: true,
            url: signedUrl,
        });
    } catch (error: any) {
        console.error("Error generating file URL:", error);
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        );
    }
}
