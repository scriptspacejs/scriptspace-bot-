
const fetch = require('node-fetch');

class KeepAliveService {
  constructor() {
    this.isRunning = false;
    this.intervals = [];
    this.baseUrl = process.env.REPL_URL || `http://0.0.0.0:${process.env.PORT || 3000}`;
    this.externalServices = [
      'https://uptimerobot.com',
      'https://httpbin.org/get',
      'https://api.github.com'
    ];
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;

    // Aggressive self-ping every 90 seconds
    this.intervals.push(setInterval(() => {
      this.selfPing();
    }, 90 * 1000));

    // External service pings every 3 minutes
    this.intervals.push(setInterval(() => {
      this.externalPing();
    }, 3 * 60 * 1000));

    // CPU activity every 45 seconds
    this.intervals.push(setInterval(() => {
      this.performActivity();
    }, 45 * 1000));

    // Random activity bursts
    this.intervals.push(setInterval(() => {
      this.randomActivity();
    }, 5 * 60 * 1000));

    // Emergency restart check every 7 seconds
    this.intervals.push(setInterval(() => {
      this.emergencyRestartCheck();
    }, 7 * 1000));

    console.log('🚀 Keep-alive service started with aggressive monitoring');
  }

  async selfPing() {
    try {
      const endpoints = ['/', '/health', '/ping', '/keepalive'];
      const promises = endpoints.map(endpoint => 
        fetch(`${this.baseUrl}${endpoint}`, {
          method: 'GET',
          timeout: 5000,
          headers: {
            'User-Agent': 'KeepAlive-Service/1.0',
            'X-Keep-Alive': 'true'
          }
        }).catch(() => null)
      );

      const results = await Promise.all(promises);
      const successful = results.filter(r => r && r.ok).length;
      
      if (successful > 0) {
        console.log(`✅ Self-ping successful (${successful}/${endpoints.length})`);
      } else {
        console.log('⚠️ All self-pings failed');
      }
    } catch (error) {
      console.log('❌ Self-ping error:', error.message);
    }
  }

  async externalPing() {
    try {
      const randomService = this.externalServices[Math.floor(Math.random() * this.externalServices.length)];
      const response = await fetch(randomService, {
        method: 'HEAD',
        timeout: 8000,
        headers: { 'User-Agent': 'Replit-KeepAlive/1.0' }
      });

      if (response.ok) {
        console.log(`✅ External ping successful: ${randomService}`);
      }
    } catch (error) {
      console.log('⚠️ External ping failed:', error.message);
    }
  }

  performActivity() {
    try {
      // CPU activity
      const start = Date.now();
      let operations = 0;
      while (Date.now() - start < 50) {
        operations += Math.random() * Math.random();
      }

      // Memory activity
      const tempArray = new Array(1000).fill(0).map(() => Math.random());
      tempArray.sort();

      // File system activity
      const stats = require('fs').statSync(__filename);
      
      console.log(`💓 Activity performed: ${operations.toFixed(0)} ops, ${tempArray.length} items processed`);
    } catch (error) {
      console.log('⚠️ Activity error:', error.message);
    }
  }

  randomActivity() {
    try {
      // Random computational tasks
      const tasks = [
        () => JSON.stringify(process.memoryUsage()),
        () => Buffer.alloc(1024).toString('base64'),
        () => new Date().toISOString().split('').reverse().join(''),
        () => Math.random().toString(36).substring(7)
      ];

      const randomTask = tasks[Math.floor(Math.random() * tasks.length)];
      const result = randomTask();
      
      console.log('🎲 Random activity completed');
    } catch (error) {
      console.log('⚠️ Random activity error:', error.message);
    }
  }

  emergencyRestartCheck() {
    try {
      const memoryUsage = process.memoryUsage();
      const heapUsedMB = memoryUsage.heapUsed / 1024 / 1024;
      
      // Emergency restart conditions (more aggressive than uptime monitor)
      if (heapUsedMB > 280) { // 280MB threshold
        console.log(`🚨 Emergency restart: Memory usage critical (${heapUsedMB.toFixed(2)}MB)`);
        process.exit(0);
      }

      // Check if process has been running for more than 20 hours
      const uptimeHours = process.uptime() / 3600;
      if (uptimeHours > 20) {
        console.log(`🚨 Emergency restart: Long uptime detected (${uptimeHours.toFixed(2)} hours)`);
        process.exit(0);
      }

      // Update last activity time
      this.lastActivityTime = Date.now();

    } catch (error) {
      console.error('❌ Emergency restart check failed:', error.message);
      // If emergency check fails, restart immediately
      process.exit(0);
    }
  }

  stop() {
    this.intervals.forEach(interval => clearInterval(interval));
    this.intervals = [];
    this.isRunning = false;
    console.log('🛑 Keep-alive service stopped');
  }
}

module.exports = KeepAliveService;
