#!/usr/bin/env node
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
const commander_1 = require("commander");
const path = __importStar(require("path"));
const os = __importStar(require("os"));
const parser_1 = require("./parser");
const formatter_1 = require("./formatter");
const program = new commander_1.Command();
program
    .name('tokenclaw')
    .description('Analyze OpenClaw token costs and find optimization opportunities')
    .version('0.1.0');
program
    .command('analyze')
    .description('Analyze token costs from OpenClaw session logs')
    .option('-p, --path <path>', 'Path to OpenClaw data directory (~/.openclaw), sessions directory, or samples folder', path.join(os.homedir(), '.openclaw'))
    .option('--json', 'Output as JSON instead of formatted text')
    .action((options) => {
    const targetPath = path.resolve(options.path);
    console.log('');
    if (!options.json) {
        console.log(`  Scanning: ${targetPath}`);
        console.log('');
    }
    try {
        const result = (0, parser_1.analyzeOpenClawCosts)(targetPath);
        if (options.json) {
            console.log((0, formatter_1.formatAnalysisJson)(result));
        }
        else {
            console.log((0, formatter_1.formatAnalysis)(result));
        }
    }
    catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error(`  Error: ${message}`);
        process.exit(1);
    }
});
program.action(() => {
    program.help();
});
program.parse();
//# sourceMappingURL=index.js.map