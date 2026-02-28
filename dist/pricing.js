"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MODEL_PRICING = void 0;
exports.getModelPricing = getModelPricing;
exports.calculateCost = calculateCost;
exports.MODEL_PRICING = {
    'claude-opus-4-6': {
        inputPerMillion: 15,
        outputPerMillion: 75,
        cacheReadPerMillion: 1.5,
        cacheWritePerMillion: 3.75,
        displayName: 'Claude Opus 4.6',
        tier: 'premium',
    },
    'claude-sonnet-4-6': {
        inputPerMillion: 3,
        outputPerMillion: 15,
        cacheReadPerMillion: 0.3,
        cacheWritePerMillion: 3.75,
        displayName: 'Claude Sonnet 4.6',
        tier: 'standard',
    },
    'claude-haiku-4-5': {
        inputPerMillion: 0.8,
        outputPerMillion: 4,
        cacheReadPerMillion: 0.08,
        cacheWritePerMillion: 1,
        displayName: 'Claude Haiku 4.5',
        tier: 'budget',
    },
    'gpt-4o': {
        inputPerMillion: 2.5,
        outputPerMillion: 10,
        cacheReadPerMillion: 1.25,
        cacheWritePerMillion: 2.5,
        displayName: 'GPT-4o',
        tier: 'standard',
    },
    'gpt-4o-mini': {
        inputPerMillion: 0.15,
        outputPerMillion: 0.6,
        cacheReadPerMillion: 0.075,
        cacheWritePerMillion: 0.15,
        displayName: 'GPT-4o Mini',
        tier: 'budget',
    },
    'gemini-2.0-flash': {
        inputPerMillion: 0.1,
        outputPerMillion: 0.4,
        cacheReadPerMillion: 0.025,
        cacheWritePerMillion: 0.1,
        displayName: 'Gemini 2.0 Flash',
        tier: 'budget',
    },
    'minimax-m2.5': {
        inputPerMillion: 0.3,
        outputPerMillion: 1.2,
        cacheReadPerMillion: 0,
        cacheWritePerMillion: 0,
        displayName: 'MiniMax M2.5',
        tier: 'budget',
    },
    'kimi-k2.5': {
        inputPerMillion: 0.6,
        outputPerMillion: 2,
        cacheReadPerMillion: 0,
        cacheWritePerMillion: 0,
        displayName: 'Kimi K2.5',
        tier: 'budget',
    },
    'deepseek-r1': {
        inputPerMillion: 0.55,
        outputPerMillion: 2.19,
        cacheReadPerMillion: 0.14,
        cacheWritePerMillion: 0.55,
        displayName: 'DeepSeek R1',
        tier: 'budget',
    },
    'llama3.2:1b': {
        inputPerMillion: 0,
        outputPerMillion: 0,
        cacheReadPerMillion: 0,
        cacheWritePerMillion: 0,
        displayName: 'Llama 3.2 1B (Local)',
        tier: 'free',
    },
};
function getModelPricing(modelId) {
    if (exports.MODEL_PRICING[modelId]) {
        return exports.MODEL_PRICING[modelId];
    }
    for (const [key, pricing] of Object.entries(exports.MODEL_PRICING)) {
        if (modelId.startsWith(key) || modelId.includes(key)) {
            return pricing;
        }
    }
    return null;
}
function calculateCost(modelId, inputTokens, outputTokens, cacheReadTokens = 0, cacheWriteTokens = 0) {
    const pricing = getModelPricing(modelId);
    if (!pricing)
        return 0;
    return ((inputTokens / 1000000) * pricing.inputPerMillion +
        (outputTokens / 1000000) * pricing.outputPerMillion +
        (cacheReadTokens / 1000000) * pricing.cacheReadPerMillion +
        (cacheWriteTokens / 1000000) * pricing.cacheWritePerMillion);
}
//# sourceMappingURL=pricing.js.map