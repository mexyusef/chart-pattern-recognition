const PatternRecognitionService = require('../../src/services/PatternRecognitionService');
const MarketData = require('../../src/models/MarketData');

describe('PatternRecognitionService', () => {
  let service;

  beforeEach(() => {
    service = new PatternRecognitionService();
  });

  describe('detectPatterns', () => {
    test('should detect patterns in valid market data', async () => {
      const marketData = generateCupAndHandleData();
      
      const patterns = await service.detectPatterns(marketData, 'TEST', '1h');
      
      expect(patterns).toBeDefined();
      expect(Array.isArray(patterns)).toBe(true);
    });

    test('should throw error for insufficient data points', async () => {
      const marketData = generateMarketData(10); // Less than minimum required
      
      await expect(service.detectPatterns(marketData, 'TEST', '1h'))
        .rejects.toThrow('Insufficient data points');
    });

    test('should throw error for invalid market data', async () => {
      const invalidData = [{ invalid: 'data' }];
      
      await expect(service.detectPatterns(invalidData, 'TEST', '1h'))
        .rejects.toThrow('Invalid market data');
    });
  });

  describe('detectCupAndHandle', () => {
    test('should detect valid cup and handle pattern', async () => {
      const data = generateCupAndHandleData().map(d => new MarketData(d));
      
      const patterns = await service.detectCupAndHandle(data, 'TEST', '1h');
      
      expect(patterns.length).toBeGreaterThan(0);
      const pattern = patterns[0];
      expect(pattern.type).toBe('cup_and_handle');
      expect(pattern.confidence).toBeGreaterThan(60);
      expect(pattern.keyPoints.length).toBe(5);
    });

    test('should not detect pattern in random data', async () => {
      const data = generateRandomData(30).map(d => new MarketData(d));
      
      const patterns = await service.detectCupAndHandle(data, 'TEST', '1h');
      
      expect(patterns.length).toBe(0);
    });
  });

  describe('detectBullFlag', () => {
    test('should detect valid bull flag pattern', async () => {
      const data = generateBullFlagData().map(d => new MarketData(d));
      
      const patterns = await service.detectBullFlag(data, 'TEST', '1h');
      
      expect(patterns.length).toBeGreaterThan(0);
      const pattern = patterns[0];
      expect(pattern.type).toBe('bull_flag');
      expect(pattern.confidence).toBeGreaterThan(65);
    });

    test('should not detect pattern without strong flagpole', async () => {
      const data = generateFlatData(20).map(d => new MarketData(d));
      
      const patterns = await service.detectBullFlag(data, 'TEST', '1h');
      
      expect(patterns.length).toBe(0);
    });
  });

  describe('analyzeCupFormation', () => {
    test('should validate proper cup formation', () => {
      const cupData = generateCupData().map(d => new MarketData(d));
      
      const analysis = service.analyzeCupFormation(cupData);
      
      expect(analysis.isValid).toBe(true);
      expect(analysis.cupDepth).toBeGreaterThan(12);
      expect(analysis.cupDepth).toBeLessThan(33);
    });

    test('should reject shallow cup formation', () => {
      const shallowCupData = generateShallowCupData().map(d => new MarketData(d));
      
      const analysis = service.analyzeCupFormation(shallowCupData);
      
      expect(analysis.isValid).toBe(false);
    });
  });

  describe('calculateCupAndHandleConfidence', () => {
    test('should calculate high confidence for optimal pattern', () => {
      const cupAnalysis = {
        cupDepth: 22.5, // Optimal depth
        leftHigh: 100,
        rightHigh: 100, // Perfect symmetry
        cupHigh: 100
      };
      
      const handleAnalysis = {
        retracement: 10, // Optimal retracement
        volumeConfirmation: true
      };
      
      const confidence = service.calculateCupAndHandleConfidence(cupAnalysis, handleAnalysis);
      
      expect(confidence).toBeGreaterThan(80);
    });

    test('should calculate lower confidence for suboptimal pattern', () => {
      const cupAnalysis = {
        cupDepth: 35, // Too deep
        leftHigh: 100,
        rightHigh: 90, // Poor symmetry
        cupHigh: 100
      };
      
      const handleAnalysis = {
        retracement: 20, // Too much retracement
        volumeConfirmation: false
      };
      
      const confidence = service.calculateCupAndHandleConfidence(cupAnalysis, handleAnalysis);
      
      expect(confidence).toBeLessThan(70);
    });
  });

  describe('pattern storage and retrieval', () => {
    test('should store and retrieve patterns by ID', async () => {
      const marketData = generateCupAndHandleData();
      const patterns = await service.detectPatterns(marketData, 'TEST', '1h');
      
      if (patterns.length > 0) {
        const pattern = patterns[0];
        const retrieved = service.getPattern(pattern.id);
        
        expect(retrieved).toBeDefined();
        expect(retrieved.id).toBe(pattern.id);
      }
    });

    test('should retrieve patterns by symbol', async () => {
      const marketData = generateCupAndHandleData();
      await service.detectPatterns(marketData, 'AAPL', '1h');
      await service.detectPatterns(marketData, 'GOOGL', '1h');
      
      const aaplPatterns = service.getPatternsBySymbol('AAPL');
      const googlPatterns = service.getPatternsBySymbol('GOOGL');
      
      aaplPatterns.forEach(pattern => {
        expect(pattern.symbol).toBe('AAPL');
      });
      
      googlPatterns.forEach(pattern => {
        expect(pattern.symbol).toBe('GOOGL');
      });
    });
  });
});

// Helper functions to generate test data

function generateMarketData(count, startPrice = 100) {
  const data = [];
  let price = startPrice;
  
  for (let i = 0; i < count; i++) {
    const timestamp = new Date(Date.now() - (count - i) * 3600000); // 1 hour intervals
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
      symbol: 'TEST'
    });
  }
  
  return data;
}

function generateCupAndHandleData() {
  const data = [];
  const basePrice = 100;
  let price = basePrice;
  
  // Cup formation (30 periods)
  for (let i = 0; i < 30; i++) {
    const timestamp = new Date(Date.now() - (50 - i) * 3600000);
    
    // Create U-shaped cup
    const cupProgress = i / 29;
    const cupFactor = Math.sin(cupProgress * Math.PI) * 0.8; // U-shape
    price = basePrice - (20 * (1 - cupFactor)); // 20% depth
    
    const volume = 500000 + Math.random() * 200000;
    
    data.push({
      timestamp,
      open: price - 0.5,
      high: price + 1,
      low: price - 1,
      close: price,
      volume,
      symbol: 'TEST'
    });
  }
  
  // Handle formation (10 periods)
  const handleStart = basePrice * 0.95; // 5% below cup rim
  for (let i = 0; i < 10; i++) {
    const timestamp = new Date(Date.now() - (20 - i) * 3600000);
    price = handleStart - (i * 0.5); // Slight downward slope
    
    const volume = 300000 + Math.random() * 100000; // Lower volume
    
    data.push({
      timestamp,
      open: price - 0.3,
      high: price + 0.5,
      low: price - 0.5,
      close: price,
      volume,
      symbol: 'TEST'
    });
  }
  
  // Breakout (10 periods)
  for (let i = 0; i < 10; i++) {
    const timestamp = new Date(Date.now() - (10 - i) * 3600000);
    price = basePrice + (i * 2); // Strong upward movement
    
    const volume = 800000 + Math.random() * 300000; // High volume
    
    data.push({
      timestamp,
      open: price - 1,
      high: price + 2,
      low: price - 0.5,
      close: price,
      volume,
      symbol: 'TEST'
    });
  }
  
  return data;
}

function generateBullFlagData() {
  const data = [];
  let price = 100;
  
  // Flagpole (5 periods of strong upward movement)
  for (let i = 0; i < 5; i++) {
    const timestamp = new Date(Date.now() - (20 - i) * 3600000);
    price += 3 + Math.random(); // Strong gains
    
    const volume = 800000 + Math.random() * 400000; // High volume
    
    data.push({
      timestamp,
      open: price - 3,
      high: price + 1,
      low: price - 1,
      close: price,
      volume,
      symbol: 'TEST'
    });
  }
  
  // Flag consolidation (10 periods)
  const flagStart = price;
  for (let i = 0; i < 10; i++) {
    const timestamp = new Date(Date.now() - (15 - i) * 3600000);
    price = flagStart - (i * 0.3); // Slight downward drift
    
    const volume = 300000 + Math.random() * 100000; // Lower volume
    
    data.push({
      timestamp,
      open: price - 0.2,
      high: price + 0.5,
      low: price - 0.5,
      close: price,
      volume,
      symbol: 'TEST'
    });
  }
  
  // Breakout (5 periods)
  for (let i = 0; i < 5; i++) {
    const timestamp = new Date(Date.now() - (5 - i) * 3600000);
    price += 2 + Math.random(); // Breakout movement
    
    const volume = 900000 + Math.random() * 500000; // Very high volume
    
    data.push({
      timestamp,
      open: price - 2,
      high: price + 2,
      low: price - 0.5,
      close: price,
      volume,
      symbol: 'TEST'
    });
  }
  
  return data;
}

function generateRandomData(count) {
  return generateMarketData(count);
}

function generateFlatData(count) {
  const data = [];
  const price = 100;
  
  for (let i = 0; i < count; i++) {
    const timestamp = new Date(Date.now() - (count - i) * 3600000);
    const noise = (Math.random() - 0.5) * 0.5; // Small random noise
    
    data.push({
      timestamp,
      open: price + noise - 0.1,
      high: price + noise + 0.2,
      low: price + noise - 0.2,
      close: price + noise,
      volume: 500000,
      symbol: 'TEST'
    });
  }
  
  return data;
}

function generateCupData() {
  const data = [];
  const basePrice = 100;
  
  for (let i = 0; i < 20; i++) {
    const timestamp = new Date(Date.now() - (20 - i) * 3600000);
    const cupProgress = i / 19;
    const cupFactor = Math.sin(cupProgress * Math.PI) * 0.8;
    const price = basePrice - (20 * (1 - cupFactor)); // 20% depth
    
    data.push({
      timestamp,
      open: price - 0.5,
      high: price + 1,
      low: price - 1,
      close: price,
      volume: 500000,
      symbol: 'TEST'
    });
  }
  
  return data;
}

function generateShallowCupData() {
  const data = [];
  const basePrice = 100;
  
  for (let i = 0; i < 20; i++) {
    const timestamp = new Date(Date.now() - (20 - i) * 3600000);
    const cupProgress = i / 19;
    const cupFactor = Math.sin(cupProgress * Math.PI) * 0.8;
    const price = basePrice - (5 * (1 - cupFactor)); // Only 5% depth (too shallow)
    
    data.push({
      timestamp,
      open: price - 0.5,
      high: price + 1,
      low: price - 1,
      close: price,
      volume: 500000,
      symbol: 'TEST'
    });
  }
  
  return data;
}
