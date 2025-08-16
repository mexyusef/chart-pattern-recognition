// Test setup and configuration

// Set test environment
process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'error'; // Reduce log noise during tests

// Mock console methods for cleaner test output
const originalConsole = { ...console };

beforeAll(() => {
  // Suppress console output during tests unless explicitly needed
  console.log = jest.fn();
  console.info = jest.fn();
  console.warn = jest.fn();
  console.error = jest.fn();
});

afterAll(() => {
  // Restore console methods
  Object.assign(console, originalConsole);
});

// Global test utilities
global.testUtils = {
  /**
   * Generate test market data
   */
  generateMarketData: (count = 30, symbol = 'TEST', startPrice = 100) => {
    const data = [];
    let price = startPrice;
    
    for (let i = 0; i < count; i++) {
      const timestamp = new Date(Date.now() - (count - i) * 3600000);
      const change = (Math.random() - 0.5) * 2;
      
      price += change;
      const high = price + Math.random();
      const low = price - Math.random();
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
  },

  /**
   * Generate cup and handle pattern data
   */
  generateCupAndHandleData: (symbol = 'TEST') => {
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
        symbol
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
        symbol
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
        symbol
      });
    }
    
    return data;
  },

  /**
   * Generate bull flag pattern data
   */
  generateBullFlagData: (symbol = 'TEST') => {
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
        symbol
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
        symbol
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
        symbol
      });
    }
    
    return data;
  },

  /**
   * Wait for a specified amount of time
   */
  wait: (ms) => new Promise(resolve => setTimeout(resolve, ms)),

  /**
   * Create a mock WebSocket for testing
   */
  createMockWebSocket: () => ({
    readyState: 1, // OPEN
    send: jest.fn(),
    close: jest.fn(),
    on: jest.fn(),
    ping: jest.fn()
  })
};
