"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2 } from "lucide-react";
import { ProfilePictureUpload } from "./ProfilePictureUpload";
import { PasswordChangeForm } from "./PasswordChangeForm";

const profileSchema = z.object({
    full_name: z.string().min(2, "Name must be at least 2 characters"),
    email: z.string().email().readonly(),
    phone: z.string().optional().nullable(),
    bio: z.string().optional().nullable(),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

interface UserProfileProps {
    // Optional props if we want to pass initial data, but component fetches it
}

import { useAuth } from "@/contexts/AuthContext";

export function UserProfile() {
    const { toast } = useToast();
    const { user, updateUser } = useAuth();
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [profile, setProfile] = useState<any>(null);

    const form = useForm<ProfileFormValues>({
        resolver: zodResolver(profileSchema),
        defaultValues: {
            full_name: "",
            email: "",
            phone: "",
            bio: "",
        },
    });

    useEffect(() => {
        if (user) {
            fetchProfile();
        }
    }, [user]);

    const fetchProfile = async () => {
        try {
            const headers: any = {};
            if (user?.id) {
                headers["x-user-id"] = user.id;
            }

            const response = await fetch("/api/profile", {
                headers: headers
            });
            const data = await response.json();

            if (data.success) {
                setProfile(data.data);
                form.reset({
                    full_name: data.data.full_name,
                    email: data.data.email,
                    phone: data.data.phone || "",
                    bio: data.data.bio || "",
                });
            } else {
                toast({
                    title: "Error",
                    description: "Failed to load profile",
                    variant: "destructive",
                });
            }
        } catch (error) {
            console.error("Fetch profile error:", error);
        } finally {
            setIsLoading(false);
        }
    };

    const onSubmit = async (data: ProfileFormValues) => {
        setIsSaving(true);
        try {
            const headers: any = { "Content-Type": "application/json" };
            if (user?.id) {
                headers["x-user-id"] = user.id;
            }

            const response = await fetch("/api/profile", {
                method: "PUT",
                headers: headers,
                body: JSON.stringify(data),
            });

            const result = await response.json();

            if (result.success) {
                toast({
                    title: "Success",
                    description: "Profile updated successfully.",
                });
                setProfile({ ...profile, ...data });
                // Update the auth context so header shows new name
                updateUser({ full_name: data.full_name });
            } else {
                throw new Error(result.error);
            }
        } catch (error: any) {
            toast({
                title: "Error",
                description: error.message || "Failed to update profile",
                variant: "destructive",
            });
        } finally {
            setIsSaving(false);
        }
    };

    const handlePictureUpdate = (newUrl: string) => {
        setProfile((prev: any) => ({ ...prev, profile_picture_url: newUrl }));
    };

    if (isLoading) {
        return <div className="flex justify-center p-8"><Loader2 className="h-8 w-8 animate-spin" /></div>;
    }

    return (
        <div className="max-w-2xl mx-auto space-y-6">
            <Card>
                <CardHeader>
                    <CardTitle>Profile Settings</CardTitle>
                    <CardDescription>Manage your account profile and picture.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-8">
                    {/* Profile Picture Section */}
                    <div className="flex flex-col items-center justify-center pb-6 border-b">
                        <ProfilePictureUpload
                            currentUrl={profile?.profile_picture_url}
                            fullName={profile?.full_name || "User"}
                            onUploadComplete={handlePictureUpdate}
                        />
                    </div>

                    {/* Profile Form */}
                    <Form {...form}>
                        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                            <FormField
                                control={form.control}
                                name="full_name"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Full Name</FormLabel>
                                        <FormControl>
                                            <Input placeholder="Your name" {...field} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />

                            <FormField
                                control={form.control}
                                name="email"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Email</FormLabel>
                                        <FormControl>
                                            <Input disabled {...field} className="bg-muted" />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />

                            <FormField
                                control={form.control}
                                name="phone"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Phone Number</FormLabel>
                                        <FormControl>
                                            <Input placeholder="+1234567890" {...field} value={field.value || ''} />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />

                            <FormField
                                control={form.control}
                                name="bio"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Bio</FormLabel>
                                        <FormControl>
                                            <Textarea
                                                placeholder="Tell us a little about yourself"
                                                className="resize-none"
                                                {...field}
                                                value={field.value || ''}
                                            />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />

                            <Button type="submit" disabled={isSaving}>
                                {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                Save Changes
                            </Button>
                        </form>
                    </Form>

                    {/* Change password - users can set their own password after login */}
                    <PasswordChangeForm />
                </CardContent>
            </Card>
        </div>
    );
}
