# GitHub Codespaces 云端部署准备指南

## 🎯 部署目标
在GitHub Codespaces免费层（4核8GB，60小时/月）部署Ollama和模型，作为黑猫的云端增强层。

## 📋 准备工作

### 1. GitHub账户要求
- 账户：`lfqt-20260323` (13702809613@163.com)
- 需要：Personal Access Token (PAT) with `repo` and `codespace`权限

### 2. 仓库创建
```bash
# 你需要手动创建的仓库
仓库名：openclaw-cloud
描述：黑猫云端部署 - Ollama模型服务
权限：Public或Private（建议Private）
```

### 3. Codespace配置
在仓库中创建`.devcontainer/devcontainer.json`：
```json
{
  "name": "OpenClaw Cloud",
  "image": "mcr.microsoft.com/devcontainers/base:ubuntu",
  "features": {
    "ghcr.io/devcontainers/features/common-utils:2": {},
    "ghcr.io/devcontainers/features/docker-in-docker:2": {}
  },
  "customizations": {
    "vscode": {
      "extensions": [
        "ms-vscode.remote-explorer"
      ]
    }
  },
  "postCreateCommand": "bash .devcontainer/setup.sh",
  "remoteUser": "root"
}
```

## 🚀 部署脚本

### 1. 基础环境设置 (setup.sh)
```bash
#!/bin/bash
# .devcontainer/setup.sh

echo "🚀 开始设置OpenClaw云端环境..."

# 更新系统
apt-get update && apt-get upgrade -y

# 安装基础工具
apt-get install -y curl wget git build-essential

# 安装Ollama
curl -fsSL https://ollama.ai/install.sh | sh

# 创建服务用户
useradd -m -s /bin/bash ollama
usermod -aG docker ollama

# 配置Ollama
mkdir -p /etc/ollama
cat > /etc/ollama/config.json << 'EOF'
{
  "host": "0.0.0.0",
  "port": 11434,
  "num_parallel": 4,
  "keep_alive": "10m"
}
EOF

chown -R ollama:ollama /etc/ollama

echo "✅ 基础环境设置完成"
```

### 2. 模型部署脚本 (deploy_models.sh)
```bash
#!/bin/bash
# 模型部署脚本

echo "🧠 开始部署AI模型..."

# 切换到ollama用户
su - ollama << 'EOF'

# 拉取模型（选择1-2个主要模型）
echo "1. 拉取hermes3:latest..."
ollama pull hermes3:latest

echo "2. 拉取qwen2.5-coder:7b..."
ollama pull qwen2.5-coder:7b

# 启动Ollama服务
echo "3. 启动Ollama服务..."
ollama serve &

# 等待服务启动
sleep 10

# 测试模型
echo "4. 测试模型响应..."
ollama run hermes3:latest "Hello from GitHub Codespaces" > /tmp/test_output.txt

echo "✅ 模型部署完成"
EOF
```

### 3. 服务管理脚本 (manage_service.sh)
```bash
#!/bin/bash
# 服务管理脚本

case "$1" in
  start)
    echo "启动Ollama服务..."
    su - ollama -c "ollama serve &"
    sleep 5
    echo "服务已启动"
    ;;
  stop)
    echo "停止Ollama服务..."
    pkill -f "ollama serve"
    sleep 2
    echo "服务已停止"
    ;;
  status)
    echo "检查服务状态..."
    if pgrep -f "ollama serve" > /dev/null; then
      echo "✅ Ollama服务正在运行"
      # 测试连接
      curl -s http://localhost:11434/api/tags | jq .
    else
      echo "❌ Ollama服务未运行"
    fi
    ;;
  restart)
    $0 stop
    $0 start
    ;;
  *)
    echo "用法: $0 {start|stop|status|restart}"
    exit 1
    ;;
esac
```

### 4. 监控脚本 (monitor.sh)
```bash
#!/bin/bash
# 资源监控脚本

echo "📊 系统资源监控"
echo "================"

# CPU使用
echo "CPU使用率:"
top -bn1 | grep "Cpu(s)" | awk '{print $2}' | cut -d'%' -f1

# 内存使用
echo -e "\n内存使用:"
free -h

# 磁盘使用
echo -e "\n磁盘使用:"
df -h /

# Ollama进程
echo -e "\nOllama进程:"
ps aux | grep ollama | grep -v grep

# 模型内存
echo -e "\n模型内存占用:"
du -sh ~ollama/.ollama/models/

# 网络连接
echo -e "\n网络连接:"
netstat -tlnp | grep 11434
```

## 🔧 配置OpenClaw连接云端

### 1. OpenClaw配置更新
```json
// 在openclaw.json中添加
"ollama": {
  "cloud_endpoint": "https://your-codespace-url.app.github.dev:11434",
  "local_endpoint": "http://localhost:11434",
  "timeout": 30,
  "retry_count": 2
}
```

### 2. 智能路由更新
```javascript
// 更新路由配置，添加云端层
cloud_enhanced: {
  name: '云端增强层',
  endpoint: process.env.CLOUD_OLLAMA_URL || 'https://your-codespace-url:11434',
  model: 'hermes3:latest',
  capabilities: ['complex_reasoning', 'large_context'],
  estimated_response_time: 2.5,
  priority: 1, // 高优先级
  enabled: true,
  requires_network: true
}
```

## 📊 成本和使用管理

### 免费层限制：
- **每月60小时** = 平均每天2小时
- **4核CPU，8GB内存**
- **32GB存储**

### 使用策略：
```bash
# 使用时间监控脚本
#!/bin/bash
# check_usage.sh

# 获取本月已使用时间
USED_HOURS=$(curl -s -H "Authorization: token $GITHUB_TOKEN" \
  "https://api.github.com/user/codespaces" | \
  jq '[.[] | select(.state == "Available") | .duration_in_minutes] | add / 60')

REMAINING_HOURS=$((60 - USED_HOURS))
DAILY_BUDGET=$((REMAINING_HOURS / $(date -d "$(date +%Y-%m-01) +1 month" +%d)))

echo "本月已使用: ${USED_HOURS}小时"
echo "剩余时间: ${REMAINING_HOURS}小时"
echo "每日预算: ${DAILY_BUDGET}小时"

if [ $REMAINING_HOURS -lt 10 ]; then
  echo "⚠️  警告: 剩余时间不足10小时"
  # 发送通知或自动降级到本地
fi
```

### 自动调度策略：
1. **高峰时段**：使用云端（响应快）
2. **复杂任务**：使用云端（能力强）
3. **简单任务**：使用本地（节省时间）
4. **接近限额**：自动降级到本地

## 🚨 故障排除

### 常见问题：
1. **Codespace启动失败**
   - 检查PAT权限
   - 检查仓库访问权限
   - 检查.devcontainer配置

2. **Ollama服务无法启动**
   ```bash
   # 检查日志
   journalctl -u ollama
   
   # 手动启动测试
   su - ollama -c "ollama serve --verbose"
   ```

3. **模型下载失败**
   ```bash
   # 检查网络
   curl -I https://ollama.ai
   
   # 使用代理（如果需要）
   export HTTP_PROXY=http://your-proxy:port
   export HTTPS_PROXY=http://your-proxy:port
   ```

4. **连接超时**
   ```bash
   # 测试连接
   curl -v http://localhost:11434/api/tags
   
   # 检查防火墙
   ufw status
   ```

## 📈 性能优化建议

### 1. 模型选择优化
```bash
# 测试不同模型的性能
ollama run hermes3:latest --benchmark
ollama run qwen2.5-coder:7b --benchmark

# 选择响应最快的作为主模型
```

### 2. 资源配置优化
```bash
# 调整Ollama配置
cat > /etc/ollama/config.json << 'EOF'
{
  "num_parallel": 2,  # 根据CPU核心调整
  "num_gpu_layers": 0, # Codespaces无GPU
  "main_gpu": 0,
  "keep_alive": "5m",
  "host": "0.0.0.0",
  "port": 11434
}
EOF
```

### 3. 缓存优化
```bash
# 预热常用模型
ollama pull hermes3:latest
ollama run hermes3:latest --keep-alive 300
```

## 🔄 部署流程总结

### 阶段1：准备（你完成）
1. ✅ 创建GitHub仓库 `openclaw-cloud`
2. ✅ 生成PAT with `repo`和`codespace`权限
3. ✅ 创建Codespace环境

### 阶段2：部署（我执行）
1. ⚙️ 配置.devcontainer环境
2. 🐳 安装Ollama和依赖
3. 🧠 部署AI模型
4. 🔧 配置服务和监控

### 阶段3：集成（共同完成）
1. 🔗 更新OpenClaw配置连接云端
2. 🧪 测试云端-本地协同工作
3. 📊 优化路由策略和性能
4. 🚀 正式上线运行

## 📞 支持信息

### 紧急联系人：
- **GitHub支持**：https://docs.github.com/codespaces
- **Ollama文档**：https://ollama.ai
- **OpenClaw社区**：https://discord.com/invite/clawd

### 监控指标：
- 响应时间：< 3秒（目标）
- 可用性：> 99%
- 成本：0元/月（免费层内）

---

**下一步**：请创建GitHub仓库并PAT，我将完成部署配置。