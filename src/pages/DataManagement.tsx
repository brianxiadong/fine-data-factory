import React, { useState, useMemo } from 'react';
import { Search, Filter, Edit3, Trash2, CheckCircle, Download, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { useDataStore, type QAData } from '../store/useDataStore';

export default function DataManagement() {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterTag, setFilterTag] = useState('all');
  const [filterQuality, setFilterQuality] = useState('all');
  const [selectedItems, setSelectedItems] = useState<string[]>([]);
  const [editingItem, setEditingItem] = useState<QAData | null>(null);
  
  // 使用数据存储
  const { generatedData, updateQAData, deleteQAData, batchDeleteQAData, exportData } = useDataStore();

  const handleExport = () => {
    try {
      exportData('json');
      toast.success('数据导出成功');
    } catch (error) {
      toast.error('数据导出失败');
    }
  };

  const filteredData = useMemo(() => {
    return generatedData.filter(item => {
      const matchesSearch = item.query.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           item.response.toLowerCase().includes(searchTerm.toLowerCase());
      
      const matchesTag = filterTag === 'all' || item.tag === filterTag;
      
      const matchesQuality = filterQuality === 'all' ||
        (filterQuality === 'high' && item.quality >= 0.8) ||
        (filterQuality === 'medium' && item.quality >= 0.6 && item.quality < 0.8) ||
        (filterQuality === 'low' && item.quality < 0.6);
      
      return matchesSearch && matchesTag && matchesQuality;
    });
  }, [generatedData, searchTerm, filterTag, filterQuality]);

  const handleSelectItem = (id: string) => {
    setSelectedItems(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    if (selectedItems.length === filteredData.length) {
      setSelectedItems([]);
    } else {
      setSelectedItems(filteredData.map(item => item.id));
    }
  };

  const handleEdit = (item: QAData) => {
    setEditingItem(item);
  };

  const handleSaveEdit = () => {
    if (editingItem) {
      updateQAData(editingItem.id, editingItem);
      setEditingItem(null);
      toast.success('数据已更新');
    }
  };

  const handleDelete = (id: string) => {
    deleteQAData(id);
    setSelectedItems(prev => prev.filter(item => item !== id));
    toast.success('数据已删除');
  };

  const handleBatchDelete = () => {
    batchDeleteQAData(selectedItems);
    setSelectedItems([]);
    toast.success(`已删除 ${selectedItems.length} 条数据`);
  };

  const getQualityColor = (quality: number) => {
    if (quality >= 0.8) return 'bg-green-100 text-green-800';
    if (quality >= 0.6) return 'bg-yellow-100 text-yellow-800';
    return 'bg-red-100 text-red-800';
  };

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">数据管理</h1>
          <p className="text-gray-600">查看、编辑和管理生成的QA训练数据</p>
        </div>

        {/* 搜索和筛选 */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
          <div className="flex flex-col lg:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input
                  type="text"
                  placeholder="搜索问题或答案内容..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
            
            <div className="flex gap-4">
              <select
                value={filterTag}
                onChange={(e) => setFilterTag(e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">所有标签</option>
                <option value="zh">中文</option>
                <option value="en">英文</option>
              </select>
              
              <select
                value={filterQuality}
                onChange={(e) => setFilterQuality(e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">所有质量</option>
                <option value="high">高质量 (&gt;=80%)</option>
                <option value="medium">中等质量 (60-79%)</option>
                <option value="low">低质量 (&lt;60%)</option>
              </select>
              
              <button 
                onClick={handleExport}
                className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                <Download className="h-4 w-4" />
                <span>导出数据</span>
              </button>
            </div>
          </div>
          
          {selectedItems.length > 0 && (
            <div className="mt-4 flex items-center justify-between bg-blue-50 rounded-lg p-3">
              <span className="text-sm text-blue-700">
                已选择 {selectedItems.length} 项
              </span>
              <button
                onClick={handleBatchDelete}
                className="text-sm text-red-600 hover:text-red-800 font-medium"
              >
                批量删除
              </button>
            </div>
          )}
        </div>

        {/* 数据表格 */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left">
                    <input
                      type="checkbox"
                      checked={selectedItems.length === filteredData.length && filteredData.length > 0}
                      onChange={handleSelectAll}
                      className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    />
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    ID
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    问题
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    答案
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    质量
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    状态
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    操作
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredData.map((item) => (
                  <tr key={item.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <input
                          type="checkbox"
                          checked={selectedItems.includes(item.id)}
                          onChange={() => handleSelectItem(item.id)}
                          className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                        />
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      #{item.id}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900 max-w-xs truncate">
                      {item.query}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900 max-w-md truncate">
                      {item.response}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        getQualityColor(item.quality)
                      }`}>
                        {(item.quality * 100).toFixed(0)}%
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                        已生成
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex items-center space-x-2">
                        <button
                          onClick={() => handleEdit(item)}
                          className="text-blue-600 hover:text-blue-900"
                          title="编辑"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(item.id)}
                          className="text-red-600 hover:text-red-900"
                          title="删除"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          
          {filteredData.length === 0 && (
            <div className="text-center py-12">
              <Filter className="mx-auto h-12 w-12 text-gray-400 mb-4" />
              <p className="text-gray-500">没有找到匹配的数据</p>
            </div>
          )}
        </div>

        {/* 编辑模态框 */}
        {editingItem && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-lg max-w-2xl w-full max-h-[80vh] overflow-y-auto">
              <div className="p-6">
                <h3 className="text-lg font-medium mb-4">编辑QA数据</h3>
                
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      问题
                    </label>
                    <textarea
                      value={editingItem.query}
                      onChange={(e) => setEditingItem(prev => prev ? { ...prev, query: e.target.value } : null)}
                      rows={3}
                      className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      答案
                    </label>
                    <textarea
                      value={editingItem.response}
                      onChange={(e) => setEditingItem(prev => prev ? { ...prev, response: e.target.value } : null)}
                      rows={5}
                      className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      标签
                    </label>
                    <select
                      value={editingItem.tag}
                      onChange={(e) => setEditingItem(prev => prev ? { ...prev, tag: e.target.value } : null)}
                      className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="zh">中文</option>
                      <option value="en">英文</option>
                    </select>
                  </div>
                </div>
                
                <div className="flex justify-end space-x-3 mt-6">
                  <button
                    onClick={() => setEditingItem(null)}
                    className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200"
                  >
                    取消
                  </button>
                  <button
                    onClick={handleSaveEdit}
                    className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700"
                  >
                    保存
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}