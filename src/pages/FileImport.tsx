import { useState } from 'react';
import { Upload, FileText, AlertCircle, CheckCircle, XCircle, Loader2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { FileProcessor } from '@/utils/fileProcessor';
import { useDataStore } from '@/store/useDataStore';
import { toast } from 'sonner';

export default function FileImport() {
  const navigate = useNavigate();
  const {
    uploadedFiles,
    processedFiles,
    processing,
    processingError,
    addFiles,
    removeFile,
    processFiles: processFilesAction,
    setSelectedFile
  } = useDataStore();
  
  const [dragActive, setDragActive] = useState(false);
  const [selectedFileIndex, setSelectedFileIndex] = useState<number | null>(null);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    const droppedFiles = Array.from(e.dataTransfer.files);
    addFiles(droppedFiles);
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const selectedFiles = Array.from(e.target.files);
      
      // 验证文件
      const validFiles: File[] = [];
      const errors: string[] = [];
      
      selectedFiles.forEach(file => {
        const validation = FileProcessor.validateFile(file);
        if (validation.valid) {
          validFiles.push(file);
        } else {
          errors.push(`${file.name}: ${validation.error}`);
        }
      });
      
      if (errors.length > 0) {
        toast.error(`文件验证失败:\n${errors.join('\n')}`);
      }
      
      if (validFiles.length > 0) {
        addFiles(validFiles);
        toast.success(`成功添加 ${validFiles.length} 个文件`);
      }
    }
  };

  const handleRemoveFile = (index: number) => {
    removeFile(index);
    // 如果删除的是当前选中的文件，清除选中状态
    if (selectedFileIndex === index) {
      setSelectedFileIndex(null);
    } else if (selectedFileIndex !== null && selectedFileIndex > index) {
      setSelectedFileIndex(selectedFileIndex - 1);
    }
  };

  const handleProcessFiles = async () => {
    if (uploadedFiles.length === 0) {
      toast.error('请先上传文件');
      return;
    }
    
    try {
      await processFilesAction();
      if (processedFiles.length > 0) {
        setSelectedFileIndex(0); // 自动选中第一个处理后的文件
      }
    } catch (error) {
      // Error handling is done in the store
    }
  };
  
  const continueToGeneration = () => {
    if (processedFiles.length === 0) {
      toast.error('请先处理文件');
      return;
    }
    navigate('/generation');
  };
  
  const getSelectedFileContent = () => {
    if (selectedFileIndex === null || !processedFiles[selectedFileIndex]) {
      return null;
    }
    return processedFiles[selectedFileIndex];
  };

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-6xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">文件导入</h1>
          <p className="text-gray-600">上传Word、Markdown、TXT等文件，提取文本内容用于生成训练数据</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* 文件上传区域 */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h2 className="text-xl font-semibold mb-4">文件上传</h2>
            
            <div
              className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
                dragActive
                  ? 'border-blue-400 bg-blue-50'
                  : 'border-gray-300 hover:border-gray-400'
              }`}
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
            >
              <Upload className="mx-auto h-12 w-12 text-gray-400 mb-4" />
              <p className="text-lg font-medium text-gray-900 mb-2">
                拖拽文件到此处或点击上传
              </p>
              <p className="text-sm text-gray-500 mb-4">
                支持 .docx, .md, .txt 格式，单个文件最大 10MB
              </p>
              <input
                type="file"
                multiple
                accept=".docx,.md,.txt"
                onChange={handleFileInput}
                className="hidden"
                id="file-upload"
              />
              <label
                htmlFor="file-upload"
                className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 cursor-pointer"
              >
                选择文件
              </label>
            </div>

            {/* 上传的文件列表 */}
            {uploadedFiles.length > 0 && (
              <div className="mt-6">
                <h3 className="text-lg font-medium mb-3">已上传的文件</h3>
                <div className="space-y-2">
                  {uploadedFiles.map((file, index) => (
                    <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div className="flex items-center">
                        <FileText className="h-5 w-5 text-gray-400 mr-3" />
                        <div>
                          <p className="text-sm font-medium text-gray-900">{file.name}</p>
                          <p className="text-xs text-gray-500">{(file.size / 1024).toFixed(1)} KB</p>
                        </div>
                      </div>
                      <button
                        onClick={() => handleRemoveFile(index)}
                        className="text-red-500 hover:text-red-700"
                        disabled={processing}
                      >
                        删除
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  onClick={handleProcessFiles}
                  disabled={processing}
                  className="mt-4 w-full bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
                >
                  {processing ? (
                    <>
                      <Loader2 className="animate-spin h-4 w-4 mr-2" />
                      处理中...
                    </>
                  ) : (
                    '开始处理文件'
                  )}
                </button>
              </div>
            )}
            
            {/* 处理中状态 */}
            {processing && (
              <div className="mt-4 bg-blue-50 rounded-lg p-4">
                <div className="flex items-center">
                  <Loader2 className="animate-spin h-5 w-5 text-blue-600 mr-3" />
                  <span className="text-blue-800">正在处理文件...</span>
                </div>
              </div>
            )}

            {/* 处理错误显示 */}
            {processingError && (
              <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg">
                <div className="flex items-start">
                  <XCircle className="h-5 w-5 text-red-500 mt-0.5 mr-2" />
                  <div className="text-sm text-red-700">{processingError}</div>
                </div>
              </div>
            )}
            
            {/* 处理后的文件列表 */}
            {processedFiles.length > 0 && (
              <div className="mt-6">
                <h3 className="text-lg font-medium mb-3 flex items-center">
                  <CheckCircle className="h-5 w-5 text-green-500 mr-2" />
                  已处理的文件
                </h3>
                <div className="space-y-2">
                  {processedFiles.map((file, index) => (
                    <div 
                      key={index} 
                      className={`p-3 rounded-lg border-2 cursor-pointer transition-colors ${
                        selectedFileIndex === index 
                          ? 'border-blue-500 bg-blue-50' 
                          : 'border-gray-200 bg-white hover:border-gray-300'
                      }`}
                      onClick={() => setSelectedFileIndex(index)}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center">
                          <FileText className="h-5 w-5 text-green-500 mr-3" />
                          <div>
                            <p className="text-sm font-medium text-gray-900">{file.name}</p>
                            <p className="text-xs text-gray-500">
                              {file.wordCount} 词 • {file.paragraphs?.length || 0} 段落 • {file.type.toUpperCase()}
                            </p>
                          </div>
                        </div>
                        {selectedFileIndex === index && (
                          <CheckCircle className="h-5 w-5 text-blue-500" />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                <button
                  onClick={continueToGeneration}
                  className="mt-4 w-full bg-green-600 text-white py-2 px-4 rounded-lg hover:bg-green-700 transition-colors"
                >
                  继续生成数据
                </button>
              </div>
            )}
          </div>

          {/* 文本预览区域 */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h2 className="text-xl font-semibold mb-4">文本预览</h2>
            
            {(() => {
              const selectedFile = getSelectedFileContent();
              if (selectedFile) {
                return (
                  <div className="space-y-4">
                    <div className="bg-gray-50 rounded-lg p-4">
                      <div className="flex items-center justify-between mb-2">
                        <h3 className="text-sm font-medium text-gray-700">文件: {selectedFile.name}</h3>
                        <span className="text-xs text-gray-500">{selectedFile.type.toUpperCase()}</span>
                      </div>
                      <div className="max-h-96 overflow-y-auto">
                        <pre className="text-sm text-gray-900 whitespace-pre-wrap font-mono">
                          {selectedFile.content}
                        </pre>
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-3 gap-4 text-sm text-gray-600">
                      <div className="bg-white border rounded-lg p-3">
                        <div className="font-medium text-gray-900">字符数</div>
                        <div className="text-lg font-semibold text-blue-600">
                          {selectedFile.content.length.toLocaleString()}
                        </div>
                      </div>
                      <div className="bg-white border rounded-lg p-3">
                        <div className="font-medium text-gray-900">词数</div>
                        <div className="text-lg font-semibold text-green-600">
                          {selectedFile.wordCount.toLocaleString()}
                        </div>
                      </div>
                      <div className="bg-white border rounded-lg p-3">
                        <div className="font-medium text-gray-900">段落数</div>
                        <div className="text-lg font-semibold text-purple-600">
                          {selectedFile.paragraphs?.length || 0}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              } else if (processedFiles.length > 0) {
                return (
                  <div className="text-center py-12">
                    <FileText className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                    <p className="text-gray-500">点击左侧文件查看内容预览</p>
                  </div>
                );
              } else {
                return (
                  <div className="text-center py-12">
                    <FileText className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                    <p className="text-gray-500">处理文件后，提取的文本内容将在此显示</p>
                  </div>
                );
              }
            })()}
          </div>
        </div>
        
        {/* 处理状态提示 */}
        <div className="mt-6 bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex items-start">
            <AlertCircle className="h-5 w-5 text-blue-600 mt-0.5 mr-3" />
            <div>
              <h3 className="text-sm font-medium text-blue-800">处理说明</h3>
              <div className="mt-1 text-sm text-blue-700">
                <ul className="list-disc list-inside space-y-1">
                  <li>Word文档(.docx): 自动提取文本内容，忽略格式和图片</li>
                  <li>Markdown文件(.md): 保留基本格式，转换为纯文本</li>
                  <li>文本文件(.txt): 直接读取文件内容</li>
                  <li>处理完成后，文本将用于下一步的数据生成</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}