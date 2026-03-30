#!/bin/bash
# OpenClaw Cloud 环境设置脚本

set -e  # 出错时退出

echo "🚀 OpenClaw Cloud 环境设置开始..."
echo "======================================"

# 1. 系统更新和基础工具
echo "📦 更新系统并安装基础工具..."
apt-get update
apt-get upgrade -y
apt-get install -y \
    curl \
    wget \
    git \
    build-essential \
    jq \
    htop \
    net-tools \
    python3 \
    python3-pip \
    nodejs \
    npm

# 2. 安装Ollama
echo "🧠 安装Ollama..."
curl -fsSL https://ollama.ai/install.sh | sh

# 3. 创建Ollama配置目录
echo "⚙️ 配置Ollama..."
mkdir -p /etc/ollama
cat > /etc/ollama/config.json << 'EOF'
{
  "host": "0.0.0.0",
  "port": 11434,
  "num_parallel": 4,
  "num_gpu_layers": 0,
  "main_gpu": 0,
  "keep_alive": "10m",
  "tls": {
    "enabled": false
  }
}
EOF

# 4. 创建服务管理用户
echo "👤 创建服务用户..."
useradd -m -s /bin/bash ollama || true
usermod -aG docker ollama || true

# 5. 设置环境变量
echo "🔧 设置环境变量..."
cat >> /etc/profile.d/ollama.sh << 'EOF'
export OLLAMA_HOST=0.0.0.0
export OLLAMA_NUM_PARALLEL=4
export OLLAMA_KEEP_ALIVE=10m
export PATH=$PATH:/usr/local/bin
EOF

source /etc/profile.d/ollama.sh

# 6. 创建模型部署脚本
echo "📝 创建部署脚本..."
cat > /usr/local/bin/deploy-models.sh << 'EOF'
#!/bin/bash
echo "开始部署AI模型..."

# 切换到ollama用户环境
su - ollama << 'USEREOF'

echo "1. 拉取主模型: qwen2.5-coder:7b..."
ollama pull qwen2.5-coder:7b

echo "2. 拉取增强模型: hermes3:latest..."
ollama pull hermes3:latest

echo "3. 测试模型响应..."
ollama run qwen2.5-coder:7b "Hello from GitHub Codespaces" > /tmp/model_test.log 2>&1

if [ $? -eq 0 ]; then
    echo "✅ 模型部署成功"
    echo "测试输出:"
    head -5 /tmp/model_test.log
else
    echo "❌ 模型部署失败"
    cat /tmp/model_test.log
fi

USEREOF
EOF

chmod +x /usr/local/bin/deploy-models.sh

# 7. 创建服务管理脚本
echo "🛠️ 创建服务管理脚本..."
cat > /usr/local/bin/ollama-service.sh << 'EOF'
#!/bin/bash

case "$1" in
    start)
        echo "启动Ollama服务..."
        su - ollama -c "ollama serve > /var/log/ollama.log 2>&1 &"
        sleep 3
        echo "服务PID: $(pgrep -f 'ollama serve')"
        ;;
    stop)
        echo "停止Ollama服务..."
        pkill -f "ollama serve"
        sleep 2
        echo "服务已停止"
        ;;
    status)
        echo "检查Ollama服务状态..."
        if pgrep -f "ollama serve" > /dev/null; then
            echo "✅ Ollama服务正在运行"
            echo "进程信息:"
            ps aux | grep ollama | grep -v grep
            echo -e "\nAPI测试:"
            curl -s http://localhost:11434/api/tags | jq . 2>/dev/null || echo "API未响应"
        else
            echo "❌ Ollama服务未运行"
        fi
        ;;
    restart)
        $0 stop
        $0 start
        ;;
    logs)
        echo "查看服务日志..."
        tail -f /var/log/ollama.log
        ;;
    *)
        echo "用法: $0 {start|stop|status|restart|logs}"
        exit 1
        ;;
esac
EOF

chmod +x /usr/local/bin/ollama-service.sh

# 8. 创建监控脚本
echo "📊 创建监控脚本..."
cat > /usr/local/bin/monitor-system.sh << 'EOF'
#!/bin/bash
echo "📈 系统资源监控报告"
echo "======================"
echo "生成时间: $(date)"
echo ""

# CPU使用
echo "CPU使用率:"
top -bn1 | grep "Cpu(s)" | awk '{print "  " $2 "%"}'

# 内存使用
echo -e "\n内存使用:"
free -h | awk 'NR<=2 {print "  " $0}'

# 磁盘使用
echo -e "\n磁盘使用:"
df -h / | awk 'NR>1 {print "  " $0}'

# Ollama状态
echo -e "\nOllama状态:"
if pgrep -f "ollama serve" > /dev/null; then
    echo "  ✅ 服务运行中"
    echo "  进程数: $(ps aux | grep ollama | grep -v grep | wc -l)"
    echo "  内存占用: $(ps aux | grep ollama | grep -v grep | awk '{sum+=$6} END {print sum/1024 " MB"}')"
else
    echo "  ❌ 服务未运行"
fi

# 模型状态
echo -e "\n模型状态:"
if [ -d "/root/.ollama/models" ]; then
    echo "  模型目录: /root/.ollama/models"
    echo "  模型数量: $(find /root/.ollama/models -name "*.bin" | wc -l)"
    echo "  总大小: $(du -sh /root/.ollama/models | cut -f1)"
else
    echo "  模型目录不存在"
fi

# 网络连接
echo -e "\n网络连接:"
netstat -tlnp | grep 11434 || echo "  Ollama端口未监听"
EOF

chmod +x /usr/local/bin/monitor-system.sh

# 9. 创建使用时间监控
echo "⏰ 创建使用时间监控..."
cat > /usr/local/bin/check-usage.sh << 'EOF'
#!/bin/bash
# GitHub Codespaces使用时间监控

echo "GitHub Codespaces使用时间监控"
echo "=============================="

# 获取当前时间
NOW=$(date +%s)
MONTH_START=$(date -d "$(date +%Y-%m-01)" +%s)
MONTH_END=$(date -d "$(date +%Y-%m-01) +1 month" +%s)

# 计算本月已过时间（秒）
ELAPSED=$((NOW - MONTH_START))
TOTAL_MONTH=$((MONTH_END - MONTH_START))

# GitHub免费层：60小时 = 216000秒
FREE_LIMIT=216000
USED_PERCENT=$((ELAPSED * 100 / TOTAL_MONTH))

# 计算剩余时间
if [ $ELAPSED -lt $FREE_LIMIT ]; then
    REMAINING=$((FREE_LIMIT - ELAPSED))
    REMAINING_HOURS=$((REMAINING / 3600))
    REMAINING_MINUTES=$(((REMAINING % 3600) / 60))
    
    echo "✅ 使用状态: 正常"
    echo "本月已使用: $((ELAPSED / 3600))小时 $(((ELAPSED % 3600) / 60))分钟"
    echo "剩余时间: ${REMAINING_HOURS}小时 ${REMAINING_MINUTES}分钟"
    echo "使用比例: ${USED_PERCENT}%"
    
    if [ $REMAINING_HOURS -lt 10 ]; then
        echo "⚠️  警告: 剩余时间不足10小时"
    fi
else
    OVER=$((ELAPSED - FREE_LIMIT))
    OVER_HOURS=$((OVER / 3600))
    
    echo "🚨 使用状态: 已超限"
    echo "超出时间: ${OVER_HOURS}小时"
    echo "建议: 立即切换到本地模式"
fi

# 每日预算计算
DAYS_IN_MONTH=$(date -d "$(date +%Y-%m-01) +1 month -1 day" +%d)
DAILY_BUDGET=$((FREE_LIMIT / DAYS_IN_MONTH))
TODAY_USAGE=$((ELAPSED - (($(date +%d) - 1) * 86400)))  # 简化计算

echo -e "\n📅 每日预算:"
echo "  每日限额: $((DAILY_BUDGET / 3600))小时"
echo "  今日已用: $((TODAY_USAGE / 3600))小时"
echo "  今日剩余: $(((DAILY_BUDGET - TODAY_USAGE) / 3600))小时"
EOF

chmod +x /usr/local/bin/check-usage.sh

# 10. 设置启动服务
echo "🔌 设置启动服务..."
cat > /etc/systemd/system/ollama.service << 'EOF'
[Unit]
Description=Ollama AI Service
After=network.target docker.service
Requires=docker.service

[Service]
Type=simple
User=ollama
ExecStart=/usr/local/bin/ollama run qwen2.5-coder:7b --keep-alive 600
Restart=on-failure
RestartSec=5
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload

echo ""
echo "✅ 环境设置完成！"
echo ""
echo "📋 可用命令:"
echo "  ollama-service.sh start    - 启动Ollama服务"
echo "  ollama-service.sh status   - 检查服务状态"
echo "  deploy-models.sh          - 部署AI模型"
echo "  monitor-system.sh         - 查看系统状态"
echo "  check-usage.sh            - 检查使用时间"
echo ""
echo "🚀 下一步: 启动服务并部署模型"