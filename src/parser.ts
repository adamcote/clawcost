import * as fs from 'fs';
import * as path from 'path';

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

function findJsonlFiles(dir: string): string[] {
  const results: string[] = [];
  if (!fs.existsSync(dir)) return results;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...findJsonlFiles(fullPath));
    } else if (entry.name.endsWith('.jsonl') && !entry.name.startsWith('config-audit')) {
      results.push(fullPath);
    }
  }
  return results;
}

function parseSessionFile(filePath: string): SessionMessage[] {
  const messages: SessionMessage[] = [];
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
    } catch {
      // Skip malformed lines
    }
  }
  return messages;
}

function parseSessionsIndex(filePath: string): SystemPromptReport | null {
  if (!fs.existsSync(filePath)) return null;
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    const data = JSON.parse(content);
    const firstKey = Object.keys(data)[0];
    if (!firstKey) return null;
    const session = data[firstKey];
    const report = session?.systemPromptReport;
    if (!report) return null;

    const tools: ToolOverhead[] = (report.tools?.entries || []).map(
      (t: { name: string; summaryChars: number; schemaChars: number }) => ({
        name: t.name,
        summaryChars: t.summaryChars || 0,
        schemaChars: t.schemaChars || 0,
        totalChars: (t.summaryChars || 0) + (t.schemaChars || 0),
      })
    );
    const skills: SkillOverhead[] = (report.skills?.entries || []).map(
      (s: { name: string; blockChars: number }) => ({
        name: s.name,
        blockChars: s.blockChars || 0,
      })
    );
    const workspaceFiles: WorkspaceFileOverhead[] = (report.injectedWorkspaceFiles || []).map(
      (f: { name: string; injectedChars: number; truncated: boolean }) => ({
        name: f.name,
        injectedChars: f.injectedChars || 0,
        truncated: f.truncated || false,
      })
    );

    return {
      totalChars: report.systemPrompt?.chars || 0,
      projectContextChars: report.systemPrompt?.projectContextChars || 0,
      nonProjectContextChars: report.systemPrompt?.nonProjectContextChars || 0,
      tools,
      toolsTotalChars: report.tools?.schemaChars || 0,
      skills,
      skillsTotalChars: report.skills?.promptChars || 0,
      workspaceFiles,
      workspaceFilesTotalChars: workspaceFiles.reduce(
        (sum: number, f: WorkspaceFileOverhead) => sum + f.injectedChars, 0
      ),
    };
  } catch {
    return null;
  }
}

function parseGatewayLog(logDir: string): number | null {
  const possibleDirs = [logDir, '/tmp/openclaw'];
  for (const dir of possibleDirs) {
    if (!fs.existsSync(dir)) continue;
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
        } catch { /* skip */ }
      }
    }
  }
  return null;
}

export function analyzeOpenClawCosts(inputPath: string): AnalysisResult {
  const errors: string[] = [];
  const allMessages: SessionMessage[] = [];
  let sessionsDir = '';
  let sessionsIndexPath = '';
  let logsDir = '';

  if (inputPath.endsWith('.openclaw') || inputPath.includes('.openclaw')) {
    sessionsDir = path.join(inputPath, 'agents', 'main', 'sessions');
    sessionsIndexPath = path.join(sessionsDir, 'sessions.json');
    logsDir = path.join(inputPath, 'logs');
  } else if (fs.existsSync(path.join(inputPath, 'sample-session.jsonl'))) {
    sessionsDir = inputPath;
    sessionsIndexPath = path.join(inputPath, 'sample-sessions-index.json');
    logsDir = inputPath;
  } else {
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

  const sessionMap = new Map<string, SessionMessage[]>();
  for (const msg of allMessages) {
    const existing = sessionMap.get(msg.sessionId) || [];
    existing.push(msg);
    sessionMap.set(msg.sessionId, existing);
  }

  const sessions: SessionSummary[] = [];
  for (const [sessionId, messages] of sessionMap) {
    const summary: SessionSummary = {
      sessionId, messages, totalCost: 0,
      totalInputTokens: 0, totalOutputTokens: 0,
      totalCacheReadTokens: 0, totalCacheWriteTokens: 0,
      totalTokens: 0, models: new Set<string>(),
      providers: new Set<string>(),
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
      if (msg.hasError) summary.errorCount++;
    }
    sessions.push(summary);
  }

  const costByModel = new Map<string, number>();
  const tokensByModel = new Map<string, number>();
  const costByDay = new Map<string, number>();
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