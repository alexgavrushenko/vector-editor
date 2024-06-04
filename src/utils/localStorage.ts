import type { VectorPipeline } from '../types/vector';
import { generateVectorToml, parseVectorToml } from './tomlParser';

const STORAGE_KEY = 'vector-pipeline-editor-state';

export const savePipelineToStorage = async (pipeline: VectorPipeline): Promise<void> => {
  try {
    const tomlContent = generateVectorToml(pipeline);
    localStorage.setItem(STORAGE_KEY, tomlContent);
  } catch (error) {}
};

export const loadPipelineFromStorage = async (): Promise<VectorPipeline | null> => {
  try {
    const tomlContent = localStorage.getItem(STORAGE_KEY);
    if (!tomlContent) {
      return null;
    }
    return await parseVectorToml(tomlContent);
  } catch (error) {
    localStorage.removeItem(STORAGE_KEY);
    return null;
  }
};

export const clearPipelineStorage = (): void => {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (error) {}
};

export const hasPipelineInStorage = (): boolean => {
  try {
    return localStorage.getItem(STORAGE_KEY) !== null;
  } catch (error) {
    return false;
  }
};
