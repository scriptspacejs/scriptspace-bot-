const fetch = require('node-fetch');
const { EmbedBuilder } = require('discord.js');

class UptimeMonitor {
  constructor(client) {
    this.client = client;
    this.startTime = Date.now();
    this.uptimeRobotApiKey = process.env.UPTIME_ROBOT_API_KEY;
    this.monitorUrl = process.env.MONITOR_URL || 'https://your-repl-name.replit.app';
    this.webhookUrl = process.env.UPTIME_WEBHOOK_URL;
    this.keepAliveInterval = null;
    this.healthCheckInterval = null;
    this.statsInterval = null;
    this.monitorData = {
      requests: 0,
      lastPing: null,
      status: 'online',
      errors: [],
      uptime: 0
    };

    this.setupMonitoring();
  }

  setupMonitoring() {
    // Keep-alive ping every 2 minutes
    this.keepAliveInterval = setInterval(() => {
      this.performKeepAlivePing();
    }, 2 * 60 * 1000);

    // Health check every 30 seconds
    this.healthCheckInterval = setInterval(() => {
      this.performHealthCheck();
    }, 30 * 1000);

    // Stats update every 5 minutes
    this.statsInterval = setInterval(() => {
      this.updateStats();
    }, 5 * 60 * 1000);

    // Auto-restart check every 8 seconds
    this.restartCheckInterval = setInterval(() => {
      this.checkForRestart();
    }, 8 * 1000);

    // CPU activity to prevent sleep every 60 seconds
    this.activityInterval = setInterval(() => {
      this.performCPUActivity();
    }, 60 * 1000);

    // Initial setup
    this.performHealthCheck();

    console.log('🔄 Enhanced uptime monitoring system initialized');
  }

  async performKeepAlivePing() {
    try {
      const endpoints = [
        this.monitorUrl,
        this.monitorUrl + '/health',
        this.monitorUrl + '/?t=' + Date.now()
      ];

      let successCount = 0;

      for (const endpoint of endpoints) {
        try {
          const response = await fetch(endpoint, {
            method: 'GET',
            timeout: 8000,
            headers: {
              'User-Agent': 'Discord-Bot-KeepAlive/2.0',
              'Cache-Control': 'no-cache',
              'X-Requested-With': 'KeepAlive'
            }
          });

          if (response.ok) {
            successCount++;
          }
        } catch (endpointError) {
          console.log(`⚠️ Endpoint ${endpoint} failed:`, endpointError.message);
        }
      }

      this.monitorData.requests++;
      this.monitorData.lastPing = new Date();

      if (successCount > 0) {
        this.monitorData.status = 'online';
        console.log(`✅ Keep-alive ping successful (${successCount}/${endpoints.length} endpoints)`);
      } else {
        this.monitorData.status = 'warning';
        console.log('⚠️ All keep-alive endpoints failed');
      }

      // Additional self-ping to internal server
      try {
        const selfPing = await fetch(`http://0.0.0.0:${process.env.PORT || 3000}/health`, {
          method: 'GET',
          timeout: 5000,
          headers: { 'User-Agent': 'SelfPing/1.0' }
        });
        if (selfPing.ok) {
          console.log('✅ Self-ping successful');
        }
      } catch (selfError) {
        console.log('⚠️ Self-ping failed:', selfError.message);
      }

    } catch (error) {
      this.monitorData.status = 'error';
      this.monitorData.errors.push({
        time: new Date(),
        error: error.message,
        type: 'keep_alive_ping'
      });
      console.error('❌ Keep-alive ping failed:', error.message);
    }
  }

  async performHealthCheck() {
    try {
      const memoryUsage = process.memoryUsage();
      this.monitorData.uptime = Date.now() - this.startTime;

      // Check memory usage (warn if over 200MB)
      if (memoryUsage.heapUsed > 200 * 1024 * 1024) {
        console.log('⚠️ High memory usage detected:', Math.round(memoryUsage.heapUsed / 1024 / 1024) + 'MB');
      }

      // Check if bot is still connected
      if (this.client.readyAt) {
        console.log('✅ Bot health check passed');
      } else {
        console.log('⚠️ Bot connection issue detected');
        this.monitorData.status = 'warning';
      }
    } catch (error) {
      this.monitorData.errors.push({
        time: new Date(),
        error: error.message,
        type: 'health_check'
      });
      console.error('❌ Health check failed:', error.message);
    }
  }

  async updateStats() {
    const stats = this.getStats();
    console.log('📊 Uptime Stats:', {
      uptime: stats.uptime,
      requests: this.monitorData.requests,
      status: this.monitorData.status,
      memory: Math.round(process.memoryUsage().heapUsed / 1024 / 1024) + 'MB'
    });

    // Send webhook if configured
    if (this.webhookUrl) {
      await this.sendWebhookUpdate(stats);
    }
  }

  async checkForRestart() {
    try {
      const memoryUsage = process.memoryUsage();
      const uptimeHours = (Date.now() - this.startTime) / (1000 * 60 * 60);

      // Restart conditions
      if (memoryUsage.heapUsed > 300 * 1024 * 1024 || uptimeHours > 24) {
        console.log('🔄 Initiating auto-restart due to resource optimization...');
        process.exit(0);
      }

      // Perform additional health checks
      if (this.monitorData.errors.length > 10) {
        console.log('⚠️ High error count detected, restarting...');
        process.exit(0);
      }

    } catch (error) {
      console.error('❌ Restart check failed:', error.message);
    }
  }

  performCPUActivity() {
    try {
      // Perform light CPU activity to prevent Replit from sleeping
      const start = Date.now();
      let count = 0;
      while (Date.now() - start < 10) {
        count++;
      }

      // Also perform some I/O operations
      const memUsage = process.memoryUsage();

      // Log activity every hour
      if (this.monitorData.requests % 30 === 0) {
        console.log('💓 CPU activity performed, keeping Repl active');
      }
    } catch (error) {
      console.error('❌ CPU activity failed:', error.message);
    }
  }

  async sendWebhookUpdate(stats) {
    try {
      const embed = {
        title: '📊 Bot Uptime Report',
        color: this.monitorData.status === 'online' ? 0x00FF00 : 
               this.monitorData.status === 'warning' ? 0xFFFF00 : 0xFF0000,
        fields: [
          { name: 'Status', value: this.monitorData.status.toUpperCase(), inline: true },
          { name: 'Uptime', value: stats.uptime, inline: true },
          { name: 'Requests', value: this.monitorData.requests.toString(), inline: true },
          { name: 'Memory Usage', value: stats.memory, inline: true },
          { name: 'Last Ping', value: this.monitorData.lastPing ? this.monitorData.lastPing.toLocaleString() : 'Never', inline: true },
          { name: 'Servers', value: this.client.guilds.cache.size.toString(), inline: true }
        ],
        timestamp: new Date().toISOString()
      };

      await fetch(this.webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ embeds: [embed] })
      });
    } catch (error) {
      console.error('❌ Webhook update failed:', error.message);
    }
  }

  getStats() {
    const uptimeMs = Date.now() - this.startTime;
    const days = Math.floor(uptimeMs / (1000 * 60 * 60 * 24));
    const hours = Math.floor((uptimeMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((uptimeMs % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((uptimeMs % (1000 * 60)) / 1000);

    return {
      uptime: `${days}d ${hours}h ${minutes}m ${seconds}s`,
      uptimeMs: uptimeMs,
      requests: this.monitorData.requests,
      status: this.monitorData.status,
      memory: Math.round(process.memoryUsage().heapUsed / 1024 / 1024) + 'MB',
      lastPing: this.monitorData.lastPing,
      errors: this.monitorData.errors.slice(-5)
    };
  }

  getUptimeEmbed() {
    const stats = this.getStats();

    return new EmbedBuilder()
      .setColor(this.monitorData.status === 'online' ? 0x00FF00 : 
               this.monitorData.status === 'warning' ? 0xFFFF00 : 0xFF0000)
      .setTitle('📊 Bot Uptime Statistics')
      .addFields(
        { name: 'Status', value: this.monitorData.status.toUpperCase(), inline: true },
        { name: 'Uptime', value: stats.uptime, inline: true },
        { name: 'Memory Usage', value: stats.memory, inline: true },
        { name: 'Keep-Alive Requests', value: stats.requests.toString(), inline: true },
        { name: 'Last Ping', value: stats.lastPing ? `<t:${Math.floor(stats.lastPing.getTime() / 1000)}:R>` : 'Never', inline: true },
        { name: 'Servers', value: this.client.guilds.cache.size.toString(), inline: true }
      )
      .setFooter({ text: 'Bot Uptime Monitoring • Updates every 10 minutes' })
      .setTimestamp();
  }

  cleanup() {
    if (this.keepAliveInterval) clearInterval(this.keepAliveInterval);
    if (this.healthCheckInterval) clearInterval(this.healthCheckInterval);
    if (this.statsInterval) clearInterval(this.statsInterval);
    if (this.restartCheckInterval) clearInterval(this.restartCheckInterval);
    if (this.activityInterval) clearInterval(this.activityInterval);
    console.log('🛑 Enhanced uptime monitoring stopped');
  }
}

module.exports = UptimeMonitor;