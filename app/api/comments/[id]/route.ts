import { createClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";

// PUT /api/comments/[id] - Update a comment
export async function PUT(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const supabase = await createClient();
        const { id } = await params;
        const body = await request.json();
        const { comment_text } = body;

        // Validation
        if (!comment_text || comment_text.trim().length === 0) {
            return NextResponse.json(
                { success: false, error: "Comment text is required" },
                { status: 400 }
            );
        }

        // Get current user - try Supabase Auth first, then fallback to header
        let userId: string | null = null;
        const { data: { user }, error: userError } = await supabase.auth.getUser();
        
        if (user) {
            userId = user.id;
        } else {
            // Fallback: try to get user ID from header (for custom auth)
            const userIdHeader = request.headers.get("x-user-id");
            if (userIdHeader) {
                userId = userIdHeader;
            }
        }

        if (!userId) {
            return NextResponse.json(
                { success: false, error: "Unauthorized" },
                { status: 401 }
            );
        }

        // Use service role client if we don't have a Supabase session (for custom auth)
        let dbClient = supabase;
        if (!user) {
            const { createClient: createServiceClient } = require('@supabase/supabase-js');
            dbClient = createServiceClient(
                process.env.NEXT_PUBLIC_SUPABASE_URL!,
                process.env.SUPABASE_SERVICE_ROLE_KEY!,
                {
                    auth: {
                        autoRefreshToken: false,
                        persistSession: false
                    }
                }
            );
        }

        // Update comment (RLS will ensure user owns it)
        const { data, error } = await dbClient
            .from("comments")
            .update({ comment_text: comment_text.trim() })
            .eq("id", id)
            .eq("user_id", userId) // Extra check for ownership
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
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const supabase = await createClient();
        const { id } = await params;

        // Get current user - try Supabase Auth first, then fallback to header
        let userId: string | null = null;
        const { data: { user }, error: userError } = await supabase.auth.getUser();
        
        if (user) {
            userId = user.id;
        } else {
            // Fallback: try to get user ID from header (for custom auth)
            const userIdHeader = request.headers.get("x-user-id");
            if (userIdHeader) {
                userId = userIdHeader;
            }
        }

        if (!userId) {
            return NextResponse.json(
                { success: false, error: "Unauthorized" },
                { status: 401 }
            );
        }

        // Use service role client if we don't have a Supabase session (for custom auth)
        let dbClient = supabase;
        if (!user) {
            const { createClient: createServiceClient } = require('@supabase/supabase-js');
            dbClient = createServiceClient(
                process.env.NEXT_PUBLIC_SUPABASE_URL!,
                process.env.SUPABASE_SERVICE_ROLE_KEY!,
                {
                    auth: {
                        autoRefreshToken: false,
                        persistSession: false
                    }
                }
            );
        }

        // Delete comment (RLS will ensure user owns it)
        const { error } = await dbClient
            .from("comments")
            .delete()
            .eq("id", id)
            .eq("user_id", userId); // Extra check for ownership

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
