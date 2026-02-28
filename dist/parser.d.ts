export interface UsageData {
    input: number;
    output: number;
    cacheRead: number;
    cacheWrite: number;
    totalTokens: number;
    cost: {
        input: number;
        output: number;
        cacheRead: number;
        cacheWrite: number;
        total: number;
    };
}
export interface SessionMessage {
    sessionId: string;
    messageId: string;
    timestamp: string;
    role: 'user' | 'assistant';
    model: string;
    provider: string;
    usage: UsageData;
    stopReason: string;
    hasError: boolean;
    errorMessage?: string;
}
export interface SessionSummary {
    sessionId: string;
    messages: SessionMessage[];
    totalCost: number;
    totalInputTokens: number;
    totalOutputTokens: number;
    totalCacheReadTokens: number;
    totalCacheWriteTokens: number;
    totalTokens: number;
    models: Set<string>;
    providers: Set<string>;
    startTime: string;
    endTime: string;
    messageCount: number;
    errorCount: number;
}
export interface ToolOverhead {
    name: string;
    summaryChars: number;
    schemaChars: number;
    totalChars: number;
}
export interface SkillOverhead {
    name: string;
    blockChars: number;
}
export interface WorkspaceFileOverhead {
    name: string;
    injectedChars: number;
    truncated: boolean;
}
export interface SystemPromptReport {
    totalChars: number;
    projectContextChars: number;
    nonProjectContextChars: number;
    tools: ToolOverhead[];
    toolsTotalChars: number;
    skills: SkillOverhead[];
    skillsTotalChars: number;
    workspaceFiles: WorkspaceFileOverhead[];
    workspaceFilesTotalChars: number;
}
export interface AnalysisResult {
    sessions: SessionSummary[];
    totalCost: number;
    totalTokens: number;
    costByModel: Map<string, number>;
    tokensByModel: Map<string, number>;
    costByDay: Map<string, number>;
    systemPrompt: SystemPromptReport | null;
    heartbeatIntervalMs: number | null;
    errors: string[];
}
export declare function analyzeOpenClawCosts(inputPath: string): AnalysisResult;
