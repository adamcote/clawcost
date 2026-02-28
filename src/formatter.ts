import chalk from 'chalk';
import { AnalysisResult } from './parser';
import { getModelPricing } from './pricing';

function formatDollars(amount: number): string {
  if (amount < 0.01) return `$${amount.toFixed(6)}`;
  if (amount < 1) return `$${amount.toFixed(4)}`;
  return `$${amount.toFixed(2)}`;
}

function formatTokens(count: number): string {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}K`;
  return count.toString();
}

function padRight(str: string, len: number): string {
  return str.length >= len ? str.substring(0, len) : str + ' '.repeat(len - str.length);
}

function padLeft(str: string, len: number): string {
  return str.length >= len ? str.substring(0, len) : ' '.repeat(len - str.length) + str;
}

function divider(char: string = '─', len: number = 60): string {
  return char.repeat(len);
}

export function formatAnalysis(result: AnalysisResult): string {
  const lines: string[] = [];

  lines.push('');
  lines.push(chalk.bold.cyan('  ⚡ TokenClaw — OpenClaw Token Cost Analyzer'));
  lines.push(chalk.gray(`  ${divider()}`));
  lines.push('');

  if (result.errors.length > 0) {
    for (const err of result.errors) {
      lines.push(chalk.yellow(`  ⚠  ${err}`));
    }
    lines.push('');
  }

  lines.push(chalk.bold.white('  COST OVERVIEW'));
  lines.push(chalk.gray(`  ${divider('─', 40)}`));
  lines.push(`  Total spend:        ${chalk.bold.red(formatDollars(result.totalCost))}`);
  lines.push(`  Total tokens:       ${chalk.white(formatTokens(result.totalTokens))}`);
  lines.push(`  Sessions analyzed:  ${chalk.white(result.sessions.length.toString())}`);
  const totalMessages = result.sessions.reduce((sum, s) => sum + s.messageCount, 0);
  const totalErrors = result.sessions.reduce((sum, s) => sum + s.errorCount, 0);
  lines.push(`  API calls:          ${chalk.white(totalMessages.toString())}`);
  if (totalErrors > 0) {
    lines.push(`  Errors:             ${chalk.red(totalErrors.toString())}`);
  }
  lines.push('');

  if (result.costByModel.size > 0) {
    lines.push(chalk.bold.white('  COST BY MODEL'));
    lines.push(chalk.gray(`  ${divider('─', 40)}`));
    const sortedModels = [...result.costByModel.entries()].sort((a, b) => b[1] - a[1]);
    for (const [model, cost] of sortedModels) {
      const tokens = result.tokensByModel.get(model) || 0;
      const pricing = getModelPricing(model);
      const tierLabel = pricing ? chalk.gray(`[${pricing.tier}]`) : chalk.gray('[unknown]');
      lines.push(
        `  ${padRight(model, 25)} ${padLeft(formatDollars(cost), 10)}  ${padLeft(formatTokens(tokens), 8)} tokens  ${tierLabel}`
      );
    }
    lines.push('');
  }

  if (result.costByDay.size > 0) {
    lines.push(chalk.bold.white('  DAILY SPEND'));
    lines.push(chalk.gray(`  ${divider('─', 40)}`));
    const sortedDays = [...result.costByDay.entries()].sort();
    for (const [day, cost] of sortedDays) {
      const bar = '█'.repeat(Math.max(1, Math.round((cost / Math.max(...result.costByDay.values())) * 20)));
      lines.push(`  ${padRight(day, 12)} ${padLeft(formatDollars(cost), 10)}  ${chalk.green(bar)}`);
    }
    if (sortedDays.length > 1) {
      const costs = sortedDays.map(([, c]) => c);
      const avg = costs.reduce((a, b) => a + b, 0) / costs.length;
      lines.push(chalk.gray(`  ${'─'.repeat(40)}`));
      lines.push(`  ${padRight('Daily avg', 12)} ${padLeft(formatDollars(avg), 10)}`);
      lines.push(`  ${padRight('Projected/mo', 12)} ${padLeft(formatDollars(avg * 30), 10)}  ${chalk.yellow('← your monthly burn rate')}`);
    }
    lines.push('');
  }

  if (result.systemPrompt) {
    const sp = result.systemPrompt;
    lines.push(chalk.bold.white('  SYSTEM PROMPT OVERHEAD'));
    lines.push(chalk.gray(`  ${divider('─', 40)}`));
    lines.push(`  Total system prompt:   ${chalk.yellow(sp.totalChars.toLocaleString())} chars (~${formatTokens(Math.round(sp.totalChars / 4))} tokens)`);
    lines.push(`  Project context:       ${sp.projectContextChars.toLocaleString()} chars`);
    lines.push(`  Framework overhead:    ${sp.nonProjectContextChars.toLocaleString()} chars`);
    lines.push('');

    if (sp.tools.length > 0) {
      lines.push(chalk.bold.gray('  Tool schemas (injected every API call):'));
      const sortedTools = [...sp.tools].sort((a, b) => b.totalChars - a.totalChars);
      for (const tool of sortedTools) {
        const pct = ((tool.totalChars / sp.totalChars) * 100).toFixed(1);
        lines.push(
          `    ${padRight(tool.name, 22)} ${padLeft(tool.totalChars.toLocaleString(), 7)} chars  ${chalk.gray(`(${pct}%)`)}`
        );
      }
      lines.push(
        chalk.yellow(`    ${'─'.repeat(38)}\n    TOTAL tool overhead:  ${padLeft(sp.toolsTotalChars.toLocaleString(), 7)} chars`)
      );
      lines.push('');
    }

    if (sp.skills.length > 0) {
      lines.push(chalk.bold.gray('  Skills loaded:'));
      for (const skill of sp.skills) {
        lines.push(`    ${padRight(skill.name, 22)} ${padLeft(skill.blockChars.toLocaleString(), 7)} chars`);
      }
      lines.push('');
    }

    if (sp.workspaceFiles.length > 0) {
      lines.push(chalk.bold.gray('  Workspace files injected:'));
      for (const file of sp.workspaceFiles) {
        const truncLabel = file.truncated ? chalk.red(' [TRUNCATED]') : '';
        lines.push(`    ${padRight(file.name, 22)} ${padLeft(file.injectedChars.toLocaleString(), 7)} chars${truncLabel}`);
      }
      lines.push('');
    }
  }

  if (result.heartbeatIntervalMs) {
    const intervalMin = result.heartbeatIntervalMs / 60000;
    lines.push(chalk.bold.white('  HEARTBEAT'));
    lines.push(chalk.gray(`  ${divider('─', 40)}`));
    lines.push(`  Interval: every ${intervalMin} minutes`);
    const checksPerDay = (24 * 60) / intervalMin;
    const checksPerMonth = checksPerDay * 30;
    const firstModel = result.sessions[0]?.models.values().next().value;
    if (firstModel) {
      const pricing = getModelPricing(firstModel);
      if (pricing && result.systemPrompt) {
        const promptTokens = Math.round(result.systemPrompt.totalChars / 4);
        const heartbeatCostPerCheck = (promptTokens / 1_000_000) * pricing.inputPerMillion;
        const monthlyCost = heartbeatCostPerCheck * checksPerMonth;
        lines.push(`  Checks/day:  ${checksPerDay.toFixed(0)}`);
        lines.push(`  Checks/month: ${checksPerMonth.toFixed(0)}`);
        lines.push(`  Est. cost/check: ${formatDollars(heartbeatCostPerCheck)} (${firstModel})`);
        lines.push(`  Est. monthly heartbeat cost: ${chalk.bold.red(formatDollars(monthlyCost))}`);
        const flashCost = (promptTokens / 1_000_000) * 0.1 * checksPerMonth;
        if (monthlyCost > flashCost * 2) {
          lines.push('');
          lines.push(chalk.yellow(`  💡 Switching heartbeats to Gemini Flash would cost ${formatDollars(flashCost)}/month`));
          lines.push(chalk.yellow(`     Savings: ${formatDollars(monthlyCost - flashCost)}/month (${((1 - flashCost / monthlyCost) * 100).toFixed(0)}% reduction)`));
        }
      }
    }
    lines.push('');
  }

  if (result.sessions.length > 0) {
    lines.push(chalk.bold.white('  SESSION BREAKDOWN'));
    lines.push(chalk.gray(`  ${divider('─', 40)}`));
    const sortedSessions = [...result.sessions].sort((a, b) => b.totalCost - a.totalCost);
    for (const session of sortedSessions.slice(0, 10)) {
      const shortId = session.sessionId.substring(0, 8);
      const models = [...session.models].join(', ');
      const errLabel = session.errorCount > 0 ? chalk.red(` [${session.errorCount} errors]`) : '';
      lines.push(
        `  ${chalk.gray(shortId)}  ${padLeft(formatDollars(session.totalCost), 10)}  ${padLeft(formatTokens(session.totalTokens), 8)} tokens  ${chalk.gray(models)}${errLabel}`
      );
    }
    if (sortedSessions.length > 10) {
      lines.push(chalk.gray(`  ... and ${sortedSessions.length - 10} more sessions`));
    }
    lines.push('');
  }

  lines.push(chalk.gray(`  ${divider()}`));
  lines.push(chalk.gray('  Run `tokenclaw recommend` for optimization suggestions'));
  lines.push('');

  return lines.join('\n');
}

export function formatAnalysisJson(result: AnalysisResult): string {
  return JSON.stringify(
    {
      totalCost: result.totalCost,
      totalTokens: result.totalTokens,
      costByModel: Object.fromEntries(result.costByModel),
      tokensByModel: Object.fromEntries(result.tokensByModel),
      costByDay: Object.fromEntries(result.costByDay),
      sessions: result.sessions.map((s) => ({
        id: s.sessionId, cost: s.totalCost, tokens: s.totalTokens,
        models: [...s.models], messages: s.messageCount, errors: s.errorCount,
      })),
      systemPrompt: result.systemPrompt,
      heartbeatIntervalMs: result.heartbeatIntervalMs,
    },
    null, 2
  );
}