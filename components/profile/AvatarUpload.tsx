"use client";

import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Upload, Loader2, User } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

interface AvatarUploadProps {
    currentAvatarUrl?: string;
    userName: string;
    onUploadComplete: (avatarUrl: string) => void;
}

export function AvatarUpload({ currentAvatarUrl, userName, onUploadComplete }: AvatarUploadProps) {
    const { toast } = useToast();
    const [uploading, setUploading] = useState(false);
    const [previewUrl, setPreviewUrl] = useState(currentAvatarUrl);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const getInitials = () => {
        return userName
            .split(' ')
            .map(n => n[0])
            .join('')
            .toUpperCase()
            .slice(0, 2);
    };

    const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // Validate file type
        if (!file.type.startsWith('image/')) {
            toast({
                title: "Invalid file type",
                description: "Please select an image file",
                variant: "destructive",
            });
            return;
        }

        // Validate file size (2MB)
        if (file.size > 2 * 1024 * 1024) {
            toast({
                title: "File too large",
                description: "Image must be less than 2MB",
                variant: "destructive",
            });
            return;
        }

        // Show preview
        const reader = new FileReader();
        reader.onloadend = () => {
            setPreviewUrl(reader.result as string);
        };
        reader.readAsDataURL(file);

        // Upload
        setUploading(true);
        try {
            const formData = new FormData();
            formData.append("file", file);

            const response = await fetch("/api/profile/avatar", {
                method: "POST",
                body: formData,
            });

            const data = await response.json();

            if (!data.success) {
                throw new Error(data.error || "Failed to upload avatar");
            }

            toast({
                title: "Success",
                description: "Avatar updated successfully",
            });

            onUploadComplete(data.data.avatar_url);
        } catch (error: any) {
            console.error("Error uploading avatar:", error);
            toast({
                title: "Upload failed",
                description: error.message,
                variant: "destructive",
            });
            setPreviewUrl(currentAvatarUrl);
        } finally {
            setUploading(false);
        }
    };

    return (
        <div className="flex flex-col items-center gap-4">
            <Avatar className="h-32 w-32">
                <AvatarImage src={previewUrl} alt={userName} />
                <AvatarFallback className="text-2xl">
                    {getInitials()}
                </AvatarFallback>
            </Avatar>

            <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileSelect}
                className="hidden"
                disabled={uploading}
            />

            <Button
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
            >
                {uploading ? (
                    <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Uploading...
                    </>
                ) : (
                    <>
                        <Upload className="mr-2 h-4 w-4" />
                        Change Avatar
                    </>
                )}
            </Button>
            <p className="text-xs text-muted-foreground">
                Max size: 2MB. Formats: JPG, PNG, GIF, WebP
            </p>
        </div>
    );
}
