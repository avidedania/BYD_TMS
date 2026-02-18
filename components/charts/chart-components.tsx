"use client";

import {
    BarChart,
    Bar,
    LineChart,
    Line,
    PieChart,
    Pie,
    Cell,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
    ResponsiveContainer,
} from "recharts";

// Color palette for charts
export const CHART_COLORS = {
    primary: "#3b82f6",
    secondary: "#8b5cf6",
    success: "#10b981",
    warning: "#f59e0b",
    danger: "#ef4444",
    info: "#06b6d4",
    purple: "#a855f7",
    pink: "#ec4899",
};

export const STATUS_COLORS = {
    pending: "#f59e0b",
    in_progress: "#3b82f6",
    completed: "#10b981",
    on_hold: "#6b7280",
};

// Base chart wrapper with consistent styling
interface ChartWrapperProps {
    children: React.ReactNode;
    height?: number;
}

export function ChartWrapper({ children, height = 300 }: ChartWrapperProps) {
    return (
        <ResponsiveContainer width="100%" height={height}>
            {children}
        </ResponsiveContainer>
    );
}

// Custom tooltip styling
export const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
        return (
            <div className="bg-popover border border-border rounded-lg shadow-lg p-3">
                <p className="font-medium text-sm mb-1">{label}</p>
                {payload.map((entry: any, index: number) => (
                    <p key={index} className="text-xs" style={{ color: entry.color }}>
                        {entry.name}: {entry.value}
                    </p>
                ))}
            </div>
        );
    }
    return null;
};

// Bar Chart Component
interface BarChartData {
    name: string;
    value: number;
    [key: string]: any;
}

interface SimpleBarChartProps {
    data: BarChartData[];
    dataKey: string;
    xAxisKey?: string;
    color?: string;
    height?: number;
}

export function SimpleBarChart({
    data,
    dataKey,
    xAxisKey = "name",
    color = CHART_COLORS.primary,
    height = 300,
}: SimpleBarChartProps) {
    return (
        <ChartWrapper height={height}>
            <BarChart data={data}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey={xAxisKey} className="text-xs" />
                <YAxis className="text-xs" />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey={dataKey} fill={color} radius={[4, 4, 0, 0]} />
            </BarChart>
        </ChartWrapper>
    );
}

// Multi-bar Chart Component
interface MultiBarChartProps {
    data: any[];
    bars: Array<{ dataKey: string; name: string; color: string }>;
    xAxisKey?: string;
    height?: number;
}

export function MultiBarChart({
    data,
    bars,
    xAxisKey = "name",
    height = 300,
}: MultiBarChartProps) {
    return (
        <ChartWrapper height={height}>
            <BarChart data={data}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey={xAxisKey} className="text-xs" />
                <YAxis className="text-xs" />
                <Tooltip content={<CustomTooltip />} />
                <Legend />
                {bars.map((bar) => (
                    <Bar
                        key={bar.dataKey}
                        dataKey={bar.dataKey}
                        name={bar.name}
                        fill={bar.color}
                        radius={[4, 4, 0, 0]}
                    />
                ))}
            </BarChart>
        </ChartWrapper>
    );
}

// Line Chart Component
interface LineChartData {
    name: string;
    value: number;
    [key: string]: any;
}

interface SimpleLineChartProps {
    data: LineChartData[];
    dataKey: string;
    xAxisKey?: string;
    color?: string;
    height?: number;
}

export function SimpleLineChart({
    data,
    dataKey,
    xAxisKey = "name",
    color = CHART_COLORS.primary,
    height = 300,
}: SimpleLineChartProps) {
    return (
        <ChartWrapper height={height}>
            <LineChart data={data}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey={xAxisKey} className="text-xs" />
                <YAxis className="text-xs" />
                <Tooltip content={<CustomTooltip />} />
                <Line
                    type="monotone"
                    dataKey={dataKey}
                    stroke={color}
                    strokeWidth={2}
                    dot={{ fill: color, r: 4 }}
                />
            </LineChart>
        </ChartWrapper>
    );
}

// Pie/Donut Chart Component
interface PieChartData {
    name: string;
    value: number;
    color?: string;
}

interface SimplePieChartProps {
    data: PieChartData[];
    innerRadius?: number;
    height?: number;
    showLegend?: boolean;
}

export function SimplePieChart({
    data,
    innerRadius = 0,
    height = 300,
    showLegend = true,
}: SimplePieChartProps) {
    const colors = [
        CHART_COLORS.primary,
        CHART_COLORS.success,
        CHART_COLORS.warning,
        CHART_COLORS.danger,
        CHART_COLORS.purple,
        CHART_COLORS.info,
    ];

    return (
        <ChartWrapper height={height}>
            <PieChart>
                <Pie
                    data={data}
                    cx="50%"
                    cy="50%"
                    innerRadius={innerRadius}
                    outerRadius={80}
                    paddingAngle={2}
                    dataKey="value"
                    label={({ name, percent }) =>
                        `${name} ${percent != null ? (percent * 100).toFixed(0) : 0}%`
                    }
                >
                    {data.map((entry, index) => (
                        <Cell
                            key={`cell-${index}`}
                            fill={entry.color || colors[index % colors.length]}
                        />
                    ))}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
                {showLegend && <Legend />}
            </PieChart>
        </ChartWrapper>
    );
}
