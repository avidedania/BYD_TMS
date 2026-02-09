import { createClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";

// PUT /api/profile/password - Change user password
export async function PUT(request: NextRequest) {
    try {
        const supabase = await createClient();
        const body = await request.json();
        const { current_password, new_password } = body;

        // Validation
        if (!current_password || !new_password) {
            return NextResponse.json(
                { success: false, error: "Current password and new password are required" },
                { status: 400 }
            );
        }

        if (new_password.length < 6) {
            return NextResponse.json(
                { success: false, error: "New password must be at least 6 characters" },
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

        // Verify current password by attempting to sign in
        const { error: signInError } = await supabase.auth.signInWithPassword({
            email: user.email!,
            password: current_password
        });

        if (signInError) {
            return NextResponse.json(
                { success: false, error: "Current password is incorrect" },
                { status: 400 }
            );
        }

        // Update password
        const { error: updateError } = await supabase.auth.updateUser({
            password: new_password
        });

        if (updateError) {
            console.error("Error updating password:", updateError);
            return NextResponse.json(
                { success: false, error: updateError.message },
                { status: 500 }
            );
        }

        return NextResponse.json({
            success: true,
            message: "Password updated successfully"
        });
    } catch (error: any) {
        console.error("Error in PUT /api/profile/password:", error);
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        );
    }
}
