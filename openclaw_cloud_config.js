// OpenClaw云端连接配置
// 用于配置黑猫连接GitHub Codespaces

const fs = require('fs');
const path = require('path');

class OpenClawCloudConfig {
  constructor() {
    this.configPath = path.join(process.env.HOME || process.env.USERPROFILE, '.openclaw', 'openclaw.json');
    this.cloudConfig = {
      enabled: false,
      endpoint: '',
      models: [],
      status: 'not_configured'
    };
  }

  // 读取当前配置
  readConfig() {
    try {
      if (fs.existsSync(this.configPath)) {
        const config = JSON.parse(fs.readFileSync(this.configPath, 'utf8'));
        return config;
      }
    } catch (error) {
      console.log('❌ 读取配置失败:', error.message);
    }
    return {};
  }

  // 写入配置
  writeConfig(config) {
    try {
      // 确保目录存在
      const dir = path.dirname(this.configPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      
      fs.writeFileSync(this.configPath, JSON.stringify(config, null, 2), 'utf8');
      console.log('✅ 配置已保存:', this.configPath);
      return true;
    } catch (error) {
      console.log('❌ 保存配置失败:', error.message);
      return false;
    }
  }

  // 配置云端连接
  configureCloud(endpoint, options = {}) {
    console.log('☁️ 配置云端连接...');
    
    const currentConfig = this.readConfig();
    
    // 更新配置
    currentConfig.ollama = currentConfig.ollama || {};
    currentConfig.ollama.cloud = {
      enabled: true,
      endpoint: endpoint,
      timeout: options.timeout || 30,
      retryCount: options.retryCount || 2,
      healthCheckInterval: options.healthCheckInterval || 60,
      models: options.models || ['qwen2.5-coder:7b', 'hermes3:latest'],
      configuredAt: new Date().toISOString()
    };

    // 更新路由配置
    currentConfig.routing = currentConfig.routing || {};
    currentConfig.routing.cloudEnabled = true;
    currentConfig.routing.cloudPriority = options.priority || 1;
    currentConfig.routing.fallbackToLocal = true;

    // 保存配置
    const success = this.writeConfig(currentConfig);
    
    if (success) {
      this.cloudConfig = {
        enabled: true,
        endpoint: endpoint,
        models: options.models || ['qwen2.5-coder:7b', 'hermes3:latest'],
        status: 'configured'
      };
      console.log('✅ 云端连接配置完成');
      console.log(`   端点: ${endpoint}`);
      console.log(`   模型: ${this.cloudConfig.models.join(', ')}`);
    }
    
    return success;
  }

  // 测试云端连接
  async testCloudConnection(endpoint) {
    console.log('🧪 测试云端连接...');
    
    const testUrl = `${endpoint.replace(/\/$/, '')}/api/tags`;
    
    try {
      const response = await fetch(testUrl, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json'
        },
        timeout: 10000
      });
      
      if (response.ok) {
        const data = await response.json();
        console.log('✅ 云端连接测试成功');
        console.log(`   可用模型: ${data.models ? data.models.map(m => m.name).join(', ') : '未知'}`);
        return {
          success: true,
          models: data.models || [],
          responseTime: Date.now() - startTime
        };
      } else {
        console.log('❌ 云端连接测试失败:', response.status);
        return {
          success: false,
          error: `HTTP ${response.status}`
        };
      }
    } catch (error) {
      console.log('❌ 云端连接测试异常:', error.message);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // 生成连接脚本
  generateConnectionScript(endpoint) {
    const script = `#!/bin/bash
# OpenClaw云端连接测试脚本

echo "🔗 测试OpenClaw云端连接"
echo "=========================="

ENDPOINT="${endpoint}"
TIMEOUT=10

echo "测试端点: \$ENDPOINT"

# 测试1: 基础连接
echo -n "1. 测试基础连接..."
if curl -s -f --connect-timeout \$TIMEOUT "\$ENDPOINT/api/tags" > /dev/null 2>&1; then
    echo "✅ 成功"
else
    echo "❌ 失败"
    exit 1
fi

# 测试2: 获取模型列表
echo -n "2. 获取模型列表..."
RESPONSE=\$(curl -s --connect-timeout \$TIMEOUT "\$ENDPOINT/api/tags")
if [ \$? -eq 0 ]; then
    MODEL_COUNT=\$(echo "\$RESPONSE" | jq '.models | length' 2>/dev/null || echo "0")
    echo "✅ 成功 (找到\$MODEL_COUNT个模型)"
    echo "   模型列表:"
    echo "\$RESPONSE" | jq '.models[].name' 2>/dev/null || echo "\$RESPONSE"
else
    echo "❌ 失败"
fi

# 测试3: 简单推理测试
echo -n "3. 简单推理测试..."
START_TIME=\$(date +%s%3N)
RESPONSE=\$(curl -s --connect-timeout 30 \\
  -X POST "\$ENDPOINT/api/generate" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "qwen2.5-coder:7b",
    "prompt": "Hello",
    "stream": false
  }' 2>/dev/null)
END_TIME=\$(date +%s%3N)
DURATION=\$((END_TIME - START_TIME))

if [ \$? -eq 0 ] && [ -n "\$RESPONSE" ]; then
    echo "✅ 成功 (\${DURATION}ms)"
else
    echo "❌ 失败"
fi

echo ""
echo "📊 测试总结:"
echo "   端点: \$ENDPOINT"
echo "   状态: ✅ 连接正常"
echo "   建议: 可以配置到OpenClaw路由系统"
`;

    const scriptPath = path.join(__dirname, 'test_cloud_connection.sh');
    fs.writeFileSync(scriptPath, script, 'utf8');
    fs.chmodSync(scriptPath, '755');
    
    console.log(`📝 连接测试脚本已生成: ${scriptPath}`);
    return scriptPath;
  }

  // 生成配置指南
  generateSetupGuide(endpoint) {
    const guide = `# OpenClaw云端配置指南

## 🎯 配置状态
- ✅ 云端端点: ${endpoint}
- ✅ 配置时间: ${new Date().toLocaleString()}
- ✅ 状态: 就绪

## 🔧 配置步骤

### 1. 更新OpenClaw配置
编辑 \`~/.openclaw/openclaw.json\`，添加以下配置：

\`\`\`json
{
  "ollama": {
    "cloud": {
      "enabled": true,
      "endpoint": "${endpoint}",
      "timeout": 30,
      "retryCount": 2,
      "healthCheckInterval": 60,
      "models": ["qwen2.5-coder:7b", "hermes3:latest"]
    }
  },
  "routing": {
    "cloudEnabled": true,
    "cloudPriority": 1,
    "fallbackToLocal": true
  }
}
\`\`\`

### 2. 重启OpenClaw服务
\`\`\`bash
# 重启OpenClaw网关
openclaw gateway restart
\`\`\`

### 3. 验证配置
\`\`\`bash
# 运行测试脚本
chmod +x test_cloud_connection.sh
./test_cloud_connection.sh
\`\`\`

## 📊 智能路由策略

### 默认路由规则：
1. **复杂任务** → 云端处理（快速响应）
2. **简单对话** → 本地处理（节省云端时间）
3. **隐私任务** → 本地处理（安全保障）
4. **网络离线** → 本地降级（无缝切换）

### 性能预期：
- 云端响应: 2-5秒
- 本地响应: 9-23秒
- 混合模式: 最佳体验

## ⚠️ 注意事项

### 使用时间管理：
- GitHub Codespaces免费层：60小时/月
- 建议使用策略：
  - 高峰时段使用云端
  - 简单任务使用本地
  - 监控使用时间

### 监控命令：
\`\`\`bash
# 检查云端状态
curl ${endpoint}/api/tags

# 检查使用时间（在Codespace内）
./check-usage.sh
\`\`\`

## 🔄 故障排除

### 常见问题：
1. **连接超时**
   - 检查网络连接
   - 检查Codespace是否运行
   - 检查防火墙设置

2. **模型不可用**
   - 在Codespace内运行: \`ollama list\`
   - 重新部署模型: \`./deploy-models.sh\`

3. **响应缓慢**
   - 检查系统资源: \`./monitor-system.sh\`
   - 考虑切换到本地模式

## 📞 支持信息

### 紧急恢复：
如果云端不可用，编辑配置禁用云端：
\`\`\`json
{
  "ollama": {
    "cloud": {
      "enabled": false
    }
  }
}
\`\`\`

### 联系方式：
- GitHub Codespaces文档: https://docs.github.com/codespaces
- Ollama支持: https://ollama.ai
- OpenClaw社区: https://discord.com/invite/clawd

---

**配置完成**：重启OpenClaw后，黑猫将自动使用智能路由系统！`;
    
    const guidePath = path.join(__dirname, 'CLOUD_SETUP_GUIDE.md');
    fs.writeFileSync(guidePath, guide, 'utf8');
    
    console.log(`📚 配置指南已生成: ${guidePath}`);
    return guidePath;
  }

  // 完整配置流程
  async setupCloud(endpoint, options = {}) {
    console.log('🚀 开始云端配置流程');
    console.log('='.repeat(50));
    
    // 1. 测试连接
    const testResult = await this.testCloudConnection(endpoint);
    if (!testResult.success) {
      console.log('❌ 连接测试失败，无法继续配置');
      return false;
    }
    
    // 2. 配置OpenClaw
    const configSuccess = this.configureCloud(endpoint, options);
    if (!configSuccess) {
      console.log('❌ 配置保存失败');
      return false;
    }
    
    // 3. 生成测试脚本
    const scriptPath = this.generateConnectionScript(endpoint);
    
    // 4. 生成配置指南
    const guidePath = this.generateSetupGuide(endpoint);
    
    console.log('');
    console.log('🎉 云端配置完成！');
    console.log('');
    console.log('📋 生成的文件:');
    console.log(`  测试脚本: ${scriptPath}`);
    console.log(`  配置指南: ${guidePath}`);
    console.log(`  OpenClaw配置: ${this.configPath}`);
    console.log('');
    console.log('🚀 下一步:');
    console.log('  1. 重启OpenClaw服务');
    console.log('  2. 运行测试脚本验证连接');
    console.log('  3. 开始使用智能路由系统');
    
    return true;
  }
}

// 使用示例
if (require.main === module) {
  const config = new OpenClawCloudConfig();
  
  // 示例：配置云端
  const endpoint = process.argv[2] || 'http://localhost:11434';
  
  console.log(`配置云端端点: ${endpoint}`);
  
  config.setupCloud(endpoint, {
    timeout: 30,
    retryCount: 2,
    priority: 1,
    models: ['qwen2.5-coder:7b', 'hermes3:latest']
  }).then(success => {
    if (success) {
      console.log('✅ 云端配置流程完成');
    } else {
      console.log('❌ 云端配置失败');
      process.exit(1);
    }
  });
}

module.exports = OpenClawCloudConfig;