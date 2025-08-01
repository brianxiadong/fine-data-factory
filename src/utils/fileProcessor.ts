import mammoth from 'mammoth';
import MarkdownIt from 'markdown-it';

const md = new MarkdownIt();

export interface ProcessedFileResult {
  name: string;
  type: string;
  content: string;
  wordCount: number;
  charCount: number;
  paragraphs: string[];
}

export class FileProcessor {
  static async processFile(file: File): Promise<ProcessedFileResult> {
    const extension = file.name.split('.').pop()?.toLowerCase();
    let content = '';

    try {
      switch (extension) {
        case 'docx':
          content = await FileProcessor.processWordFile(file);
          break;
        case 'md':
          content = await FileProcessor.processMarkdownFile(file);
          break;
        case 'txt':
          content = await FileProcessor.processTextFile(file);
          break;
        default:
          throw new Error(`不支持的文件格式: ${extension}`);
      }

      const paragraphs = FileProcessor.splitIntoParagraphs(content);
      
      return {
        name: file.name,
        content: content.trim(),
        type: extension || 'unknown',
        wordCount: FileProcessor.countWords(content),
        charCount: content.length,
        paragraphs
      };
    } catch (error) {
      throw new Error(`处理文件 ${file.name} 时出错: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }

  private static async processWordFile(file: File): Promise<string> {
    const arrayBuffer = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer });
    return result.value;
  }

  private static async processMarkdownFile(file: File): Promise<string> {
    const text = await file.text();
    // 将Markdown转换为HTML，然后提取纯文本
    const html = md.render(text);
    // 简单的HTML标签移除
    return html.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ');
  }

  private static async processTextFile(file: File): Promise<string> {
    return await file.text();
  }

  private static countWords(text: string): number {
    // 中英文混合的词数统计
    const chineseWords = (text.match(/[\u4e00-\u9fa5]/g) || []).length;
    const englishWords = (text.match(/\b\w+\b/g) || []).length;
    return chineseWords + englishWords;
  }

  private static splitIntoParagraphs(text: string): string[] {
    // 按段落分割文本
    const paragraphs = text
      .split(/\n\s*\n/) // 按双换行符分割
      .map(p => p.trim()) // 去除首尾空白
      .filter(p => p.length > 0) // 过滤空段落
      .filter(p => p.length >= 50); // 过滤过短的段落（少于50字符）
    
    // 如果没有明显的段落分割，按句子分割
    if (paragraphs.length <= 1) {
      const sentences = text
        .split(/[。！？.!?]\s*/) // 按句号、感叹号、问号分割
        .map(s => s.trim())
        .filter(s => s.length >= 30); // 过滤过短的句子
      
      // 将短句合并成段落（每段约200-500字符）
      const mergedParagraphs: string[] = [];
      let currentParagraph = '';
      
      for (const sentence of sentences) {
        if (currentParagraph.length + sentence.length > 500) {
          if (currentParagraph.length > 0) {
            mergedParagraphs.push(currentParagraph.trim());
            currentParagraph = sentence;
          }
        } else {
          currentParagraph += (currentParagraph ? '。' : '') + sentence;
        }
      }
      
      if (currentParagraph.length > 0) {
        mergedParagraphs.push(currentParagraph.trim());
      }
      
      return mergedParagraphs.length > 0 ? mergedParagraphs : [text];
    }
    
    return paragraphs;
  }

  static validateFile(file: File): { valid: boolean; error?: string } {
    const maxSize = 10 * 1024 * 1024; // 10MB
    const allowedTypes = ['docx', 'md', 'txt'];
    const extension = file.name.split('.').pop()?.toLowerCase();

    if (!extension || !allowedTypes.includes(extension)) {
      return {
        valid: false,
        error: `不支持的文件格式。支持的格式: ${allowedTypes.join(', ')}`
      };
    }

    if (file.size > maxSize) {
      return {
        valid: false,
        error: `文件大小超过限制。最大支持 ${maxSize / 1024 / 1024}MB`
      };
    }

    return { valid: true };
  }

  static async processMultipleFiles(files: File[]): Promise<ProcessedFileResult[]> {
    const results: ProcessedFileResult[] = [];
    const errors: string[] = [];

    for (const file of files) {
      try {
        const validation = FileProcessor.validateFile(file);
        if (!validation.valid) {
          errors.push(`${file.name}: ${validation.error}`);
          continue;
        }

        const processed = await FileProcessor.processFile(file);
        results.push(processed);
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : '未知错误';
        errors.push(`${file.name}: ${errorMessage}`);
      }
    }

    if (errors.length > 0) {
      console.warn('文件处理警告:', errors);
    }

    return results;
  }
}