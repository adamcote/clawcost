#!/usr/bin/env node

import { Command } from 'commander';
import * as path from 'path';
import * as os from 'os';
import { analyzeOpenClawCosts } from './parser';
import { formatAnalysis, formatAnalysisJson } from './formatter';

const program = new Command();

program
  .name('tokenclaw')
  .description('Analyze OpenClaw token costs and find optimization opportunities')
  .version('0.1.0');

program
  .command('analyze')
  .description('Analyze token costs from OpenClaw session logs')
  .option(
    '-p, --path <path>',
    'Path to OpenClaw data directory (~/.openclaw), sessions directory, or samples folder',
    path.join(os.homedir(), '.openclaw')
  )
  .option('--json', 'Output as JSON instead of formatted text')
  .action((options: { path: string; json?: boolean }) => {
    const targetPath = path.resolve(options.path);
    console.log('');
    if (!options.json) {
      console.log(`  Scanning: ${targetPath}`);
      console.log('');
    }
    try {
      const result = analyzeOpenClawCosts(targetPath);
      if (options.json) {
        console.log(formatAnalysisJson(result));
      } else {
        console.log(formatAnalysis(result));
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.error(`  Error: ${message}`);
      process.exit(1);
    }
  });

program.action(() => {
  program.help();
});

program.parse();