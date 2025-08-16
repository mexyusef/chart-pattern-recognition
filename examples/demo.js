const axios = require('axios');
const { PatternWebSocketClient, generateSampleData } = require('./websocket-client');

/**
 * Demo script to showcase the Chart Pattern Recognition System
 */
class ChartPatternDemo {
  constructor(baseUrl = 'http://localhost:3000') {
    this.baseUrl = baseUrl;
    this.apiUrl = `${baseUrl}/api`;
  }

  /**
   * Run the complete demo
   */
  async run() {
    console.log('🚀 Chart Pattern Recognition System Demo\n');

    try {
      // Check if server is running
      await this.checkHealth();
      
      // Demo REST API
      await this.demoRestAPI();
      
      // Demo WebSocket
      await this.demoWebSocket();
      
      console.log('\n✅ Demo completed successfully!');
      
    } catch (error) {
      console.error('❌ Demo failed:', error.message);
      console.log('\n💡 Make sure the server is running: npm start');
    }
  }

  /**
   * Check server health
   */
  async checkHealth() {
    console.log('🔍 Checking server health...');
    
    try {
      const response = await axios.get(`${this.baseUrl}/health`);
      console.log(`✅ Server is healthy (uptime: ${Math.round(response.data.uptime)}s)\n`);
    } catch (error) {
      throw new Error('Server is not responding. Please start the server first.');
    }
  }

  /**
   * Demo REST API functionality
   */
  async demoRestAPI() {
    console.log('📊 REST API Demo\n');

    // Get supported pattern types
    await this.getPatternTypes();
    
    // Test pattern detection with cup and handle data
    await this.testCupAndHandleDetection();
    
    // Test pattern detection with bull flag data
    await this.testBullFlagDetection();
    
    // Get pattern statistics
    await this.getPatternStats();
  }

  /**
   * Get supported pattern types
   */
  async getPatternTypes() {
    console.log('📋 Getting supported pattern types...');
    
    try {
      const response = await axios.get(`${this.apiUrl}/patterns/types`);
      const { patternTypes, implemented } = response.data.data;
      
      console.log(`Found ${patternTypes.length} pattern types:`);
      patternTypes.forEach(pattern => {
        const status = implemented.includes(pattern.type) ? '✅' : '🚧';
        console.log(`  ${status} ${pattern.name} (${pattern.category})`);
      });
      console.log();
      
    } catch (error) {
      console.error('Failed to get pattern types:', error.response?.data?.error || error.message);
    }
  }

  /**
   * Test cup and handle pattern detection
   */
  async testCupAndHandleDetection() {
    console.log('🏆 Testing Cup and Handle pattern detection...');
    
    try {
      const cupAndHandleData = this.generateCupAndHandleData();
      
      const response = await axios.post(`${this.apiUrl}/patterns/detect`, {
        symbol: 'DEMO_CUP',
        timeframe: '1h',
        data: cupAndHandleData
      });
      
      const { patterns, totalPatterns, processingTime } = response.data.data;
      
      console.log(`✅ Detected ${totalPatterns} patterns in ${processingTime}`);
      patterns.forEach(pattern => {
        console.log(`  📈 ${pattern.type}: ${pattern.confidence}% confidence`);
      });
      console.log();
      
    } catch (error) {
      console.error('Cup and Handle detection failed:', error.response?.data?.error || error.message);
    }
  }

  /**
   * Test bull flag pattern detection
   */
  async testBullFlagDetection() {
    console.log('🚩 Testing Bull Flag pattern detection...');
    
    try {
      const bullFlagData = this.generateBullFlagData();
      
      const response = await axios.post(`${this.apiUrl}/patterns/detect`, {
        symbol: 'DEMO_FLAG',
        timeframe: '1h',
        data: bullFlagData
      });
      
      const { patterns, totalPatterns, processingTime } = response.data.data;
      
      console.log(`✅ Detected ${totalPatterns} patterns in ${processingTime}`);
      patterns.forEach(pattern => {
        console.log(`  📈 ${pattern.type}: ${pattern.confidence}% confidence`);
      });
      console.log();
      
    } catch (error) {
      console.error('Bull Flag detection failed:', error.response?.data?.error || error.message);
    }
  }

  /**
   * Get pattern statistics
   */
  async getPatternStats() {
    console.log('📊 Getting pattern statistics...');
    
    try {
      const response = await axios.get(`${this.apiUrl}/patterns/stats`);
      const { stats } = response.data.data;
      
      console.log(`Total patterns detected: ${stats.totalPatterns}`);
      console.log(`Average confidence: ${stats.averageConfidence}%`);
      console.log(`Bullish patterns: ${stats.bullishPatterns}`);
      console.log(`Bearish patterns: ${stats.bearishPatterns}`);
      
      if (Object.keys(stats.patternsByType).length > 0) {
        console.log('Patterns by type:');
        Object.entries(stats.patternsByType).forEach(([type, count]) => {
          console.log(`  ${type}: ${count}`);
        });
      }
      console.log();
      
    } catch (error) {
      console.error('Failed to get statistics:', error.response?.data?.error || error.message);
    }
  }

  /**
   * Demo WebSocket functionality
   */
  async demoWebSocket() {
    console.log('🔌 WebSocket Demo\n');
    
    return new Promise((resolve) => {
      const client = new PatternWebSocketClient(`ws://localhost:3000`);
      
      client.connect().then(() => {
        console.log('✅ Connected to WebSocket server');
        
        // Subscribe to pattern detection
        console.log('📡 Subscribing to DEMO_WS pattern detection...');
        client.subscribe('DEMO_WS', '1h');
        
        // Send sample data after a short delay
        setTimeout(() => {
          console.log('📈 Sending sample market data...');
          const sampleData = generateSampleData('DEMO_WS', 30);
          
          // Send data points one by one to simulate real-time
          sampleData.forEach((dataPoint, index) => {
            setTimeout(() => {
              client.sendMarketData('DEMO_WS', '1h', dataPoint);
            }, index * 100); // 100ms intervals
          });
        }, 1000);
        
        // Disconnect after demo
        setTimeout(() => {
          console.log('👋 Disconnecting from WebSocket...');
          client.disconnect();
          resolve();
        }, 5000);
        
      }).catch((error) => {
        console.error('WebSocket connection failed:', error.message);
        resolve();
      });
    });
  }

  /**
   * Generate cup and handle test data
   */
  generateCupAndHandleData() {
    const data = [];
    const basePrice = 100;
    let price = basePrice;
    
    // Cup formation (25 periods)
    for (let i = 0; i < 25; i++) {
      const timestamp = new Date(Date.now() - (40 - i) * 3600000);
      const cupProgress = i / 24;
      const cupFactor = Math.sin(cupProgress * Math.PI) * 0.8;
      price = basePrice - (20 * (1 - cupFactor)); // 20% depth
      
      data.push({
        timestamp,
        open: price - 0.5,
        high: price + 1,
        low: price - 1,
        close: price,
        volume: 500000 + Math.random() * 200000,
        symbol: 'DEMO_CUP'
      });
    }
    
    // Handle formation (8 periods)
    const handleStart = basePrice * 0.95;
    for (let i = 0; i < 8; i++) {
      const timestamp = new Date(Date.now() - (15 - i) * 3600000);
      price = handleStart - (i * 0.3);
      
      data.push({
        timestamp,
        open: price - 0.3,
        high: price + 0.5,
        low: price - 0.5,
        close: price,
        volume: 300000 + Math.random() * 100000,
        symbol: 'DEMO_CUP'
      });
    }
    
    // Breakout (7 periods)
    for (let i = 0; i < 7; i++) {
      const timestamp = new Date(Date.now() - (7 - i) * 3600000);
      price = basePrice + (i * 1.5);
      
      data.push({
        timestamp,
        open: price - 1,
        high: price + 2,
        low: price - 0.5,
        close: price,
        volume: 800000 + Math.random() * 300000,
        symbol: 'DEMO_CUP'
      });
    }
    
    return data;
  }

  /**
   * Generate bull flag test data
   */
  generateBullFlagData() {
    const data = [];
    let price = 100;
    
    // Flagpole (5 periods)
    for (let i = 0; i < 5; i++) {
      const timestamp = new Date(Date.now() - (20 - i) * 3600000);
      price += 3 + Math.random();
      
      data.push({
        timestamp,
        open: price - 3,
        high: price + 1,
        low: price - 1,
        close: price,
        volume: 800000 + Math.random() * 400000,
        symbol: 'DEMO_FLAG'
      });
    }
    
    // Flag consolidation (10 periods)
    const flagStart = price;
    for (let i = 0; i < 10; i++) {
      const timestamp = new Date(Date.now() - (15 - i) * 3600000);
      price = flagStart - (i * 0.3);
      
      data.push({
        timestamp,
        open: price - 0.2,
        high: price + 0.5,
        low: price - 0.5,
        close: price,
        volume: 300000 + Math.random() * 100000,
        symbol: 'DEMO_FLAG'
      });
    }
    
    // Breakout (5 periods)
    for (let i = 0; i < 5; i++) {
      const timestamp = new Date(Date.now() - (5 - i) * 3600000);
      price += 2 + Math.random();
      
      data.push({
        timestamp,
        open: price - 2,
        high: price + 2,
        low: price - 0.5,
        close: price,
        volume: 900000 + Math.random() * 500000,
        symbol: 'DEMO_FLAG'
      });
    }
    
    return data;
  }
}

// Run demo if this file is executed directly
if (require.main === module) {
  const demo = new ChartPatternDemo();
  demo.run().then(() => {
    process.exit(0);
  }).catch((error) => {
    console.error('Demo error:', error);
    process.exit(1);
  });
}

module.exports = ChartPatternDemo;
