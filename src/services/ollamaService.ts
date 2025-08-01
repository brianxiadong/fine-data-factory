interface OllamaRequest {
  model: string;
  prompt: string;
  stream?: boolean;
  options?: {
    temperature?: number;
    max_tokens?: number;
    top_p?: number;
    top_k?: number;
  };
}

interface OllamaResponse {
  model: string;
  created_at: string;
  response: string;
  done: boolean;
  context?: number[];
  total_duration?: number;
  load_duration?: number;
  prompt_eval_count?: number;
  prompt_eval_duration?: number;
  eval_count?: number;
  eval_duration?: number;
}

export interface QAGenerationResult {
  query: string;
  response: string;
  tag: string;
  quality: number;
  timestamp: string;
  sourceText: string;
}

export class OllamaService {
  private baseUrl: string;
  private defaultModel: string;

  constructor(baseUrl: string = 'http://localhost:11434', defaultModel: string = 'qwen2.5:1.5b') {
    this.baseUrl = baseUrl;
    this.defaultModel = defaultModel;
  }

  /**
   * 检查Ollama服务是否可用
   */
  async checkHealth(): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl}/api/tags`);
      return response.ok;
    } catch (error) {
      console.error('Ollama health check failed:', error);
      return false;
    }
  }

  /**
   * 获取可用的模型列表
   */
  async getModels(): Promise<string[]> {
    try {
      const response = await fetch(`${this.baseUrl}/api/tags`);
      if (!response.ok) {
        throw new Error('Failed to fetch models');
      }
      const data = await response.json();
      return data.models?.map((model: any) => model.name) || [];
    } catch (error) {
      console.error('Failed to get models:', error);
      return [];
    }
  }

  /**
   * 调用Ollama API生成文本
   */
  async generate(prompt: string, options: {
    model?: string;
    temperature?: number;
    max_tokens?: number;
  } = {}): Promise<string> {
    const requestBody: OllamaRequest = {
      model: options.model || this.defaultModel,
      prompt,
      stream: false,
      options: {
        temperature: options.temperature || 0.7,
        max_tokens: options.max_tokens || 500,
      }
    };

    try {
      const response = await fetch(`${this.baseUrl}/api/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        throw new Error(`Ollama API error: ${response.status} ${response.statusText}`);
      }

      const data: OllamaResponse = await response.json();
      return data.response;
    } catch (error) {
      console.error('Ollama generation failed:', error);
      throw error;
    }
  }

  /**
   * 从文本生成QA对话数据
   */
  async generateQAFromText(
    text: string,
    options: {
      model?: string;
      temperature?: number;
      max_tokens?: number;
      customPrompt?: string;
      batchSize?: number;
    } = {}
  ): Promise<QAGenerationResult[]> {
    const {
      model = this.defaultModel,
      temperature = 0.7,
      max_tokens = 500,
      customPrompt,
      batchSize = 3
    } = options;

    // 默认提示词模板
    const defaultPrompt = `请根据以下文本内容生成${batchSize}个高质量的问答对话。严格要求：

【问题要求】
1. 问题必须具体、有针对性，避免"什么是主要内容"等泛化问题
2. 问题应针对文本中的具体细节、数据、概念、方法、步骤等
3. 问题类型示例：
   - 具体操作："如何实现...？"、"...的具体步骤是什么？"
   - 技术细节："...使用了哪种技术？"、"...的工作原理是什么？"
   - 数据信息："...的数值是多少？"、"...包含哪些要素？"
   - 应用场景："...适用于什么情况？"、"...解决了什么问题？"
4. 问题长度控制在10-50字之间

【答案要求】
1. 答案必须准确、完整，基于文本内容
2. 答案要有逻辑性和条理性，包含具体信息
3. 答案长度控制在20-200字之间
4. 避免简单的是/否回答，要提供详细解释和具体细节

【禁止生成的问题类型】
- "这段文本的主要内容是什么？"
- "文本讲述了什么？"
- "主要观点是什么？"
- 其他过于宽泛的概括性问题

【输出格式】
严格按照JSON数组格式输出，不要添加任何其他文字：
[{"query": "具体问题1", "response": "详细答案1"}, {"query": "具体问题2", "response": "详细答案2"}]

文本内容：
${text}

请严格按照上述要求生成${batchSize}个问答对：`

    const prompt = customPrompt ? `${customPrompt}\n\n文本内容：\n${text}` : defaultPrompt;

    try {
      const response = await this.generate(prompt, {
        model,
        temperature,
        max_tokens,
      });

      // 解析生成的QA数据
      const qaResults = this.parseQAResponse(response, text);
      return qaResults;
    } catch (error) {
      console.error('Failed to generate QA from text:', error);
      throw error;
    }
  }

  /**
   * 解析Ollama返回的QA数据
   */
  private parseQAResponse(response: string, sourceText: string): QAGenerationResult[] {
    const results: QAGenerationResult[] = [];
    const timestamp = new Date().toISOString();

    try {
      // 尝试解析JSON格式的响应
      let qaData: any;
      
      // 清理响应文本，移除可能的markdown格式
      let cleanResponse = response.trim();
      if (cleanResponse.startsWith('```json')) {
        cleanResponse = cleanResponse.replace(/```json\s*/, '').replace(/```\s*$/, '');
      } else if (cleanResponse.startsWith('```')) {
        cleanResponse = cleanResponse.replace(/```\s*/, '').replace(/```\s*$/, '');
      }

      try {
        qaData = JSON.parse(cleanResponse);
      } catch {
        // 如果直接解析失败，尝试提取JSON部分
        const jsonMatch = cleanResponse.match(/\[.*\]|\{.*\}/s);
        if (jsonMatch) {
          qaData = JSON.parse(jsonMatch[0]);
        } else {
          throw new Error('No valid JSON found');
        }
      }

      // 处理数组格式
      const qaArray = Array.isArray(qaData) ? qaData : [qaData];

      qaArray.forEach((item: any, index: number) => {
        if (item.query && item.response) {
          results.push({
            query: item.query.trim(),
            response: item.response.trim(),
            tag: 'zh', // 默认中文标签
            quality: this.calculateQuality(item.query, item.response),
            timestamp,
            sourceText: sourceText.substring(0, 200) + (sourceText.length > 200 ? '...' : '')
          });
        }
      });
    } catch (error) {
      console.warn('Failed to parse structured QA response, using fallback method:', error);
      
      // 回退方法：尝试从文本中提取问答对
      const fallbackResults = this.extractQAFromText(response, sourceText, timestamp);
      results.push(...fallbackResults);
    }

    return results;
  }

  /**
   * 从非结构化文本中提取问答对（回退方法）
   */
  private extractQAFromText(text: string, sourceText: string, timestamp: string): QAGenerationResult[] {
    const results: QAGenerationResult[] = [];
    
    // 简单的模式匹配来提取问答对
    const qaPatterns = [
      /问题?[:：]\s*(.+?)\s*答案?[:：]\s*(.+?)(?=问题?[:：]|$)/gs,
      /Q[:：]\s*(.+?)\s*A[:：]\s*(.+?)(?=Q[:：]|$)/gs,
      /\d+\.\s*(.+?)\s*答[:：]\s*(.+?)(?=\d+\.|$)/gs
    ];

    for (const pattern of qaPatterns) {
      let match;
      while ((match = pattern.exec(text)) !== null) {
        const query = match[1]?.trim();
        const response = match[2]?.trim();
        
        if (query && response && query.length > 5 && response.length > 10) {
          results.push({
            query,
            response,
            tag: 'zh',
            quality: this.calculateQuality(query, response),
            timestamp,
            sourceText: sourceText.substring(0, 200) + (sourceText.length > 200 ? '...' : '')
          });
        }
      }
    }

    // 如果没有找到任何问答对，基于文本内容生成具体的问答对
    if (results.length === 0) {
      const specificQA = this.generateSpecificQAFromText(sourceText);
      results.push({
        query: specificQA.query,
        response: specificQA.response,
        tag: 'zh',
        quality: 0.7,
        timestamp,
        sourceText: sourceText.substring(0, 200) + (sourceText.length > 200 ? '...' : '')
      });
    }

    return results;
  }

  /**
   * 根据文本内容生成具体的问答对
   */
  private generateSpecificQAFromText(text: string): { query: string; response: string } {
    // 分析文本内容，生成更具体的问题
    const textLower = text.toLowerCase();
    
    // 检测数字和数据
    const numberMatches = text.match(/\d+[%％]?|\d+\.\d+|第\d+|\d+个|\d+种|\d+项/g);
    if (numberMatches && numberMatches.length > 0) {
      const firstNumber = numberMatches[0];
      return {
        query: `文中提到的${firstNumber}具体指什么？`,
        response: this.extractContextAroundKeyword(text, firstNumber)
      };
    }
    
    // 检测技术术语或专业词汇
    const techTerms = text.match(/[A-Z]{2,}|[a-zA-Z]+\.[a-zA-Z]+|\w+框架|\w+技术|\w+方法|\w+系统|\w+平台/g);
    if (techTerms && techTerms.length > 0) {
      const firstTerm = techTerms[0];
      return {
        query: `${firstTerm}在文中是如何使用的？`,
        response: this.extractContextAroundKeyword(text, firstTerm)
      };
    }
    
    // 检测步骤或流程
    if (text.includes('步骤') || text.includes('流程') || text.includes('方法') || /第[一二三四五六七八九十]/.test(text)) {
      return {
        query: '文中描述的具体操作步骤有哪些？',
        response: this.extractStepsFromText(text)
      };
    }
    
    // 检测问题和解决方案
    if (text.includes('问题') || text.includes('解决') || text.includes('方案')) {
      return {
        query: '文中提到的问题是如何解决的？',
        response: this.extractProblemSolutionFromText(text)
      };
    }
    
    // 检测功能或特性
    if (text.includes('功能') || text.includes('特性') || text.includes('特点') || text.includes('优势')) {
      return {
        query: '文中描述了哪些具体功能或特性？',
        response: this.extractFeaturesFromText(text)
      };
    }
    
    // 默认情况：提取关键信息
    const sentences = text.split(/[。！？.!?]/).filter(s => s.trim().length > 10);
    if (sentences.length > 0) {
      const keywordSentence = sentences.find(s => 
        s.includes('是') || s.includes('为') || s.includes('通过') || s.includes('使用')
      ) || sentences[0];
      
      return {
        query: '文中具体说明了什么内容？',
        response: keywordSentence.trim() + '。'
      };
    }
    
    // 最后的回退
    return {
      query: '根据文本内容，有什么具体信息值得关注？',
      response: text.length > 100 ? text.substring(0, 100) + '...' : text
    };
  }
  
  /**
   * 提取关键词周围的上下文
   */
  private extractContextAroundKeyword(text: string, keyword: string): string {
    const index = text.indexOf(keyword);
    if (index === -1) return text.substring(0, 100) + '...';
    
    const start = Math.max(0, index - 50);
    const end = Math.min(text.length, index + keyword.length + 50);
    return text.substring(start, end).trim();
  }
  
  /**
   * 提取步骤信息
   */
  private extractStepsFromText(text: string): string {
    const stepPatterns = [
      /第[一二三四五六七八九十\d]+[步骤]?[:：]?[^。！？.!?]*/g,
      /\d+[、.]\s*[^。！？.!?]*/g,
      /步骤\d+[:：]?[^。！？.!?]*/g
    ];
    
    for (const pattern of stepPatterns) {
      const matches = text.match(pattern);
      if (matches && matches.length > 0) {
        return matches.slice(0, 3).join('；') + '。';
      }
    }
    
    return text.substring(0, 150) + '...';
  }
  
  /**
   * 提取问题解决方案
   */
  private extractProblemSolutionFromText(text: string): string {
    const sentences = text.split(/[。！？.!?]/);
    const problemSentences = sentences.filter(s => 
      s.includes('问题') || s.includes('解决') || s.includes('方案')
    );
    
    if (problemSentences.length > 0) {
      return problemSentences.slice(0, 2).join('。') + '。';
    }
    
    return text.substring(0, 150) + '...';
  }
  
  /**
   * 提取功能特性
   */
  private extractFeaturesFromText(text: string): string {
    const sentences = text.split(/[。！？.!?]/);
    const featureSentences = sentences.filter(s => 
      s.includes('功能') || s.includes('特性') || s.includes('特点') || s.includes('优势')
    );
    
    if (featureSentences.length > 0) {
      return featureSentences.slice(0, 2).join('。') + '。';
    }
    
    return text.substring(0, 150) + '...';
  }

  /**
   * 计算QA对的质量分数
   */
  private calculateQuality(query: string, response: string): number {
    let score = 0.3; // 基础分数

    // 检查是否为泛化问题，如果是则大幅降低分数
    const genericQuestions = [
      /这段文本的主要内容是什么/,
      /文本讲述了什么/,
      /主要观点是什么/,
      /文章的主题是什么/,
      /这篇文章说了什么/,
      /文本的核心内容/,
      /主要内容是什么/
    ];
    
    const isGeneric = genericQuestions.some(pattern => pattern.test(query));
    if (isGeneric) {
      return 0.2; // 泛化问题直接给低分
    }

    // 问题质量评分 (40%权重)
    let questionScore = 0;
    
    // 问题长度评分 (10-50字为最佳)
    if (query.length >= 10 && query.length <= 50) {
      questionScore += 0.15;
    } else if (query.length >= 5 && query.length <= 80) {
      questionScore += 0.1;
    }
    
    // 问题具体性评分
    const specificityIndicators = [
      /如何实现|具体步骤|工作原理|使用了哪种|数值是多少|包含哪些要素|适用于什么情况|解决了什么问题/,
      /\d+[%％]?|第\d+|\d+个|\d+种|\d+项/, // 包含具体数字
      /[A-Z]{2,}|\w+框架|\w+技术|\w+方法|\w+系统/, // 包含技术术语
    ];
    
    specificityIndicators.forEach(pattern => {
      if (pattern.test(query)) {
        questionScore += 0.05;
      }
    });
    
    // 问题类型评分
    const questionTypes = [
      /如何|怎样|怎么/, // 操作性问题
      /如何|怎样|怎么/, // 方法性问题
      /为什么|为何|原因/, // 原因性问题
      /有什么|具有|包含/, // 特征性问题
      /区别|不同|差异/, // 比较性问题
    ];
    
    const matchedTypes = questionTypes.filter(pattern => pattern.test(query)).length;
    questionScore += Math.min(0.1, matchedTypes * 0.05);
    
    // 问题结构评分
    if (query.endsWith('？') || query.endsWith('?')) questionScore += 0.05;
    if (query.includes('的') && query.length > 8) questionScore += 0.05; // 结构完整性
    if (!/^(是|否|对|错|有|没有)$/.test(query)) questionScore += 0.05; // 避免简单是非题
    
    // 答案质量评分 (50%权重)
    let answerScore = 0;
    
    // 答案长度评分 (20-200字为最佳)
    if (response.length >= 20 && response.length <= 200) {
      answerScore += 0.2;
    } else if (response.length >= 10 && response.length <= 300) {
      answerScore += 0.15;
    } else if (response.length >= 5) {
      answerScore += 0.1;
    }
    
    // 答案结构评分
    const sentences = response.split(/[。！？.!?]/).filter(s => s.trim().length > 0);
    if (sentences.length >= 2) answerScore += 0.1; // 多句子结构
    if (response.includes('，') || response.includes(',')) answerScore += 0.05; // 逗号使用
    if (response.match(/[：:]/)) answerScore += 0.05; // 冒号说明
    
    // 避免过于简单的回答
    if (!/^(是|否|对|错|有|没有|不知道|不清楚)$/.test(response.trim())) {
      answerScore += 0.1;
    }
    
    // 内容相关性评分 (10%权重)
    let relevanceScore = 0;
    const queryWords = query.replace(/[？?，,。.！!]/g, '').split(/\s+/).filter(w => w.length > 1);
    const responseWords = response.replace(/[？?，,。.！!]/g, '').split(/\s+/).filter(w => w.length > 1);
    
    const commonWords = queryWords.filter(word => 
      responseWords.some(rWord => rWord.includes(word) || word.includes(rWord))
    );
    
    if (commonWords.length > 0) {
      relevanceScore = Math.min(0.1, (commonWords.length / Math.max(queryWords.length, 1)) * 0.1);
    }
    
    // 计算总分
    score += questionScore + answerScore + relevanceScore;
    
    // 额外奖励分 - 高质量内容
    if (query.length >= 15 && response.length >= 30 && commonWords.length >= 2) {
      score += 0.05;
    }
    
    return Math.min(1.0, Math.max(0.1, score));
  }

  /**
   * 批量生成QA数据
   */
  async batchGenerateQA(
    texts: string[],
    options: {
      model?: string;
      temperature?: number;
      max_tokens?: number;
      customPrompt?: string;
      batchSize?: number;
      onProgress?: (progress: number, current: number, total: number) => void;
      onItemComplete?: (result: QAGenerationResult[], textIndex: number) => void;
    } = {}
  ): Promise<QAGenerationResult[]> {
    const allResults: QAGenerationResult[] = [];
    const { onProgress, onItemComplete } = options;

    for (let i = 0; i < texts.length; i++) {
      try {
        const results = await this.generateQAFromText(texts[i], options);
        allResults.push(...results);
        
        if (onItemComplete) {
          onItemComplete(results, i);
        }
        
        if (onProgress) {
          const progress = Math.round(((i + 1) / texts.length) * 100);
          onProgress(progress, i + 1, texts.length);
        }
        
        // 添加延迟以避免API限制
        if (i < texts.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
      } catch (error) {
        console.error(`Failed to generate QA for text ${i + 1}:`, error);
        // 继续处理下一个文本
      }
    }

    return allResults;
  }
}

// 导出默认实例
export const ollamaService = new OllamaService();