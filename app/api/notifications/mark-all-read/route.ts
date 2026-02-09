import { createClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";

// PUT /api/notifications/mark-all-read - Mark all notifications as read
export async function PUT(request: NextRequest) {
    try {
        const supabase = await createClient();

        // Get current user
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError || !user) {
            return NextResponse.json(
                { success: false, error: "Unauthorized" },
                { status: 401 }
            );
        }

        // Update all unread notifications
        const { error } = await supabase
            .from("notifications")
            .update({
                read: true,
                // read_at: new Date().toISOString() // Schema doesn't have read_at, so removing it or we should have added it. Plan didn't specifiy read_at.
            })
            .eq("user_id", user.id)
            .eq("read", false);

        if (error) {
            console.error("Error marking all notifications as read:", error);
            return NextResponse.json(
                { success: false, error: error.message },
                { status: 500 }
            );
        }

        return NextResponse.json({
            success: true,
            message: "All notifications marked as read"
        });
    } catch (error: any) {
        console.error("Error in PUT /api/notifications/mark-all-read:", error);
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        );
    }
}
