import * as XLSX from 'xlsx';

/**
 * Export Utilities for CSV and Excel file generation
 */

// Convert array of objects to CSV string
export function convertToCSV(data: any[], headers?: string[]): string {
    if (!data || data.length === 0) {
        return '';
    }

    // Get headers from first object if not provided
    const csvHeaders = headers || Object.keys(data[0]);

    // Create header row
    const headerRow = csvHeaders.join(',');

    // Create data rows
    const dataRows = data.map(row => {
        return csvHeaders.map(header => {
            const value = row[header];

            // Handle null/undefined
            if (value === null || value === undefined) {
                return '';
            }

            // Handle strings with commas or quotes
            if (typeof value === 'string') {
                if (value.includes(',') || value.includes('"') || value.includes('\n')) {
                    return `"${value.replace(/"/g, '""')}"`;
                }
                return value;
            }

            // Handle dates
            if (value instanceof Date) {
                return value.toISOString();
            }

            // Handle objects/arrays
            if (typeof value === 'object') {
                return `"${JSON.stringify(value).replace(/"/g, '""')}"`;
            }

            return value;
        }).join(',');
    });

    return [headerRow, ...dataRows].join('\n');
}

// Download CSV file
export function downloadCSV(data: any[], filename: string, headers?: string[]) {
    const csv = convertToCSV(data, headers);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');

    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `${filename}.csv`);
    link.style.visibility = 'hidden';

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// Convert array of objects to Excel workbook
export function convertToExcel(data: any[], sheetName: string = 'Sheet1'): XLSX.WorkBook {
    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);

    return workbook;
}

// Download Excel file
export function downloadExcel(data: any[], filename: string, sheetName: string = 'Sheet1') {
    const workbook = convertToExcel(data, sheetName);
    XLSX.writeFile(workbook, `${filename}.xlsx`);
}

// Download Excel file with multiple sheets
export function downloadExcelMultiSheet(
    sheets: Array<{ name: string; data: any[] }>,
    filename: string
) {
    const workbook = XLSX.utils.book_new();

    sheets.forEach(sheet => {
        const worksheet = XLSX.utils.json_to_sheet(sheet.data);
        XLSX.utils.book_append_sheet(workbook, worksheet, sheet.name);
    });

    XLSX.writeFile(workbook, `${filename}.xlsx`);
}

// Format data for export (clean up objects, dates, etc.)
export function formatDataForExport(data: any[]): any[] {
    return data.map(row => {
        const formatted: any = {};

        Object.keys(row).forEach(key => {
            const value = row[key];

            // Skip null/undefined
            if (value === null || value === undefined) {
                formatted[key] = '';
                return;
            }

            // Format dates
            if (typeof value === 'string' && value.match(/^\d{4}-\d{2}-\d{2}T/)) {
                formatted[key] = new Date(value).toLocaleString();
                return;
            }

            // Convert objects to strings
            if (typeof value === 'object' && !(value instanceof Date)) {
                formatted[key] = JSON.stringify(value);
                return;
            }

            formatted[key] = value;
        });

        return formatted;
    });
}

// Generate filename with timestamp
export function generateFilename(prefix: string): string {
    const now = new Date();
    const timestamp = now.toISOString().replace(/[:.]/g, '-').slice(0, -5);
    return `${prefix}_${timestamp}`;
}

// Export helper for common entities
export const ExportHelpers = {
    // Export tasks
    tasks: (tasks: any[], format: 'csv' | 'excel' = 'csv') => {
        const formatted = formatDataForExport(tasks);
        const filename = generateFilename('tasks');

        if (format === 'csv') {
            downloadCSV(formatted, filename);
        } else {
            downloadExcel(formatted, filename, 'Tasks');
        }
    },

    // Export jobs
    jobs: (jobs: any[], format: 'csv' | 'excel' = 'csv') => {
        const formatted = formatDataForExport(jobs);
        const filename = generateFilename('jobs');

        if (format === 'csv') {
            downloadCSV(formatted, filename);
        } else {
            downloadExcel(formatted, filename, 'Jobs');
        }
    },

    // Export employees
    employees: (employees: any[], format: 'csv' | 'excel' = 'csv') => {
        const formatted = formatDataForExport(employees);
        const filename = generateFilename('employees');

        if (format === 'csv') {
            downloadCSV(formatted, filename);
        } else {
            downloadExcel(formatted, filename, 'Employees');
        }
    },

    // Export clients
    clients: (clients: any[], format: 'csv' | 'excel' = 'csv') => {
        const formatted = formatDataForExport(clients);
        const filename = generateFilename('clients');

        if (format === 'csv') {
            downloadCSV(formatted, filename);
        } else {
            downloadExcel(formatted, filename, 'Clients');
        }
    },

    // Export time entries
    timeEntries: (entries: any[], format: 'csv' | 'excel' = 'csv') => {
        const formatted = formatDataForExport(entries);
        const filename = generateFilename('time_entries');

        if (format === 'csv') {
            downloadCSV(formatted, filename);
        } else {
            downloadExcel(formatted, filename, 'Time Entries');
        }
    },
};
