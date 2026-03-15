"use client";

import { cn } from "@/lib/utils";

export interface StepIndicatorProps {
    steps: { label: string }[];
    currentStep: number;
    className?: string;
}

export function StepIndicator({ steps, currentStep, className }: StepIndicatorProps) {
    return (
        <div className={cn("flex items-center justify-center gap-0", className)}>
            {steps.map((step, index) => {
                const isActive = index === currentStep;
                const isCompleted = index < currentStep;
                return (
                    <div key={index} className="flex items-center">
                        <div className="flex flex-col items-center">
                            <div
                                className={cn(
                                    "flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 text-sm font-semibold transition-colors",
                                    isActive && "border-primary bg-primary text-primary-foreground",
                                    isCompleted && "border-primary bg-primary text-primary-foreground",
                                    !isActive && !isCompleted && "border-muted-foreground/25 bg-background text-muted-foreground"
                                )}
                            >
                                {index + 1}
                            </div>
                            <span
                                className={cn(
                                    "mt-2 text-sm font-medium text-center max-w-[120px]",
                                    isActive && "text-foreground",
                                    isCompleted && "text-foreground",
                                    !isActive && !isCompleted && "text-muted-foreground"
                                )}
                            >
                                {step.label}
                            </span>
                        </div>
                        {index < steps.length - 1 && (
                            <div
                                className={cn(
                                    "mx-2 h-px w-12 min-w-[3rem] sm:w-16 flex-shrink-0",
                                    "bg-muted-foreground/20"
                                )}
                                aria-hidden
                            />
                        )}
                    </div>
                );
            })}
        </div>
    );
}
