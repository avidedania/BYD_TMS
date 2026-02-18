import { createClient } from "@/lib/supabase/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

// PUT /api/profile/password - Change user password (works with or without Supabase session)
export async function PUT(request: NextRequest) {
    try {
        const body = await request.json();
        const { current_password, new_password } = body;
        const userIdHeader = request.headers.get("x-user-id");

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

        const supabase = await createClient();
        const serviceSupabase = createSupabaseClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.SUPABASE_SERVICE_ROLE_KEY!,
            { auth: { autoRefreshToken: false, persistSession: false } }
        );

        let userId: string;
        let email: string;

        // Prefer Supabase Auth session if present
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (user?.email) {
            userId = user.id;
            email = user.email;
        } else if (userIdHeader) {
            // Custom auth: look up user by id to get email
            userId = userIdHeader;
            const [adminRes, empRes, clientRes] = await Promise.all([
                serviceSupabase.from("admins").select("email").eq("id", userId).single(),
                serviceSupabase.from("employees").select("email").eq("id", userId).single(),
                serviceSupabase.from("clients").select("email").eq("id", userId).single(),
            ]);
            const record = adminRes.data ?? empRes.data ?? clientRes.data;
            if (!record?.email) {
                return NextResponse.json(
                    { success: false, error: "User not found" },
                    { status: 404 }
                );
            }
            email = record.email;
        } else {
            return NextResponse.json(
                { success: false, error: "Unauthorized" },
                { status: 401 }
            );
        }

        // Verify current password by signing in (anon key so sign-in works)
        const anonSupabase = createSupabaseClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
            { auth: { autoRefreshToken: false, persistSession: false } }
        );
        const { error: signInError } = await anonSupabase.auth.signInWithPassword({
            email,
            password: current_password,
        });

        if (signInError) {
            return NextResponse.json(
                { success: false, error: "Current password is incorrect" },
                { status: 400 }
            );
        }

        // Update password via Admin API
        const { error: updateError } = await serviceSupabase.auth.admin.updateUserById(
            userId,
            { password: new_password }
        );

        if (updateError) {
            console.error("Error updating password:", updateError);
            return NextResponse.json(
                { success: false, error: updateError.message },
                { status: 500 }
            );
        }

        return NextResponse.json({
            success: true,
            message: "Password updated successfully",
        });
    } catch (error: any) {
        console.error("Error in PUT /api/profile/password:", error);
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        );
    }
}
