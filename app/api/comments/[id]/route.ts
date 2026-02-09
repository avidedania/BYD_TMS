import { createClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";

// PUT /api/comments/[id] - Update a comment
export async function PUT(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const supabase = await createClient();
        const { id } = params;
        const body = await request.json();
        const { comment_text } = body;

        // Validation
        if (!comment_text || comment_text.trim().length === 0) {
            return NextResponse.json(
                { success: false, error: "Comment text is required" },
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

        // Update comment (RLS will ensure user owns it)
        const { data, error } = await supabase
            .from("comments")
            .update({ comment_text: comment_text.trim() })
            .eq("id", id)
            .eq("user_id", user.id) // Extra check for ownership
            .select()
            .single();

        if (error) {
            console.error("Error updating comment:", error);
            return NextResponse.json(
                { success: false, error: error.message },
                { status: 500 }
            );
        }

        if (!data) {
            return NextResponse.json(
                { success: false, error: "Comment not found or unauthorized" },
                { status: 404 }
            );
        }

        return NextResponse.json({ success: true, data });
    } catch (error: any) {
        console.error("Error in PUT /api/comments/[id]:", error);
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        );
    }
}

// DELETE /api/comments/[id] - Delete a comment
export async function DELETE(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    try {
        const supabase = await createClient();
        const { id } = params;

        // Get current user
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError || !user) {
            return NextResponse.json(
                { success: false, error: "Unauthorized" },
                { status: 401 }
            );
        }

        // Delete comment (RLS will ensure user owns it)
        const { error } = await supabase
            .from("comments")
            .delete()
            .eq("id", id)
            .eq("user_id", user.id); // Extra check for ownership

        if (error) {
            console.error("Error deleting comment:", error);
            return NextResponse.json(
                { success: false, error: error.message },
                { status: 500 }
            );
        }

        return NextResponse.json({
            success: true,
            message: "Comment deleted successfully"
        });
    } catch (error: any) {
        console.error("Error in DELETE /api/comments/[id]:", error);
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        );
    }
}
