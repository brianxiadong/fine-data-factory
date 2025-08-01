import { create } from 'zustand';
import { FileProcessor } from '../utils/fileProcessor';

export interface ProcessedFile {
  id: string;
  name: string;
  type: string;
  content: string;
  wordCount: number;
  charCount: number;
  paragraphs: string[];
  selected: boolean;
}
import { QAGenerationResult, ollamaService } from '../services/ollamaService';

export interface QAData {
  id: string;
  query: string;
  response: string;
  quality: number;
  tag: string;
  sourceText?: string;
  sourceFile?: string;
  timestamp: string;
}

export interface GenerationConfig {
  model: string;
  temperature: number;
  maxTokens: number;
  batchSize: number;
  customPrompt: string;
}

export interface GenerationLog {
  id: string;
  timestamp: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
}

interface DataState {
  // 文件相关状态
  uploadedFiles: File[];
  processedFiles: ProcessedFile[];
  selectedFileId: string | null;
  processing: boolean;
  processingError: string | null;
  
  // 数据生成相关状态
  generatedData: QAData[];
  generationConfig: GenerationConfig;
  isGenerating: boolean;
  generationProgress: number;
  generationError: string | null;
  generationLogs: GenerationLog[];
  currentBatch: number;
  totalBatches: number;
  
  // API状态
  ollamaConnected: boolean;
  availableModels: string[];
  
  // 统计信息
  stats: {
    totalFiles: number;
    totalWords: number;
    totalQAData: number;
    averageQuality: number;
  };
}

interface DataActions {
  // 文件操作
  addFiles: (files: File[]) => void;
  removeFile: (index: number) => void;
  processFiles: () => Promise<void>;
  selectFile: (fileId: string | null) => void;
  setSelectedFile: (fileId: string | null) => void;
  
  // 数据生成操作
  updateGenerationConfig: (config: Partial<GenerationConfig>) => void;
  startGeneration: () => Promise<void>;
  stopGeneration: () => void;
  pauseGeneration: () => void;
  addGeneratedData: (data: QAData[]) => void;
  removeGeneratedData: (dataId: string) => void;
  updateGenerationProgress: (progress: number, currentBatch?: number, totalBatches?: number) => void;
  addGenerationLog: (message: string, type?: GenerationLog['type']) => void;
  clearGenerationLogs: () => void;
  
  // API操作
  checkOllamaConnection: () => Promise<void>;
  loadAvailableModels: () => Promise<void>;
  
  // 数据管理
  updateQAData: (id: string, updates: Partial<QAData>) => void;
  deleteQAData: (id: string) => void;
  batchDeleteQAData: (ids: string[]) => void;
  exportData: (format: 'jsonl' | 'json') => string;
  
  // 统计和重置
  updateStats: () => void;
  reset: () => void;
  resetGeneration: () => void;
}

let generationAbortController: AbortController | null = null;

export const useDataStore = create<DataState & DataActions & { qaData: QAData[] }>((set, get) => ({
  // 初始状态
  uploadedFiles: [],
  processedFiles: [],
  selectedFileId: null,
  processing: false,
  processingError: null,
  
  generatedData: [],
  generationConfig: {
    model: 'qwen2.5:1.5b',
    temperature: 0.7,
    maxTokens: 500,
    batchSize: 3,
    customPrompt: '请根据以下文本内容生成相关的问答对话数据：'
  },
  isGenerating: false,
  generationProgress: 0,
  generationError: null,
  generationLogs: [],
  currentBatch: 0,
  totalBatches: 0,
  
  ollamaConnected: false,
  availableModels: [],
  
  stats: {
    totalFiles: 0,
    totalWords: 0,
    totalQAData: 0,
    averageQuality: 0
  },

  // 文件操作
  addFiles: (files: File[]) => {
    set((state) => ({
      uploadedFiles: [...state.uploadedFiles, ...files]
    }));
  },

  removeFile: (index: number) => {
    set((state) => ({
      uploadedFiles: state.uploadedFiles.filter((_, i) => i !== index)
    }));
    get().updateStats();
  },

  processFiles: async () => {
    const { uploadedFiles } = get();
    if (uploadedFiles.length === 0) return;

    set({ processing: true, processingError: null });
    
    try {
      const processedFiles: ProcessedFile[] = [];
      
      for (let i = 0; i < uploadedFiles.length; i++) {
        const file = uploadedFiles[i];
        try {
          const processed = await FileProcessor.processFile(file);
          processedFiles.push({
            id: `${file.name}-${Date.now()}-${i}`,
            ...processed,
            selected: false
          });
        } catch (error) {
          console.error(`Failed to process file ${file.name}:`, error);
        }
      }
      
      set({ 
        processedFiles,
        processing: false,
        uploadedFiles: [] // 清空已上传文件列表
      });
      
      get().updateStats();
    } catch (error) {
      set({ 
        processing: false, 
        processingError: error instanceof Error ? error.message : '文件处理失败'
      });
    }
  },

  selectFile: (fileId: string | null) => {
    set({ selectedFileId: fileId });
  },

  setSelectedFile: (fileId: string | null) => {
    set({ selectedFileId: fileId });
  },

  // 数据生成操作
  updateGenerationConfig: (config: Partial<GenerationConfig>) => {
    set((state) => ({
      generationConfig: { ...state.generationConfig, ...config }
    }));
  },

  startGeneration: async () => {
    const { processedFiles, generationConfig } = get();
    
    if (processedFiles.length === 0) {
      set({ generationError: '请先上传并处理文件' });
      return;
    }

    // 创建新的AbortController
    generationAbortController = new AbortController();
    
    set({ 
      isGenerating: true, 
      generationError: null, 
      generationProgress: 0,
      currentBatch: 0,
      totalBatches: processedFiles.length
    });
    
    get().addGenerationLog('开始生成QA数据...', 'info');
    
    try {
      // 检查Ollama连接
      const isConnected = await ollamaService.checkHealth();
      if (!isConnected) {
        throw new Error('无法连接到Ollama服务，请确保Ollama正在运行');
      }
      
      get().addGenerationLog('Ollama服务连接正常', 'success');
      
      // 准备段落数据
      const allParagraphs: { text: string; fileIndex: number; paragraphIndex: number; fileName: string }[] = [];
      processedFiles.forEach((file, fileIndex) => {
        file.paragraphs.forEach((paragraph, paragraphIndex) => {
          allParagraphs.push({
            text: paragraph,
            fileIndex,
            paragraphIndex,
            fileName: file.name
          });
        });
      });
      
      get().addGenerationLog(`准备处理 ${allParagraphs.length} 个段落`, 'info');
      
      // 更新总批次数
      set({ totalBatches: allParagraphs.length });
      
      // 准备文本数据（段落文本）
      const texts = allParagraphs.map(p => p.text);
      
      // 批量生成QA数据
      const results = await ollamaService.batchGenerateQA(texts, {
        model: generationConfig.model,
        temperature: generationConfig.temperature,
        max_tokens: generationConfig.maxTokens,
        customPrompt: generationConfig.customPrompt,
        batchSize: generationConfig.batchSize,
        onProgress: (progress, current, total) => {
          if (generationAbortController?.signal.aborted) {
            throw new Error('Generation cancelled');
          }
          get().updateGenerationProgress(progress, current, total);
        },
        onItemComplete: (results, textIndex) => {
          if (generationAbortController?.signal.aborted) {
            throw new Error('Generation cancelled');
          }
          
          const paragraphInfo = allParagraphs[textIndex];
          const qaData: QAData[] = results.map((result, index) => ({
            id: `${Date.now()}-${paragraphInfo.fileIndex}-${paragraphInfo.paragraphIndex}-${index}`,
            query: result.query,
            response: result.response,
            tag: result.tag,
            quality: result.quality,
            timestamp: result.timestamp,
            sourceFile: paragraphInfo.fileName,
            sourceText: result.sourceText
          }));
          
          get().addGeneratedData(qaData);
          get().addGenerationLog(`文件 "${paragraphInfo.fileName}" 第${paragraphInfo.paragraphIndex + 1}段生成了 ${results.length} 条QA数据`, 'success');
        }
      });
      
      get().addGenerationLog(`生成完成！共生成 ${results.length} 条QA数据`, 'success');
      set({ isGenerating: false });
      get().updateStats();
      
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : '生成过程中发生错误';
      set({ 
        isGenerating: false, 
        generationError: errorMessage
      });
      get().addGenerationLog(errorMessage, 'error');
    }
  },

  stopGeneration: () => {
    if (generationAbortController) {
      generationAbortController.abort();
      generationAbortController = null;
    }
    set({ isGenerating: false });
    get().addGenerationLog('生成已停止', 'warning');
  },

  pauseGeneration: () => {
    // 暂停功能的简单实现
    get().stopGeneration();
  },

  addGeneratedData: (data: QAData[]) => {
    set((state) => ({
      generatedData: [...state.generatedData, ...data]
    }));
  },

  removeGeneratedData: (dataId: string) => {
    set((state) => ({
      generatedData: state.generatedData.filter(item => item.id !== dataId)
    }));
    get().updateStats();
  },

  updateGenerationProgress: (progress: number, currentBatch?: number, totalBatches?: number) => {
    set({ 
      generationProgress: progress,
      ...(currentBatch !== undefined && { currentBatch }),
      ...(totalBatches !== undefined && { totalBatches })
    });
  },

  addGenerationLog: (message: string, type: GenerationLog['type'] = 'info') => {
    const log: GenerationLog = {
      id: Date.now().toString(),
      timestamp: new Date().toISOString(),
      message,
      type
    };
    
    set((state) => ({
      generationLogs: [...state.generationLogs, log].slice(-50) // 保留最近50条日志
    }));
  },

  clearGenerationLogs: () => {
    set({ generationLogs: [] });
  },

  // API操作
  checkOllamaConnection: async () => {
    try {
      const isConnected = await ollamaService.checkHealth();
      set({ ollamaConnected: isConnected });
      
      if (isConnected) {
        get().loadAvailableModels();
      }
    } catch (error) {
      set({ ollamaConnected: false });
    }
  },

  loadAvailableModels: async () => {
    try {
      const models = await ollamaService.getModels();
      set({ availableModels: models });
    } catch (error) {
      console.error('Failed to load models:', error);
    }
  },

  // 数据管理
  updateQAData: (id: string, updates: Partial<QAData>) => {
    set((state) => ({
      generatedData: state.generatedData.map(item => 
        item.id === id ? { ...item, ...updates } : item
      )
    }));
    get().updateStats();
  },

  deleteQAData: (id: string) => {
    set((state) => ({
      generatedData: state.generatedData.filter(item => item.id !== id)
    }));
    get().updateStats();
  },

  batchDeleteQAData: (ids: string[]) => {
    set((state) => ({
      generatedData: state.generatedData.filter(item => !ids.includes(item.id))
    }));
    get().updateStats();
  },

  exportData: (format: 'jsonl' | 'json') => {
    const { generatedData } = get();
    
    if (format === 'jsonl') {
      return generatedData.map(item => JSON.stringify({
        query: item.query,
        response: item.response,
        tag: item.tag
      })).join('\n');
    } else {
      return JSON.stringify(generatedData.map(item => ({
        query: item.query,
        response: item.response,
        tag: item.tag,
        quality: item.quality,
        timestamp: item.timestamp,
        sourceFile: item.sourceFile
      })), null, 2);
    }
  },

  // 统计和重置
  updateStats: () => {
    const { processedFiles, generatedData } = get();
    
    const totalWords = processedFiles.reduce((sum, file) => sum + file.wordCount, 0);
    const totalQAData = generatedData.length;
    const averageQuality = totalQAData > 0 
      ? generatedData.reduce((sum, item) => sum + item.quality, 0) / totalQAData 
      : 0;
    
    set({
      stats: {
        totalFiles: processedFiles.length,
        totalWords,
        totalQAData,
        averageQuality: Math.round(averageQuality * 100) / 100
      }
    });
  },

  reset: () => {
    if (generationAbortController) {
      generationAbortController.abort();
      generationAbortController = null;
    }
    
    set({
      uploadedFiles: [],
      processedFiles: [],
      selectedFileId: null,
      processing: false,
      processingError: null,
      generatedData: [],
      isGenerating: false,
      generationProgress: 0,
      generationError: null,
      generationLogs: [],
      currentBatch: 0,
      totalBatches: 0,
      stats: {
        totalFiles: 0,
        totalWords: 0,
        totalQAData: 0,
        averageQuality: 0
      }
    });
  },

  resetGeneration: () => {
    if (generationAbortController) {
      generationAbortController.abort();
      generationAbortController = null;
    }
    
    set({
      generatedData: [],
      isGenerating: false,
      generationProgress: 0,
      generationError: null,
      generationLogs: [],
      currentBatch: 0,
      totalBatches: 0
    });
    
    get().updateStats();
  },

  // qaData作为generatedData的别名
  get qaData() {
    return get().generatedData;
  }
}));