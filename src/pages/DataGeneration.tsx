import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Play, Pause, Settings, Eye, BarChart3, AlertCircle, CheckCircle, Wifi, WifiOff } from 'lucide-react';
import { toast } from 'sonner';
import { useDataStore } from '../store/useDataStore';

export default function DataGeneration() {
  const navigate = useNavigate();
  const {
    // 状态
    processedFiles,
    generatedData,
    generationConfig,
    isGenerating,
    generationProgress,
    generationError,
    generationLogs,
    currentBatch,
    totalBatches,
    ollamaConnected,
    availableModels,
    
    // 操作
    updateGenerationConfig,
    startGeneration,
    stopGeneration,
    checkOllamaConnection,
    loadAvailableModels,
    clearGenerationLogs
  } = useDataStore();

  useEffect(() => {
    // 检查是否有已处理的文件
    if (processedFiles.length === 0) {
      toast.error('请先上传并处理文件');
      navigate('/import');
      return;
    }
    
    // 检查Ollama连接
    checkOllamaConnection();
  }, [processedFiles.length, navigate, checkOllamaConnection]);

  const handleStartGeneration = async () => {
    try {
      await startGeneration();
    } catch (error) {
      toast.error('生成失败: ' + (error instanceof Error ? error.message : '未知错误'));
    }
  };

  const handleStopGeneration = () => {
    stopGeneration();
    toast.warning('生成已停止');
  };

  const handleConfigChange = (key: string, value: any) => {
    updateGenerationConfig({ [key]: value });
  };

  const getConnectionStatus = () => {
    if (ollamaConnected) {
      return {
        icon: <CheckCircle className="h-4 w-4 text-green-500" />,
        text: '已连接',
        color: 'text-green-600'
      };
    } else {
      return {
        icon: <WifiOff className="h-4 w-4 text-red-500" />,
        text: '未连接',
        color: 'text-red-600'
      };
    }
  };

  const connectionStatus = getConnectionStatus();
  const recentLogs = generationLogs.slice(-5).reverse();
  const latestGeneratedItems = generatedData.slice(-3).reverse();

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-6xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">数据生成</h1>
          <p className="text-gray-600">配置大模型参数，自动生成QA训练数据</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* 配置面板 */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <div className="flex items-center mb-4">
              <Settings className="h-5 w-5 text-gray-500 mr-2" />
              <h2 className="text-xl font-semibold">模型配置</h2>
            </div>
            
            <div className="space-y-4">
              {/* Ollama连接状态 */}
              <div className="bg-gray-50 rounded-lg p-3 flex items-center justify-between">
                <div className="flex items-center">
                  {connectionStatus.icon}
                  <span className={`ml-2 text-sm font-medium ${connectionStatus.color}`}>
                    Ollama {connectionStatus.text}
                  </span>
                </div>
                <button
                  onClick={checkOllamaConnection}
                  className="text-xs text-blue-600 hover:text-blue-800"
                >
                  重新检测
                </button>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  模型选择
                </label>
                <select
                  value={generationConfig.model}
                  onChange={(e) => handleConfigChange('model', e.target.value)}
                  disabled={!ollamaConnected}
                  className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
                >
                  {availableModels.length > 0 ? (
                    availableModels.map(model => (
                      <option key={model} value={model}>{model}</option>
                    ))
                  ) : (
                    <>
                      <option value="qwen2.5:1.5b">Qwen2.5 1.5B (推荐)</option>
                      <option value="qwen2.5:3b">Qwen2.5 3B</option>
                      <option value="qwen2.5:7b">Qwen2.5 7B</option>
                      <option value="qwen2.5:14b">Qwen2.5 14B</option>
                      <option value="qwen2.5:32b">Qwen2.5 32B</option>
                      <option value="llama3.2:1b">Llama3.2 1B</option>
                      <option value="llama3.2:3b">Llama3.2 3B</option>
                      <option value="llama3.1:8b">Llama3.1 8B</option>
                    </>
                  )}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  批次大小: {generationConfig.batchSize}
                </label>
                <input
                  type="range"
                  min="1"
                  max="10"
                  value={generationConfig.batchSize}
                  onChange={(e) => handleConfigChange('batchSize', parseInt(e.target.value))}
                  disabled={isGenerating}
                  className="w-full disabled:opacity-50"
                />
                <div className="flex justify-between text-xs text-gray-500 mt-1">
                  <span>1</span>
                  <span>10</span>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  温度参数: {generationConfig.temperature}
                </label>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.1"
                  value={generationConfig.temperature}
                  onChange={(e) => handleConfigChange('temperature', parseFloat(e.target.value))}
                  disabled={isGenerating}
                  className="w-full disabled:opacity-50"
                />
                <div className="flex justify-between text-xs text-gray-500 mt-1">
                  <span>0 (确定性)</span>
                  <span>1 (创造性)</span>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  最大Token数
                </label>
                <input
                  type="number"
                  min="100"
                  max="2000"
                  value={generationConfig.maxTokens}
                  onChange={(e) => handleConfigChange('maxTokens', parseInt(e.target.value))}
                  disabled={isGenerating}
                  className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  提示词模板
                </label>
                <textarea
                  value={generationConfig.customPrompt}
                  onChange={(e) => handleConfigChange('customPrompt', e.target.value)}
                  disabled={isGenerating}
                  rows={3}
                  className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
                  placeholder="输入自定义提示词模板..."
                />
              </div>
            </div>

            <div className="mt-6 space-y-3">
              {generationError && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-3 flex items-start">
                  <AlertCircle className="h-4 w-4 text-red-500 mt-0.5 mr-2 flex-shrink-0" />
                  <div className="text-sm text-red-700">
                    <p className="font-medium">生成失败</p>
                    <p>{generationError}</p>
                  </div>
                </div>
              )}
              
              {!isGenerating ? (
                <button
                  onClick={handleStartGeneration}
                  disabled={!ollamaConnected || processedFiles.length === 0}
                  className="w-full bg-green-600 text-white py-2 px-4 rounded-lg hover:bg-green-700 transition-colors flex items-center justify-center disabled:bg-gray-400 disabled:cursor-not-allowed"
                >
                  <Play className="h-4 w-4 mr-2" />
                  开始生成
                </button>
              ) : (
                <button
                  onClick={handleStopGeneration}
                  className="w-full bg-red-600 text-white py-2 px-4 rounded-lg hover:bg-red-700 transition-colors flex items-center justify-center"
                >
                  <Pause className="h-4 w-4 mr-2" />
                  停止生成
                </button>
              )}
              
              {generationLogs.length > 0 && (
                <button
                  onClick={clearGenerationLogs}
                  className="w-full text-sm text-gray-600 hover:text-gray-800 py-1"
                >
                  清空日志
                </button>
              )}
            </div>
          </div>

          {/* 进度显示 */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <div className="flex items-center mb-4">
              <BarChart3 className="h-5 w-5 text-gray-500 mr-2" />
              <h2 className="text-xl font-semibold">生成进度</h2>
            </div>
            
            <div className="text-center mb-6">
              <div className="relative w-32 h-32 mx-auto mb-4">
                <svg className="w-32 h-32 transform -rotate-90" viewBox="0 0 36 36">
                  <path
                    className="text-gray-300"
                    stroke="currentColor"
                    strokeWidth="3"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                  <path
                    className="text-blue-600"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeDasharray={`${generationProgress}, 100`}
                    strokeLinecap="round"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-2xl font-bold text-gray-700">{generationProgress}%</span>
                </div>
              </div>
              
              <div className="space-y-2 text-sm text-gray-600">
                <div className="flex justify-between">
                  <span>已生成:</span>
                  <span className="font-medium">{generatedData.length} 条</span>
                </div>
                <div className="flex justify-between">
                  <span>当前批次:</span>
                  <span className="font-medium">{currentBatch}/{totalBatches}</span>
                </div>
                <div className="flex justify-between">
                  <span>处理文件:</span>
                  <span className="font-medium">{processedFiles.length} 个</span>
                </div>
                <div className="flex justify-between">
                  <span>总段落数:</span>
                  <span className="font-medium">
                    {processedFiles.reduce((sum, file) => sum + (file.paragraphs?.length || 0), 0)} 段
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>API状态:</span>
                  <span className={`font-medium ${connectionStatus.color}`}>
                    {connectionStatus.text}
                  </span>
                </div>
              </div>
            </div>

            {(isGenerating || recentLogs.length > 0) && (
              <div className="bg-gray-50 rounded-lg p-4">
                <h3 className="font-medium mb-2">实时日志</h3>
                <div className="text-xs space-y-1 max-h-32 overflow-y-auto">
                  {recentLogs.length > 0 ? (
                    recentLogs.map((log) => (
                      <div key={log.id} className={`flex items-start ${
                        log.type === 'error' ? 'text-red-600' :
                        log.type === 'success' ? 'text-green-600' :
                        log.type === 'warning' ? 'text-yellow-600' :
                        'text-gray-600'
                      }`}>
                        <span className="text-gray-400 mr-2">
                          {new Date(log.timestamp).toLocaleTimeString()}
                        </span>
                        <span>{log.message}</span>
                      </div>
                    ))
                  ) : (
                    <div className="text-gray-500 italic">暂无日志</div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* 实时预览 */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <div className="flex items-center mb-4">
              <Eye className="h-5 w-5 text-gray-500 mr-2" />
              <h2 className="text-xl font-semibold">实时预览</h2>
            </div>
            
            {latestGeneratedItems.length > 0 ? (
              <div className="space-y-4 max-h-96 overflow-y-auto">
                {latestGeneratedItems.map((item) => (
                  <div key={item.id} className="border border-gray-200 rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center space-x-2">
                        <span className="text-xs text-gray-500">#{item.id.split('-').pop()}</span>
                        {item.sourceFile && (
                          <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded">
                            {item.sourceFile}
                          </span>
                        )}
                      </div>
                      <span className={`text-xs px-2 py-1 rounded ${
                        item.quality > 0.8 ? 'bg-green-100 text-green-800' :
                        item.quality > 0.6 ? 'bg-yellow-100 text-yellow-800' :
                        'bg-red-100 text-red-800'
                      }`}>
                        质量: {(item.quality * 100).toFixed(0)}%
                      </span>
                    </div>
                    <div className="space-y-2">
                      <div>
                        <span className="text-sm font-medium text-blue-600">Q: </span>
                        <span className="text-sm text-gray-700">{item.query}</span>
                      </div>
                      <div>
                        <span className="text-sm font-medium text-green-600">A: </span>
                        <span className="text-sm text-gray-700">{item.response}</span>
                      </div>
                      {item.sourceText && (
                        <div className="mt-2 pt-2 border-t border-gray-100">
                          <span className="text-xs text-gray-500">来源: </span>
                          <span className="text-xs text-gray-600">{item.sourceText}</span>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                
                {generatedData.length > 3 && (
                  <div className="text-center py-2">
                    <button
                      onClick={() => navigate('/management')}
                      className="text-sm text-blue-600 hover:text-blue-800"
                    >
                      查看全部 {generatedData.length} 条数据 →
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-12">
                <div className="text-gray-400 mb-2">
                  <Eye className="h-12 w-12 mx-auto" />
                </div>
                <p className="text-gray-500">
                  {processedFiles.length === 0 
                    ? '请先上传并处理文件' 
                    : '开始生成后，新的QA数据将在此实时显示'
                  }
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}