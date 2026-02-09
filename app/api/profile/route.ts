import { createClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";

// GET /api/profile - Get current user's profile
export async function GET(request: NextRequest) {
    try {
        const supabase = await createClient();
        const userIdHeader = request.headers.get("x-user-id");

        let userId = "";
        let authEmail = "";

        // First try standard Supabase Auth
        const { data: { user }, error: authError } = await supabase.auth.getUser();

        if (user) {
            userId = user.id;
            authEmail = user.email || "";
        } else if (userIdHeader) {
            // Fallback to custom auth header (for "Remove Auth" mode)
            userId = userIdHeader;
            // Fetch email from the user record later since we don't have auth user
        } else {
            return NextResponse.json(
                { success: false, error: "Unauthorized" },
                { status: 401 }
            );
        }

        // Check which table the user belongs to
        let profile = null;
        let userType = null;

        // Use a client with Service Role Key if we are using the custom header
        // This is necessary to bypass RLS since we aren't using Supabase Auth sessions
        let dbClient = supabase;
        if (userIdHeader && !user) {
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

        // Check admins
        const { data: admin } = await dbClient
            .from("admins")
            .select("*")
            .eq("id", userId)
            .single();

        if (admin) {
            profile = admin;
            userType = "admin";
        } else {
            // Check employees
            const { data: employee } = await dbClient
                .from("employees")
                .select("*")
                .eq("id", userId)
                .single();

            if (employee) {
                profile = employee;
                userType = "employee";
            } else {
                // Check clients
                const { data: client } = await dbClient
                    .from("clients")
                    .select("*")
                    .eq("id", userId)
                    .single();

                if (client) {
                    profile = client;
                    userType = "client";
                }
            }
        }

        if (!profile) {
            return NextResponse.json(
                { success: false, error: "Profile not found" },
                { status: 404 }
            );
        }

        return NextResponse.json({
            success: true,
            data: {
                ...profile,
                user_type: userType,
                auth_email: authEmail || profile.email // Use profile email if auth email is missing
            }
        });
    } catch (error: any) {
        console.error("Error in GET /api/profile:", error);
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        );
    }
}

// PUT /api/profile - Update current user's profile
export async function PUT(request: NextRequest) {
    try {
        const supabase = await createClient();
        const body = await request.json();
        const { full_name, email, phone, bio } = body;
        const userIdHeader = request.headers.get("x-user-id");

        let userId = "";

        // First try standard Supabase Auth
        const { data: { user }, error: authError } = await supabase.auth.getUser();

        if (user) {
            userId = user.id;
        } else if (userIdHeader) {
            userId = userIdHeader;
        } else {
            return NextResponse.json(
                { success: false, error: "Unauthorized" },
                { status: 401 }
            );
        }

        // Determine user type and table
        let tableName = null;

        // Use a client with Service Role Key if we are using the custom header
        let dbClient = supabase;
        if (userIdHeader && !user) {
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

        const { data: admin } = await dbClient.from("admins").select("id").eq("id", userId).single();
        if (admin) tableName = "admins";

        if (!tableName) {
            const { data: employee } = await dbClient.from("employees").select("id").eq("id", userId).single();
            if (employee) tableName = "employees";
        }

        if (!tableName) {
            const { data: client } = await dbClient.from("clients").select("id").eq("id", userId).single();
            if (client) tableName = "clients";
        }

        if (!tableName) {
            return NextResponse.json(
                { success: false, error: "User profile not found" },
                { status: 404 }
            );
        }

        // Update profile
        const updateData: any = {};
        if (full_name !== undefined) updateData.full_name = full_name;
        if (email !== undefined) updateData.email = email.toLowerCase();
        if (phone !== undefined) updateData.phone = phone;
        if (bio !== undefined) updateData.bio = bio;

        const { data, error } = await supabase
            .from(tableName)
            .update(updateData)
            .eq("id", userId)
            .select()
            .single();

        if (error) {
            console.error("Error updating profile:", error);
            return NextResponse.json(
                { success: false, error: error.message },
                { status: 500 }
            );
        }

        // If email changed, we can't easily update auth email without session, 
        // so we skip it or would need admin privileges. 
        // For now, we only update the profile table email.


        return NextResponse.json({ success: true, data });
    } catch (error: any) {
        console.error("Error in PUT /api/profile:", error);
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        );
    }
}
