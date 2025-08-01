import { ArrowRight, Upload, Cpu, Database, Download, BarChart3, Users, Clock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useDataStore } from '../store/useDataStore';

export default function Home() {
  const { stats, generatedData, processedFiles } = useDataStore();
  const features = [
    {
      icon: Upload,
      title: '智能文件导入',
      description: '支持Word、Markdown、TXT等多种格式，自动提取文本内容',
      color: 'bg-blue-500'
    },
    {
      icon: Cpu,
      title: '大模型处理',
      description: '集成Ollama API，自动生成高质量的QA训练数据',
      color: 'bg-green-500'
    },
    {
      icon: Database,
      title: '数据管理',
      description: '可视化管理生成的数据，支持编辑、筛选和质量评估',
      color: 'bg-purple-500'
    },
    {
      icon: Download,
      title: '灵活导出',
      description: '支持JSONL、JSON、CSV等多种格式导出，满足不同需求',
      color: 'bg-orange-500'
    }
  ];

  const statsData = [
    { label: '已处理文件', value: stats.totalFiles.toLocaleString(), icon: Upload },
    { label: '生成数据条数', value: stats.totalQAData.toLocaleString(), icon: Database },
    { label: '平均质量评分', value: `${(stats.averageQuality * 100).toFixed(0)}%`, icon: BarChart3 },
    { label: '总字数', value: stats.totalWords.toLocaleString(), icon: Clock }
  ];

  const workflow = [
    { step: 1, title: '上传文件', description: '导入Word、Markdown等文档' },
    { step: 2, title: '配置模型', description: '设置大模型参数和提示词' },
    { step: 3, title: '生成数据', description: '自动生成QA训练数据' },
    { step: 4, title: '管理导出', description: '编辑数据并导出为训练文件' }
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Hero Section */}
      <div className="bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-800 text-white">
        <div className="max-w-7xl mx-auto px-6 py-20">
          <div className="text-center">
            <h1 className="text-5xl font-bold mb-6">
              微调数据工厂
            </h1>
            <p className="text-xl text-blue-100 mb-8 max-w-3xl mx-auto">
              智能化的训练数据生成平台，帮助您从文档中自动生成高质量的QA训练数据集，
              大幅提升AI模型微调的数据准备效率
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link
                to="/import"
                className="inline-flex items-center px-8 py-3 bg-white text-blue-600 font-semibold rounded-lg hover:bg-gray-100 transition-colors"
              >
                开始使用
                <ArrowRight className="ml-2 h-5 w-5" />
              </Link>
              <Link
                to="/generation"
                className="inline-flex items-center px-8 py-3 border-2 border-white text-white font-semibold rounded-lg hover:bg-white hover:text-blue-600 transition-colors"
              >
                查看演示
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Stats Section */}
      <div className="bg-white py-16">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-8">
            {statsData.map((stat, index) => {
              const Icon = stat.icon;
              return (
                <div key={index} className="text-center">
                  <div className="inline-flex items-center justify-center w-12 h-12 bg-blue-100 rounded-lg mb-4">
                    <Icon className="h-6 w-6 text-blue-600" />
                  </div>
                  <div className="text-3xl font-bold text-gray-900 mb-2">{stat.value}</div>
                  <div className="text-gray-600">{stat.label}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Features Section */}
      <div className="py-20">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">
              核心功能特性
            </h2>
            <p className="text-xl text-gray-600 max-w-3xl mx-auto">
              从文件导入到数据导出，提供完整的训练数据生成解决方案
            </p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {features.map((feature, index) => {
              const Icon = feature.icon;
              return (
                <div key={index} className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow">
                  <div className={`inline-flex items-center justify-center w-12 h-12 ${feature.color} rounded-lg mb-4`}>
                    <Icon className="h-6 w-6 text-white" />
                  </div>
                  <h3 className="text-xl font-semibold text-gray-900 mb-2">
                    {feature.title}
                  </h3>
                  <p className="text-gray-600">
                    {feature.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Workflow Section */}
      <div className="bg-white py-20">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">
              使用流程
            </h2>
            <p className="text-xl text-gray-600">
              四个简单步骤，快速生成训练数据
            </p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {workflow.map((item, index) => (
              <div key={index} className="text-center">
                <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-600 text-white rounded-full text-xl font-bold mb-4">
                  {item.step}
                </div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">
                  {item.title}
                </h3>
                <p className="text-gray-600">
                  {item.description}
                </p>
                {index < workflow.length - 1 && (
                  <div className="hidden lg:block absolute top-8 left-full w-full">
                    <ArrowRight className="h-6 w-6 text-gray-300 mx-auto" />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* CTA Section */}
      <div className="bg-gradient-to-r from-blue-600 to-indigo-700 text-white py-16">
        <div className="max-w-4xl mx-auto text-center px-6">
          <h2 className="text-3xl font-bold mb-4">
            准备好开始生成训练数据了吗？
          </h2>
          <p className="text-xl text-blue-100 mb-8">
            立即体验智能化的数据生成流程，提升您的AI模型训练效率
          </p>
          <Link
            to="/import"
            className="inline-flex items-center px-8 py-3 bg-white text-blue-600 font-semibold rounded-lg hover:bg-gray-100 transition-colors"
          >
            立即开始
            <ArrowRight className="ml-2 h-5 w-5" />
          </Link>
        </div>
      </div>
    </div>
  );
}