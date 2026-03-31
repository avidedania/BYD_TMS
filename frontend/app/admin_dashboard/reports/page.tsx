"use client";

import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FileText, Download, Calendar } from "lucide-react";
import { ExportHelpers } from "@/lib/export-utils";

type ReportType = 'tasks' | 'jobs' | 'employees' | 'time_tracking' | 'api_performance';

export default function ReportsPage() {
    const [selectedReport, setSelectedReport] = useState<ReportType>('tasks');
    const [loading, setLoading] = useState(false);
    const [reportData, setReportData] = useState<any[]>([]);

    const reports = [
        {
            id: 'tasks' as ReportType,
            title: 'Task Summary Report',
            description: 'Comprehensive overview of all tasks with status, priority, and assignments',
            icon: FileText,
        },
        {
            id: 'jobs' as ReportType,
            title: 'Job Status Report',
            description: 'Current status of all jobs and projects',
            icon: FileText,
        },
        {
            id: 'employees' as ReportType,
            title: 'Employee Directory',
            description: 'Complete list of employees with contact information',
            icon: FileText,
        },
        {
            id: 'time_tracking' as ReportType,
            title: 'Time Tracking Report',
            description: 'Hours logged by employees across all tasks',
            icon: Calendar,
        },
        {
            id: 'api_performance' as ReportType,
            title: 'API Performance (p95)',
            description: 'Endpoint latency, error rate, request count, payload size',
            icon: FileText,
        },
    ];

    const generateReport = async () => {
        setLoading(true);
        try {
            let endpoint = '';
            switch (selectedReport) {
                case 'tasks':
                    endpoint = '/api/tasks';
                    break;
                case 'jobs':
                    endpoint = '/api/jobs';
                    break;
                case 'employees':
                    endpoint = '/api/employees';
                    break;
                case 'time_tracking':
                    endpoint = '/api/time-entries';
                    break;
                case 'api_performance':
                    endpoint = '/api/performance-metrics?hours=24';
                    break;
            }

            const response = await fetch(endpoint);
            const data = await response.json();

            if (data.success) {
                setReportData(Array.isArray(data.data) ? data.data : []);
            }
        } catch (error) {
            console.error('Error generating report:', error);
        } finally {
            setLoading(false);
        }
    };

    const exportReport = (format: 'csv' | 'excel') => {
        if (reportData.length === 0) {
            alert('Please generate a report first');
            return;
        }
        if (selectedReport === 'api_performance') {
            alert('Export for API performance is not enabled yet.');
            return;
        }
        // Map report type to ExportHelpers key (time_tracking -> timeEntries)
        const exportKey = selectedReport === 'time_tracking' ? 'timeEntries' : selectedReport;
        ExportHelpers[exportKey](reportData, format);
    };

    const selectedReportInfo = reports.find(r => r.id === selectedReport);

    return (
        <div className="p-8 space-y-6">
            <div>
                <h1 className="text-3xl font-bold">Reports & Analytics</h1>
                <p className="text-muted-foreground">Generate and export detailed reports</p>
            </div>

            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
                {reports.map((report) => {
                    const Icon = report.icon;
                    return (
                        <Card
                            key={report.id}
                            className={`cursor-pointer transition-all ${selectedReport === report.id
                                    ? 'ring-2 ring-primary'
                                    : 'hover:bg-accent'
                                }`}
                            onClick={() => setSelectedReport(report.id)}
                        >
                            <CardHeader>
                                <div className="flex items-center justify-between">
                                    <Icon className="h-5 w-5 text-primary" />
                                    {selectedReport === report.id && (
                                        <div className="h-2 w-2 rounded-full bg-primary" />
                                    )}
                                </div>
                                <CardTitle className="text-base">{report.title}</CardTitle>
                                <CardDescription className="text-xs">
                                    {report.description}
                                </CardDescription>
                            </CardHeader>
                        </Card>
                    );
                })}
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Generate Report</CardTitle>
                    <CardDescription>
                        {selectedReportInfo?.description}
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="flex gap-4">
                        <Button
                            onClick={generateReport}
                            disabled={loading}
                            className="flex-1"
                        >
                            {loading ? 'Generating...' : 'Generate Report'}
                        </Button>
                    </div>

                    {reportData.length > 0 && (
                        <div className="space-y-4">
                            <div className="border rounded-lg p-4 bg-muted/50">
                                <p className="text-sm font-medium">
                                    Report Generated: {reportData.length} records
                                </p>
                                <p className="text-xs text-muted-foreground mt-1">
                                    {new Date().toLocaleString()}
                                </p>
                            </div>

                            <div className="flex gap-2">
                                <Button
                                    variant="outline"
                                    onClick={() => exportReport('csv')}
                                    className="flex-1"
                                >
                                    <Download className="h-4 w-4 mr-2" />
                                    Export as CSV
                                </Button>
                                <Button
                                    variant="outline"
                                    onClick={() => exportReport('excel')}
                                    className="flex-1"
                                >
                                    <Download className="h-4 w-4 mr-2" />
                                    Export as Excel
                                </Button>
                            </div>

                            <div className="border rounded-lg overflow-hidden">
                                <div className="max-h-96 overflow-auto">
                                    <table className="w-full text-sm">
                                        <thead className="bg-muted sticky top-0">
                                            <tr>
                                                {Object.keys(reportData[0] || {}).slice(0, 5).map((key) => (
                                                    <th key={key} className="text-left p-2 font-medium">
                                                        {key.replace(/_/g, ' ').toUpperCase()}
                                                    </th>
                                                ))}
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {reportData.slice(0, 10).map((row, idx) => (
                                                <tr key={idx} className="border-t">
                                                    {Object.values(row).slice(0, 5).map((value: any, i) => (
                                                        <td key={i} className="p-2">
                                                            {typeof value === 'object'
                                                                ? JSON.stringify(value)
                                                                : String(value).slice(0, 50)}
                                                        </td>
                                                    ))}
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                                {reportData.length > 10 && (
                                    <div className="p-2 bg-muted text-center text-xs text-muted-foreground">
                                        Showing 10 of {reportData.length} records. Export to see all data.
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
