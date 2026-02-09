"use client";

import { useState } from "react";
import { SearchBar } from "@/components/search/SearchBar";
import { SearchResults } from "@/components/search/SearchResults";

export default function SearchPage() {
    const [results, setResults] = useState<any>({ tasks: [], jobs: [], clients: [] });
    const [query, setQuery] = useState("");
    const [loading, setLoading] = useState(false);

    const handleSearch = async (searchQuery: string) => {
        if (!searchQuery.trim()) {
            setResults({ tasks: [], jobs: [], clients: [] });
            setQuery("");
            return;
        }

        setLoading(true);
        setQuery(searchQuery);

        try {
            const response = await fetch(`/api/search?q=${encodeURIComponent(searchQuery)}&type=all`);
            const data = await response.json();

            if (data.success) {
                setResults(data.data);
            }
        } catch (error) {
            console.error("Error searching:", error);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="container max-w-4xl py-8 space-y-6">
            <div>
                <h1 className="text-3xl font-bold">Search</h1>
                <p className="text-muted-foreground mt-2">
                    Search across tasks, jobs, and clients
                </p>
            </div>

            <SearchBar
                onSearch={handleSearch}
                placeholder="Search tasks, jobs, clients..."
                loading={loading}
            />

            <SearchResults
                results={results}
                query={query}
                loading={loading}
            />
        </div>
    );
}
