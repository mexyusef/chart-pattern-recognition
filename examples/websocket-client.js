const WebSocket = require('ws');

/**
 * Example WebSocket client for testing real-time pattern detection
 */
class PatternWebSocketClient {
  constructor(url = 'ws://localhost:3000') {
    this.url = url;
    this.ws = null;
    this.isConnected = false;
  }

  /**
   * Connect to WebSocket server
   */
  connect() {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(this.url);

      this.ws.on('open', () => {
        console.log('Connected to Pattern Recognition WebSocket');
        this.isConnected = true;
        resolve();
      });

      this.ws.on('message', (data) => {
        try {
          const message = JSON.parse(data.toString());
          this.handleMessage(message);
        } catch (error) {
          console.error('Error parsing message:', error);
        }
      });

      this.ws.on('close', () => {
        console.log('WebSocket connection closed');
        this.isConnected = false;
      });

      this.ws.on('error', (error) => {
        console.error('WebSocket error:', error);
        reject(error);
      });
    });
  }

  /**
   * Handle incoming messages
   */
  handleMessage(message) {
    switch (message.type) {
      case 'welcome':
        console.log('Welcome message:', message.message);
        console.log('Client ID:', message.clientId);
        break;

      case 'pattern_detected':
        console.log('\n🎯 NEW PATTERN DETECTED!');
        console.log(`Symbol: ${message.symbol}`);
        console.log(`Timeframe: ${message.timeframe}`);
        console.log(`Patterns found: ${message.patterns.length}`);
        message.patterns.forEach(pattern => {
          console.log(`  - ${pattern.type}: ${pattern.confidence}% confidence`);
        });
        break;

      case 'subscribed':
        console.log(`✅ Subscribed to ${message.symbol}:${message.timeframe}`);
        break;

      case 'unsubscribed':
        console.log(`❌ Unsubscribed from ${message.symbol}:${message.timeframe}`);
        break;

      case 'patterns_response':
        console.log('\n📊 Pattern History:');
        console.log(`Total patterns: ${message.patterns.length}`);
        message.patterns.forEach(pattern => {
          console.log(`  - ${pattern.type} (${pattern.confidence}%): ${pattern.status}`);
        });
        break;

      case 'error':
        console.error('❌ Error:', message.message);
        break;

      case 'pong':
        console.log('🏓 Pong received');
        break;

      default:
        console.log('Unknown message type:', message.type);
    }
  }

  /**
   * Subscribe to pattern detection for a symbol
   */
  subscribe(symbol, timeframe) {
    if (!this.isConnected) {
      console.error('Not connected to WebSocket');
      return;
    }

    this.send({
      type: 'subscribe',
      symbol,
      timeframe
    });
  }

  /**
   * Unsubscribe from pattern detection
   */
  unsubscribe(symbol, timeframe) {
    if (!this.isConnected) {
      console.error('Not connected to WebSocket');
      return;
    }

    this.send({
      type: 'unsubscribe',
      symbol,
      timeframe
    });
  }

  /**
   * Send market data for real-time analysis
   */
  sendMarketData(symbol, timeframe, data) {
    if (!this.isConnected) {
      console.error('Not connected to WebSocket');
      return;
    }

    this.send({
      type: 'market_data',
      symbol,
      timeframe,
      data
    });
  }

  /**
   * Get pattern history
   */
  getPatterns(symbol = null) {
    if (!this.isConnected) {
      console.error('Not connected to WebSocket');
      return;
    }

    this.send({
      type: 'get_patterns',
      symbol
    });
  }

  /**
   * Send ping to server
   */
  ping() {
    if (!this.isConnected) {
      console.error('Not connected to WebSocket');
      return;
    }

    this.send({ type: 'ping' });
  }

  /**
   * Send message to server
   */
  send(message) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
    }
  }

  /**
   * Disconnect from server
   */
  disconnect() {
    if (this.ws) {
      this.ws.close();
    }
  }
}

/**
 * Generate sample market data for testing
 */
function generateSampleData(symbol, count = 50) {
  const data = [];
  let price = 100 + Math.random() * 50; // Starting price between 100-150
  
  for (let i = 0; i < count; i++) {
    const timestamp = new Date(Date.now() - (count - i) * 60000); // 1 minute intervals
    const change = (Math.random() - 0.5) * 2; // Random change -1 to +1
    
    price += change;
    const high = price + Math.random() * 2;
    const low = price - Math.random() * 2;
    const volume = Math.floor(Math.random() * 1000000) + 100000;

    data.push({
      timestamp,
      open: price - change,
      high,
      low,
      close: price,
      volume,
      symbol
    });
  }
  
  return data;
}

/**
 * Demo function
 */
async function demo() {
  const client = new PatternWebSocketClient();
  
  try {
    // Connect to server
    await client.connect();
    
    // Subscribe to AAPL patterns
    client.subscribe('AAPL', '1h');
    
    // Wait a bit
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Send sample market data
    console.log('\n📈 Sending sample market data...');
    const sampleData = generateSampleData('AAPL', 30);
    client.sendMarketData('AAPL', '1h', sampleData);
    
    // Wait for pattern detection
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Get pattern history
    console.log('\n📋 Requesting pattern history...');
    client.getPatterns('AAPL');
    
    // Keep connection alive for a bit
    setTimeout(() => {
      console.log('\n👋 Disconnecting...');
      client.disconnect();
    }, 5000);
    
  } catch (error) {
    console.error('Demo error:', error);
  }
}

// Run demo if this file is executed directly
if (require.main === module) {
  demo();
}

module.exports = { PatternWebSocketClient, generateSampleData };
