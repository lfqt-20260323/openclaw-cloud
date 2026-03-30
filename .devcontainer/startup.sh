#!/bin/bash
# OpenClaw Cloud 启动脚本

echo "🌤️  OpenClaw Cloud 启动中..."
echo "================================"

# 等待系统完全启动
sleep 2

# 1. 启动Ollama服务
echo "1. 启动Ollama服务..."
/usr/local/bin/ollama-service.sh start

# 等待服务启动
sleep 5

# 2. 检查服务状态
echo "2. 检查服务状态..."
/usr/local/bin/ollama-service.sh status

# 3. 部署模型（如果未部署）
echo "3. 检查模型状态..."
if [ ! -f /root/.ollama/models/manifest.json ]; then
    echo "模型未部署，开始部署..."
    /usr/local/bin/deploy-models.sh
else
    echo "✅ 模型已部署"
fi

# 4. 显示系统信息
echo "4. 系统信息:"
/usr/local/bin/monitor-system.sh | head -20

# 5. 显示使用时间
echo "5. 使用时间状态:"
/usr/local/bin/check-usage.sh

# 6. 显示访问信息
echo ""
echo "🔗 访问信息:"
echo "  Ollama API: http://localhost:11434"
echo "  API测试: curl http://localhost:11434/api/tags"
echo "  模型列表: curl http://localhost:11434/api/tags | jq ."
echo ""
echo "📊 监控命令:"
echo "  系统状态: /usr/local/bin/monitor-system.sh"
echo "  服务状态: /usr/local/bin/ollama-service.sh status"
echo "  使用时间: /usr/local/bin/check-usage.sh"
echo ""
echo "🐱 OpenClaw Cloud 就绪！"
echo "   等待黑猫连接..."