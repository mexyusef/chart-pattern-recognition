const MarketData = require('../../src/models/MarketData');
const Pattern = require('../../src/models/Pattern');

describe('MarketData Model', () => {
  const validMarketData = {
    timestamp: new Date(),
    open: 100,
    high: 105,
    low: 98,
    close: 103,
    volume: 1000000,
    symbol: 'AAPL'
  };

  describe('constructor', () => {
    test('should create MarketData instance with valid data', () => {
      const marketData = new MarketData(validMarketData);
      
      expect(marketData.timestamp).toBe(validMarketData.timestamp);
      expect(marketData.open).toBe(validMarketData.open);
      expect(marketData.high).toBe(validMarketData.high);
      expect(marketData.low).toBe(validMarketData.low);
      expect(marketData.close).toBe(validMarketData.close);
      expect(marketData.volume).toBe(validMarketData.volume);
      expect(marketData.symbol).toBe(validMarketData.symbol);
    });
  });

  describe('validation', () => {
    test('should validate correct market data', () => {
      const { error } = MarketData.validate(validMarketData);
      expect(error).toBeUndefined();
    });

    test('should reject missing required fields', () => {
      const invalidData = { ...validMarketData };
      delete invalidData.close;
      
      const { error } = MarketData.validate(invalidData);
      expect(error).toBeDefined();
      expect(error.details[0].path).toContain('close');
    });

    test('should reject negative prices', () => {
      const invalidData = { ...validMarketData, open: -10 };
      
      const { error } = MarketData.validate(invalidData);
      expect(error).toBeDefined();
    });

    test('should reject negative volume', () => {
      const invalidData = { ...validMarketData, volume: -1000 };
      
      const { error } = MarketData.validate(invalidData);
      expect(error).toBeDefined();
    });

    test('should validate array of market data', () => {
      const dataArray = [validMarketData, { ...validMarketData, timestamp: new Date() }];
      
      const { error } = MarketData.validateArray(dataArray);
      expect(error).toBeUndefined();
    });

    test('should reject empty array', () => {
      const { error } = MarketData.validateArray([]);
      expect(error).toBeDefined();
    });
  });

  describe('methods', () => {
    let marketData;

    beforeEach(() => {
      marketData = new MarketData(validMarketData);
    });

    test('getPriceChange should calculate price change percentage', () => {
      const change = marketData.getPriceChange();
      const expected = ((103 - 100) / 100) * 100; // 3%
      expect(change).toBe(expected);
    });

    test('getTrueRange should calculate true range without previous close', () => {
      const trueRange = marketData.getTrueRange();
      expect(trueRange).toBe(105 - 98); // high - low
    });

    test('getTrueRange should calculate true range with previous close', () => {
      const previousClose = 110;
      const trueRange = marketData.getTrueRange(previousClose);
      expect(trueRange).toBeGreaterThan(0);
    });

    test('getTypicalPrice should calculate HLC/3', () => {
      const typicalPrice = marketData.getTypicalPrice();
      const expected = (105 + 98 + 103) / 3;
      expect(typicalPrice).toBe(expected);
    });

    test('isBullish should return true for bullish candle', () => {
      expect(marketData.isBullish()).toBe(true); // close > open
    });

    test('isBearish should return false for bullish candle', () => {
      expect(marketData.isBearish()).toBe(false); // close > open
    });

    test('getBodyPercentage should calculate body percentage', () => {
      const bodyPercentage = marketData.getBodyPercentage();
      const totalRange = 105 - 98; // 7
      const bodySize = Math.abs(103 - 100); // 3
      const expected = (bodySize / totalRange) * 100;
      expect(bodyPercentage).toBe(expected);
    });

    test('toObject should return plain object', () => {
      const obj = marketData.toObject();
      expect(obj).toEqual(validMarketData);
    });
  });
});

describe('Pattern Model', () => {
  const validPatternData = {
    type: 'cup_and_handle',
    symbol: 'AAPL',
    timeframe: '1h',
    startTime: new Date('2023-01-01'),
    endTime: new Date('2023-01-02'),
    confidence: 85,
    status: 'detected'
  };

  describe('constructor', () => {
    test('should create Pattern instance with valid data', () => {
      const pattern = new Pattern(validPatternData);
      
      expect(pattern.type).toBe(validPatternData.type);
      expect(pattern.symbol).toBe(validPatternData.symbol);
      expect(pattern.timeframe).toBe(validPatternData.timeframe);
      expect(pattern.confidence).toBe(validPatternData.confidence);
      expect(pattern.status).toBe(validPatternData.status);
      expect(pattern.id).toBeDefined();
      expect(pattern.detectedAt).toBeDefined();
    });

    test('should generate unique IDs', () => {
      const pattern1 = new Pattern(validPatternData);
      const pattern2 = new Pattern(validPatternData);
      
      expect(pattern1.id).not.toBe(pattern2.id);
    });

    test('should use provided ID if given', () => {
      const customId = 'custom-pattern-id';
      const pattern = new Pattern({ ...validPatternData, id: customId });
      
      expect(pattern.id).toBe(customId);
    });
  });

  describe('validation', () => {
    test('should validate correct pattern data', () => {
      const { error } = Pattern.validate(validPatternData);
      expect(error).toBeUndefined();
    });

    test('should reject invalid pattern type', () => {
      const invalidData = { ...validPatternData, type: 'invalid_pattern' };
      
      const { error } = Pattern.validate(invalidData);
      expect(error).toBeDefined();
    });

    test('should reject invalid timeframe', () => {
      const invalidData = { ...validPatternData, timeframe: 'invalid' };
      
      const { error } = Pattern.validate(invalidData);
      expect(error).toBeDefined();
    });

    test('should reject confidence outside valid range', () => {
      const invalidData = { ...validPatternData, confidence: 150 };
      
      const { error } = Pattern.validate(invalidData);
      expect(error).toBeDefined();
    });

    test('should use default status if not provided', () => {
      const dataWithoutStatus = { ...validPatternData };
      delete dataWithoutStatus.status;
      
      const { error, value } = Pattern.validate(dataWithoutStatus);
      expect(error).toBeUndefined();
      expect(value.status).toBe('detected');
    });
  });

  describe('methods', () => {
    let pattern;

    beforeEach(() => {
      pattern = new Pattern(validPatternData);
    });

    test('addKeyPoint should add key point to pattern', () => {
      const timestamp = new Date();
      const price = 100;
      const type = 'test_point';
      const description = 'Test point';
      
      pattern.addKeyPoint(timestamp, price, type, description);
      
      expect(pattern.keyPoints).toHaveLength(1);
      expect(pattern.keyPoints[0]).toEqual({
        timestamp,
        price,
        type,
        description
      });
    });

    test('updateStatus should update pattern status', () => {
      pattern.updateStatus('confirmed');
      expect(pattern.status).toBe('confirmed');
    });

    test('updateStatus should reject invalid status', () => {
      expect(() => pattern.updateStatus('invalid')).toThrow('Invalid status');
    });

    test('isBullish should return true for bullish patterns', () => {
      const bullishPattern = new Pattern({ ...validPatternData, type: 'cup_and_handle' });
      expect(bullishPattern.isBullish()).toBe(true);
    });

    test('isBearish should return true for bearish patterns', () => {
      const bearishPattern = new Pattern({ ...validPatternData, type: 'head_and_shoulders' });
      expect(bearishPattern.isBearish()).toBe(true);
    });

    test('getDuration should return duration in milliseconds', () => {
      const duration = pattern.getDuration();
      const expected = validPatternData.endTime.getTime() - validPatternData.startTime.getTime();
      expect(duration).toBe(expected);
    });

    test('getDurationInDays should return duration in days', () => {
      const durationInDays = pattern.getDurationInDays();
      const expected = pattern.getDuration() / (1000 * 60 * 60 * 24);
      expect(durationInDays).toBe(expected);
    });

    test('getPriceRange should return null for pattern without key points', () => {
      const priceRange = pattern.getPriceRange();
      expect(priceRange).toBeNull();
    });

    test('getPriceRange should calculate price range from key points', () => {
      pattern.addKeyPoint(new Date(), 100, 'low');
      pattern.addKeyPoint(new Date(), 120, 'high');
      pattern.addKeyPoint(new Date(), 110, 'middle');
      
      const priceRange = pattern.getPriceRange();
      expect(priceRange).toEqual({
        high: 120,
        low: 100,
        range: 20
      });
    });

    test('getSummary should return pattern summary', () => {
      const summary = pattern.getSummary();
      
      expect(summary).toHaveProperty('id');
      expect(summary).toHaveProperty('type');
      expect(summary).toHaveProperty('symbol');
      expect(summary).toHaveProperty('confidence');
      expect(summary).toHaveProperty('isBullish');
      expect(summary.type).toBe(validPatternData.type);
      expect(summary.symbol).toBe(validPatternData.symbol);
    });

    test('toObject should return complete pattern data', () => {
      const obj = pattern.toObject();
      
      expect(obj).toHaveProperty('id');
      expect(obj).toHaveProperty('type');
      expect(obj).toHaveProperty('symbol');
      expect(obj).toHaveProperty('timeframe');
      expect(obj).toHaveProperty('startTime');
      expect(obj).toHaveProperty('endTime');
      expect(obj).toHaveProperty('confidence');
      expect(obj).toHaveProperty('status');
      expect(obj).toHaveProperty('keyPoints');
      expect(obj).toHaveProperty('metadata');
      expect(obj).toHaveProperty('detectedAt');
    });
  });
});
