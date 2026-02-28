export interface ModelPricing {
    inputPerMillion: number;
    outputPerMillion: number;
    cacheReadPerMillion: number;
    cacheWritePerMillion: number;
    displayName: string;
    tier: 'premium' | 'standard' | 'budget' | 'free';
}
export declare const MODEL_PRICING: Record<string, ModelPricing>;
export declare function getModelPricing(modelId: string): ModelPricing | null;
export declare function calculateCost(modelId: string, inputTokens: number, outputTokens: number, cacheReadTokens?: number, cacheWriteTokens?: number): number;
