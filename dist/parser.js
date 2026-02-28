"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.analyzeOpenClawCosts = analyzeOpenClawCosts;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
function findJsonlFiles(dir) {
    const results = [];
    if (!fs.existsSync(dir))
        return results;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            results.push(...findJsonlFiles(fullPath));
        }
        else if (entry.name.endsWith('.jsonl') && !entry.name.startsWith('config-audit')) {
            results.push(fullPath);
        }
    }
    return results;
}
function parseSessionFile(filePath) {
    const messages = [];
    const content = fs.readFileSync(filePath, 'utf-8');
    const lines = content.split('\n').filter((line) => line.trim());
    let sessionId = '';
    for (const line of lines) {
        try {
            const entry = JSON.parse(line);
            if (entry.type === 'session' && entry.id) {
                sessionId = entry.id;
                continue;
            }
            if (entry.type === 'message' && entry.message?.role === 'assistant' && entry.message?.usage) {
                const msg = entry.message;
                const usage = msg.usage;
                messages.push({
                    sessionId: sessionId || path.basename(filePath, '.jsonl'),
                    messageId: entry.id || '',
                    timestamp: entry.timestamp || '',
                    role: 'assistant',
                    model: msg.model || 'unknown',
                    provider: msg.provider || 'unknown',
                    usage: {
                        input: usage.input || 0,
                        output: usage.output || 0,
                        cacheRead: usage.cacheRead || 0,
                        cacheWrite: usage.cacheWrite || 0,
                        totalTokens: usage.totalTokens || 0,
                        cost: {
                            input: usage.cost?.input || 0,
                            output: usage.cost?.output || 0,
                            cacheRead: usage.cost?.cacheRead || 0,
                            cacheWrite: usage.cost?.cacheWrite || 0,
                            total: usage.cost?.total || 0,
                        },
                    },
                    stopReason: msg.stopReason || '',
                    hasError: msg.stopReason === 'error',
                    errorMessage: msg.errorMessage,
                });
            }
        }
        catch {
            // Skip malformed lines
        }
    }
    return messages;
}
function parseSessionsIndex(filePath) {
    if (!fs.existsSync(filePath))
        return null;
    try {
        const content = fs.readFileSync(filePath, 'utf-8');
        const data = JSON.parse(content);
        const firstKey = Object.keys(data)[0];
        if (!firstKey)
            return null;
        const session = data[firstKey];
        const report = session?.systemPromptReport;
        if (!report)
            return null;
        const tools = (report.tools?.entries || []).map((t) => ({
            name: t.name,
            summaryChars: t.summaryChars || 0,
            schemaChars: t.schemaChars || 0,
            totalChars: (t.summaryChars || 0) + (t.schemaChars || 0),
        }));
        const skills = (report.skills?.entries || []).map((s) => ({
            name: s.name,
            blockChars: s.blockChars || 0,
        }));
        const workspaceFiles = (report.injectedWorkspaceFiles || []).map((f) => ({
            name: f.name,
            injectedChars: f.injectedChars || 0,
            truncated: f.truncated || false,
        }));
        return {
            totalChars: report.systemPrompt?.chars || 0,
            projectContextChars: report.systemPrompt?.projectContextChars || 0,
            nonProjectContextChars: report.systemPrompt?.nonProjectContextChars || 0,
            tools,
            toolsTotalChars: report.tools?.schemaChars || 0,
            skills,
            skillsTotalChars: report.skills?.promptChars || 0,
            workspaceFiles,
            workspaceFilesTotalChars: workspaceFiles.reduce((sum, f) => sum + f.injectedChars, 0),
        };
    }
    catch {
        return null;
    }
}
function parseGatewayLog(logDir) {
    const possibleDirs = [logDir, '/tmp/openclaw'];
    for (const dir of possibleDirs) {
        if (!fs.existsSync(dir))
            continue;
        const files = fs.readdirSync(dir).filter((f) => f.endsWith('.log'));
        for (const file of files) {
            const content = fs.readFileSync(path.join(dir, file), 'utf-8');
            const lines = content.split('\n');
            for (const line of lines) {
                try {
                    const entry = JSON.parse(line);
                    if (entry['1'] && typeof entry['1'] === 'object' && entry['1'].intervalMs) {
                        return entry['1'].intervalMs;
                    }
                }
                catch { /* skip */ }
            }
        }
    }
    return null;
}
function analyzeOpenClawCosts(inputPath) {
    const errors = [];
    const allMessages = [];
    let sessionsDir = '';
    let sessionsIndexPath = '';
    let logsDir = '';
    if (inputPath.endsWith('.openclaw') || inputPath.includes('.openclaw')) {
        sessionsDir = path.join(inputPath, 'agents', 'main', 'sessions');
        sessionsIndexPath = path.join(sessionsDir, 'sessions.json');
        logsDir = path.join(inputPath, 'logs');
    }
    else if (fs.existsSync(path.join(inputPath, 'sample-session.jsonl'))) {
        sessionsDir = inputPath;
        sessionsIndexPath = path.join(inputPath, 'sample-sessions-index.json');
        logsDir = inputPath;
    }
    else {
        sessionsDir = inputPath;
        sessionsIndexPath = path.join(inputPath, 'sessions.json');
        logsDir = inputPath;
    }
    const jsonlFiles = findJsonlFiles(sessionsDir);
    if (jsonlFiles.length === 0) {
        errors.push(`No session JSONL files found in ${sessionsDir}`);
    }
    for (const file of jsonlFiles) {
        const messages = parseSessionFile(file);
        allMessages.push(...messages);
    }
    const sessionMap = new Map();
    for (const msg of allMessages) {
        const existing = sessionMap.get(msg.sessionId) || [];
        existing.push(msg);
        sessionMap.set(msg.sessionId, existing);
    }
    const sessions = [];
    for (const [sessionId, messages] of sessionMap) {
        const summary = {
            sessionId, messages, totalCost: 0,
            totalInputTokens: 0, totalOutputTokens: 0,
            totalCacheReadTokens: 0, totalCacheWriteTokens: 0,
            totalTokens: 0, models: new Set(),
            providers: new Set(),
            startTime: messages[0]?.timestamp || '',
            endTime: messages[messages.length - 1]?.timestamp || '',
            messageCount: messages.length, errorCount: 0,
        };
        for (const msg of messages) {
            summary.totalCost += msg.usage.cost.total;
            summary.totalInputTokens += msg.usage.input;
            summary.totalOutputTokens += msg.usage.output;
            summary.totalCacheReadTokens += msg.usage.cacheRead;
            summary.totalCacheWriteTokens += msg.usage.cacheWrite;
            summary.totalTokens += msg.usage.totalTokens;
            summary.models.add(msg.model);
            summary.providers.add(msg.provider);
            if (msg.hasError)
                summary.errorCount++;
        }
        sessions.push(summary);
    }
    const costByModel = new Map();
    const tokensByModel = new Map();
    const costByDay = new Map();
    let totalCost = 0;
    let totalTokens = 0;
    for (const msg of allMessages) {
        costByModel.set(msg.model, (costByModel.get(msg.model) || 0) + msg.usage.cost.total);
        tokensByModel.set(msg.model, (tokensByModel.get(msg.model) || 0) + msg.usage.totalTokens);
        const day = msg.timestamp.split('T')[0] || 'unknown';
        costByDay.set(day, (costByDay.get(day) || 0) + msg.usage.cost.total);
        totalCost += msg.usage.cost.total;
        totalTokens += msg.usage.totalTokens;
    }
    const systemPrompt = parseSessionsIndex(sessionsIndexPath);
    const heartbeatIntervalMs = parseGatewayLog(logsDir);
    return { sessions, totalCost, totalTokens, costByModel, tokensByModel, costByDay, systemPrompt, heartbeatIntervalMs, errors };
}
//# sourceMappingURL=parser.js.map