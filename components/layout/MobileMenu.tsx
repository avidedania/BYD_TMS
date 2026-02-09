"use client";

import { Sheet, SheetContent } from "@/components/ui/sheet";
import { ReactNode } from "react";

interface MobileMenuProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    children: ReactNode;
}

export function MobileMenu({ open, onOpenChange, children }: MobileMenuProps) {
    return (
        <Sheet open={open} onOpenChange={onOpenChange}>
            <SheetContent side="left" className="w-64 p-0">
                {children}
            </SheetContent>
        </Sheet>
    );
}
