"use client";

import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
    CheckCircle2, 
    Circle, 
    ArrowRight, 
    X,
    Users,
    Briefcase,
    ListTodo,
    Settings,
    Clock,
    FileText
} from "lucide-react";

interface WorkflowStep {
    step: number;
    title: string;
    description: string;
    icon: React.ReactNode;
    action?: {
        label: string;
        href: string;
    };
}

const workflowSteps: WorkflowStep[] = [
    {
        step: 1,
        title: "Setup Processes",
        description: "Define your workflow processes (e.g., Design, Copywriting, Review) and set hourly rates for each",
        icon: <Settings className="h-5 w-5" />,
        action: {
            label: "Go to Processes",
            href: "/admin_dashboard/processes"
        }
    },
    {
        step: 2,
        title: "Add Team Members",
        description: "Create employee accounts and assign them to departments",
        icon: <Users className="h-5 w-5" />,
        action: {
            label: "Add Employees",
            href: "/admin_dashboard/employees"
        }
    },
    {
        step: 3,
        title: "Add Clients",
        description: "Create client accounts for organizations you work with",
        icon: <Briefcase className="h-5 w-5" />,
        action: {
            label: "Add Clients",
            href: "/admin_dashboard/clients"
        }
    },
    {
        step: 4,
        title: "Create a Job",
        description: "Create a new job, assign it to a client, and select which processes are needed",
        icon: <FileText className="h-5 w-5" />,
        action: {
            label: "Create Job",
            href: "/admin_dashboard/jobs"
        }
    },
    {
        step: 5,
        title: "Create Tasks",
        description: "Break down the job into tasks, assign them to employees, and link them to processes",
        icon: <ListTodo className="h-5 w-5" />,
        action: {
            label: "Create Tasks",
            href: "/admin_dashboard/tasks"
        }
    },
    {
        step: 6,
        title: "Track Time & Progress",
        description: "Employees track time on tasks, and you monitor progress through dashboards",
        icon: <Clock className="h-5 w-5" />,
        action: {
            label: "View Time Tracking",
            href: "/admin_dashboard/time-tracking"
        }
    }
];

interface WorkflowGuideProps {
    onClose?: () => void;
    showCloseButton?: boolean;
}

export function WorkflowGuide({ onClose, showCloseButton = true }: WorkflowGuideProps) {
    const [currentStep, setCurrentStep] = useState(0);

    return (
        <Card className="w-full max-w-4xl mx-auto">
            <CardHeader>
                <div className="flex items-start justify-between">
                    <div>
                        <CardTitle className="text-2xl mb-2">Getting Started Guide</CardTitle>
                        <CardDescription>
                            Follow these steps to set up and use the Task Management System effectively
                        </CardDescription>
                    </div>
                    {showCloseButton && onClose && (
                        <Button variant="ghost" size="icon" onClick={onClose}>
                            <X className="h-4 w-4" />
                        </Button>
                    )}
                </div>
            </CardHeader>
            <CardContent className="space-y-6">
                {/* Progress Indicator */}
                <div className="flex items-center justify-between mb-6">
                    {workflowSteps.map((step, index) => (
                        <div key={step.step} className="flex items-center flex-1">
                            <div className="flex flex-col items-center flex-1">
                                <div className={`w-10 h-10 rounded-full flex items-center justify-center border-2 ${
                                    index <= currentStep 
                                        ? 'bg-primary text-primary-foreground border-primary' 
                                        : 'bg-muted border-muted-foreground/20'
                                }`}>
                                    {index < currentStep ? (
                                        <CheckCircle2 className="h-5 w-5" />
                                    ) : (
                                        <span className="text-sm font-semibold">{step.step}</span>
                                    )}
                                </div>
                                <p className="text-xs mt-2 text-center max-w-[80px] text-muted-foreground">
                                    {step.title.split(' ')[0]}
                                </p>
                            </div>
                            {index < workflowSteps.length - 1 && (
                                <div className={`flex-1 h-0.5 mx-2 ${
                                    index < currentStep ? 'bg-primary' : 'bg-muted'
                                }`} />
                            )}
                        </div>
                    ))}
                </div>

                {/* Current Step Details */}
                {workflowSteps[currentStep] && (
                    <div className="border rounded-lg p-6 bg-muted/50">
                        <div className="flex items-start gap-4">
                            <div className="p-3 rounded-lg bg-background">
                                {workflowSteps[currentStep].icon}
                            </div>
                            <div className="flex-1">
                                <div className="flex items-center gap-2 mb-2">
                                    <Badge variant="outline">Step {workflowSteps[currentStep].step}</Badge>
                                    <h3 className="text-lg font-semibold">{workflowSteps[currentStep].title}</h3>
                                </div>
                                <p className="text-muted-foreground mb-4">
                                    {workflowSteps[currentStep].description}
                                </p>
                                {workflowSteps[currentStep].action && (
                                    <Button 
                                        onClick={() => window.location.href = workflowSteps[currentStep].action!.href}
                                        variant="default"
                                    >
                                        {workflowSteps[currentStep].action!.label}
                                        <ArrowRight className="ml-2 h-4 w-4" />
                                    </Button>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* Navigation Buttons */}
                <div className="flex justify-between">
                    <Button
                        variant="outline"
                        onClick={() => setCurrentStep(Math.max(0, currentStep - 1))}
                        disabled={currentStep === 0}
                    >
                        Previous
                    </Button>
                    <div className="flex gap-2">
                        {workflowSteps.map((_, index) => (
                            <button
                                key={index}
                                onClick={() => setCurrentStep(index)}
                                className={`w-2 h-2 rounded-full ${
                                    index === currentStep ? 'bg-primary' : 'bg-muted'
                                }`}
                                aria-label={`Go to step ${index + 1}`}
                            />
                        ))}
                    </div>
                    <Button
                        onClick={() => setCurrentStep(Math.min(workflowSteps.length - 1, currentStep + 1))}
                        disabled={currentStep === workflowSteps.length - 1}
                    >
                        Next
                        <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                </div>

                {/* Quick Tips */}
                <div className="border-t pt-4">
                    <h4 className="text-sm font-semibold mb-2">Quick Tips:</h4>
                    <ul className="text-sm text-muted-foreground space-y-1 list-disc list-inside">
                        <li>Hourly rates are set per process, not per employee</li>
                        <li>Jobs can have multiple processes selected</li>
                        <li>Tasks must be linked to a process from the selected job processes</li>
                        <li>Employees track time on tasks, which calculates costs based on process rates</li>
                    </ul>
                </div>
            </CardContent>
        </Card>
    );
}
