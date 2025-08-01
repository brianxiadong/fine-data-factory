import { useState } from 'react';
import { Download, FileText, Archive, Clock, CheckCircle, AlertCircle } from 'lucide-react';
import { useDataStore } from '../store/useDataStore';
import { toast } from 'sonner';

interface ExportHistory {
  id: number;
  filename: string;
  format: string;
  size: string;
  recordCount: number;
  status: 'completed' | 'processing' | 'failed';
  createdAt: string;
  downloadUrl?: string;
}

export default function DataExport() {
  const { generatedData, stats } = useDataStore();
  const [selectedFormat, setSelectedFormat] = useState('jsonl');
  const [selectedData, setSelectedData] = useState('all');
  const [customFilename, setCustomFilename] = useState('');
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  
  // 模拟导出历史
  const [exportHistory, setExportHistory] = useState<ExportHistory[]>([
    {
      id: 1,
      filename: 'qa_dataset_20240115.jsonl',
      format: 'JSONL',
      size: '2.3 MB',
      recordCount: 1250,
      status: 'completed',
      createdAt: '2024-01-15T14:30:00Z',
      downloadUrl: '/downloads/qa_dataset_20240115.jsonl'
    },
    {
      id: 2,
      filename: 'training_data_export.csv',
      format: 'CSV',
      size: '1.8 MB',
      recordCount: 980,
      status: 'completed',
      createdAt: '2024-01-14T16:45:00Z',
      downloadUrl: '/downloads/training_data_export.csv'
    },
    {
      id: 3,
      filename: 'qa_batch_001.json',
      format: 'JSON',
      size: '3.1 MB',
      recordCount: 1500,
      status: 'processing',
      createdAt: '2024-01-15T15:00:00Z'
    }
  ]);

  const formatOptions = [
    { value: 'jsonl', label: 'JSONL', description: '每行一个JSON对象，适合大模型训练' },
    { value: 'json', label: 'JSON', description: '标准JSON格式，便于程序处理' },
    { value: 'csv', label: 'CSV', description: '表格格式，便于Excel查看编辑' },
    { value: 'txt', label: 'TXT', description: '纯文本格式，简单易读' }
  ];

  const dataOptions = [
    { value: 'all', label: '所有数据', count: generatedData.length },
    { value: 'high_quality', label: '高质量数据 (≥80%)', count: generatedData.filter(item => item.quality >= 0.8).length },
    { value: 'medium_quality', label: '中等质量数据 (60%-80%)', count: generatedData.filter(item => item.quality >= 0.6 && item.quality < 0.8).length },
    { value: 'recent', label: '最近7天数据', count: generatedData.filter(item => {
      const itemDate = new Date(item.timestamp);
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);
      return itemDate >= weekAgo;
    }).length }
  ];

  const getFilteredData = () => {
    switch (selectedData) {
      case 'high_quality':
        return generatedData.filter(item => item.quality >= 0.8);
      case 'medium_quality':
        return generatedData.filter(item => item.quality >= 0.6 && item.quality < 0.8);
      case 'recent':
        const weekAgo = new Date();
        weekAgo.setDate(weekAgo.getDate() - 7);
        return generatedData.filter(item => new Date(item.timestamp) >= weekAgo);
      default:
        return generatedData;
    }
  };

  const handleExport = async () => {
    const filteredData = getFilteredData();
    
    if (filteredData.length === 0) {
      toast.error('没有可导出的数据');
      return;
    }

    setIsExporting(true);
    setExportProgress(0);
    
    try {
      // 模拟导出进度
      const interval = setInterval(() => {
        setExportProgress(prev => {
          if (prev >= 100) {
            clearInterval(interval);
            return 100;
          }
          return prev + 20;
        });
      }, 200);

      // 生成导出数据
      let exportContent = '';
      const filename = customFilename || `export_${new Date().toISOString().split('T')[0]}.${selectedFormat}`;
      
      switch (selectedFormat) {
        case 'jsonl':
          exportContent = filteredData.map(item => JSON.stringify({
            query: item.query,
            response: item.response,
            tag: item.tag
          })).join('\n');
          break;
        case 'json':
          exportContent = JSON.stringify(filteredData.map(item => ({
            query: item.query,
            response: item.response,
            tag: item.tag,
            quality: item.quality,
            timestamp: item.timestamp,
            sourceFile: item.sourceFile
          })), null, 2);
          break;
        case 'csv':
          const csvHeaders = 'query,response,tag,quality,timestamp,sourceFile\n';
          const csvRows = filteredData.map(item => 
            `"${item.query.replace(/"/g, '""')}","${item.response.replace(/"/g, '""')}","${item.tag}",${item.quality},"${item.timestamp}","${item.sourceFile || ''}"`
          ).join('\n');
          exportContent = csvHeaders + csvRows;
          break;
        case 'txt':
          exportContent = filteredData.map(item => 
            `Q: ${item.query}\nA: ${item.response}\n\n`
          ).join('');
          break;
      }

      // 创建下载链接
      const blob = new Blob([exportContent], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      // 等待进度完成
      setTimeout(() => {
        setIsExporting(false);
        
        // 添加到导出历史
        const newExport: ExportHistory = {
          id: Date.now(),
          filename,
          format: selectedFormat.toUpperCase(),
          size: `${(blob.size / 1024 / 1024).toFixed(2)} MB`,
          recordCount: filteredData.length,
          status: 'completed',
          createdAt: new Date().toISOString(),
          downloadUrl: url
        };
        
        setExportHistory(prev => [newExport, ...prev]);
        toast.success(`成功导出 ${filteredData.length} 条数据`);
      }, 1000);
      
    } catch (error) {
      setIsExporting(false);
      toast.error('导出失败: ' + (error instanceof Error ? error.message : '未知错误'));
    }
  };

  const handleDownload = (item: ExportHistory) => {
    if (item.downloadUrl) {
      // 模拟下载
      console.log('Downloading:', item.downloadUrl);
      // 实际实现中这里会触发文件下载
    }
  };

  const handleDelete = (id: number) => {
    setExportHistory(prev => prev.filter(item => item.id !== id));
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'processing':
        return <Clock className="h-4 w-4 text-yellow-500" />;
      case 'failed':
        return <AlertCircle className="h-4 w-4 text-red-500" />;
      default:
        return null;
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'completed': return '已完成';
      case 'processing': return '处理中';
      case 'failed': return '失败';
      default: return '未知';
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-6xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">数据导出</h1>
          <p className="text-gray-600">选择导出格式和数据范围，生成训练数据文件</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* 导出配置 */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h2 className="text-xl font-semibold mb-6">导出配置</h2>
            
            {/* 格式选择 */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-3">
                导出格式
              </label>
              <div className="space-y-3">
                {formatOptions.map((format) => (
                  <label key={format.value} className="flex items-start">
                    <input
                      type="radio"
                      name="format"
                      value={format.value}
                      checked={selectedFormat === format.value}
                      onChange={(e) => setSelectedFormat(e.target.value)}
                      className="mt-1 text-blue-600 focus:ring-blue-500"
                    />
                    <div className="ml-3">
                      <div className="text-sm font-medium text-gray-900">{format.label}</div>
                      <div className="text-xs text-gray-500">{format.description}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {/* 数据选择 */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-3">
                数据范围
              </label>
              <div className="space-y-2">
                {dataOptions.map((option) => (
                  <label key={option.value} className="flex items-center justify-between p-3 border border-gray-200 rounded-lg hover:bg-gray-50">
                    <div className="flex items-center">
                      <input
                        type="radio"
                        name="data"
                        value={option.value}
                        checked={selectedData === option.value}
                        onChange={(e) => setSelectedData(e.target.value)}
                        className="text-blue-600 focus:ring-blue-500"
                      />
                      <span className="ml-3 text-sm font-medium text-gray-900">
                        {option.label}
                      </span>
                    </div>
                    <span className="text-sm text-gray-500">{option.count} 条</span>
                  </label>
                ))}
              </div>
            </div>

            {/* 文件名设置 */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                自定义文件名 (可选)
              </label>
              <input
                type="text"
                value={customFilename}
                onChange={(e) => setCustomFilename(e.target.value)}
                placeholder={`export_${new Date().toISOString().split('T')[0]}.${selectedFormat}`}
                className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* 导出按钮 */}
            <div className="space-y-4">
              {isExporting && (
                <div>
                  <div className="flex justify-between text-sm text-gray-600 mb-2">
                    <span>导出进度</span>
                    <span>{exportProgress}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div 
                      className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                      style={{ width: `${exportProgress}%` }}
                    ></div>
                  </div>
                </div>
              )}
              
              <button
                onClick={handleExport}
                disabled={isExporting}
                className={`w-full py-3 px-4 rounded-lg font-medium transition-colors flex items-center justify-center ${
                  isExporting
                    ? 'bg-gray-400 text-white cursor-not-allowed'
                    : 'bg-blue-600 text-white hover:bg-blue-700'
                }`}
              >
                {isExporting ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    导出中...
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4 mr-2" />
                    开始导出
                  </>
                )}
              </button>
            </div>
          </div>

          {/* 导出预览 */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h2 className="text-xl font-semibold mb-4">导出预览</h2>
            
            <div className="bg-gray-50 rounded-lg p-4 mb-4">
              <h3 className="text-sm font-medium text-gray-700 mb-2">文件信息</h3>
              <div className="space-y-1 text-sm text-gray-600">
                <div className="flex justify-between">
                  <span>格式:</span>
                  <span className="font-medium">{selectedFormat.toUpperCase()}</span>
                </div>
                <div className="flex justify-between">
                  <span>数据量:</span>
                  <span className="font-medium">
                    {dataOptions.find(opt => opt.value === selectedData)?.count || 0} 条
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>预计大小:</span>
                  <span className="font-medium">
                    ~{((dataOptions.find(opt => opt.value === selectedData)?.count || 0) * 0.002).toFixed(2)} MB
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>平均质量:</span>
                  <span className="font-medium">
                    {generatedData.length > 0 ? (stats.averageQuality * 100).toFixed(0) : 0}%
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-gray-900 rounded-lg p-4 text-green-400 font-mono text-xs overflow-x-auto">
              <div className="mb-2 text-gray-400">// 数据格式预览</div>
              {selectedFormat === 'jsonl' && (
                <div>
                  {'{"query": "什么是人工智能？", "response": "人工智能是...", "tag": "zh"}'}<br/>
                  {'{"query": "机器学习的原理？", "response": "机器学习是...", "tag": "zh"}'}
                </div>
              )}
              {selectedFormat === 'json' && (
                <div>
                  {'['}<br/>
                  {'  {"query": "什么是人工智能？", "response": "人工智能是...", "tag": "zh"},'}<br/>
                  {'  {"query": "机器学习的原理？", "response": "机器学习是...", "tag": "zh"}'}<br/>
                  {']'}
                </div>
              )}
              {selectedFormat === 'csv' && (
                <div>
                  query,response,tag<br/>
                  "什么是人工智能？","人工智能是...","zh"<br/>
                  "机器学习的原理？","机器学习是...","zh"
                </div>
              )}
              {selectedFormat === 'txt' && (
                <div>
                  Q: 什么是人工智能？<br/>
                  A: 人工智能是...<br/>
                  <br/>
                  Q: 机器学习的原理？<br/>
                  A: 机器学习是...
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 导出历史 */}
        <div className="mt-8 bg-white rounded-lg shadow-sm border border-gray-200">
          <div className="p-6 border-b border-gray-200">
            <h2 className="text-xl font-semibold">导出历史</h2>
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    文件名
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    格式
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    大小
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    记录数
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    状态
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    创建时间
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    操作
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {exportHistory.map((item) => (
                  <tr key={item.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <FileText className="h-4 w-4 text-gray-400 mr-2" />
                        <span className="text-sm font-medium text-gray-900">{item.filename}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {item.format}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {item.size}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {item.recordCount.toLocaleString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        {getStatusIcon(item.status)}
                        <span className="ml-2 text-sm text-gray-500">
                          {getStatusText(item.status)}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {new Date(item.createdAt).toLocaleString('zh-CN')}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex items-center space-x-2">
                        {item.status === 'completed' && (
                          <button
                            onClick={() => handleDownload(item)}
                            className="text-blue-600 hover:text-blue-900"
                          >
                            <Download className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          onClick={() => handleDelete(item.id)}
                          className="text-red-600 hover:text-red-900"
                        >
                          <Archive className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          
          {exportHistory.length === 0 && (
            <div className="text-center py-12">
              <Archive className="mx-auto h-12 w-12 text-gray-400 mb-4" />
              <p className="text-gray-500">暂无导出历史</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}