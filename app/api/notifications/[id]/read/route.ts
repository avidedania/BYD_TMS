import { createClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";

// PUT /api/notifications/[id]/read - Mark notification as read
export async function PUT(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const supabase = await createClient();
        const { id } = await params;

        // Get current user
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError || !user) {
            return NextResponse.json(
                { success: false, error: "Unauthorized" },
                { status: 401 }
            );
        }

        // Update notification
        const { error } = await supabase
            .from("notifications")
            .update({
                is_read: true,
                read_at: new Date().toISOString()
            })
            .eq("id", id)
            .eq("user_id", user.id); // Ensure user owns the notification

        if (error) {
            console.error("Error marking notification as read:", error);
            return NextResponse.json(
                { success: false, error: error.message },
                { status: 500 }
            );
        }

        return NextResponse.json({
            success: true,
            message: "Notification marked as read"
        });
    } catch (error: any) {
        console.error("Error in PUT /api/notifications/[id]/read:", error);
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        );
    }
}
