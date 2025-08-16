const request = require('supertest');
const Server = require('../../src/server');

describe('API Integration Tests', () => {
  let app;
  let server;

  beforeAll(() => {
    server = new Server();
    app = server.app;
  });

  afterAll(async () => {
    if (server.server) {
      server.server.close();
    }
  });

  describe('Health Check', () => {
    test('GET /health should return server status', async () => {
      const response = await request(app)
        .get('/health')
        .expect(200);

      expect(response.body).toHaveProperty('status', 'healthy');
      expect(response.body).toHaveProperty('timestamp');
      expect(response.body).toHaveProperty('uptime');
    });
  });

  describe('Pattern Detection API', () => {
    const validMarketData = generateTestMarketData(30);

    test('POST /api/patterns/detect should detect patterns', async () => {
      const response = await request(app)
        .post('/api/patterns/detect')
        .send({
          symbol: 'AAPL',
          timeframe: '1h',
          data: validMarketData
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('symbol', 'AAPL');
      expect(response.body.data).toHaveProperty('timeframe', '1h');
      expect(response.body.data).toHaveProperty('patterns');
      expect(response.body.data).toHaveProperty('totalPatterns');
      expect(Array.isArray(response.body.data.patterns)).toBe(true);
    });

    test('POST /api/patterns/detect should validate required fields', async () => {
      const response = await request(app)
        .post('/api/patterns/detect')
        .send({
          symbol: 'AAPL'
          // Missing timeframe and data
        })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('required');
    });

    test('POST /api/patterns/detect should validate timeframe', async () => {
      const response = await request(app)
        .post('/api/patterns/detect')
        .send({
          symbol: 'AAPL',
          timeframe: 'invalid',
          data: validMarketData
        })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('Invalid timeframe');
    });

    test('POST /api/patterns/detect should validate market data structure', async () => {
      const response = await request(app)
        .post('/api/patterns/detect')
        .send({
          symbol: 'AAPL',
          timeframe: '1h',
          data: [{ invalid: 'data' }]
        })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('Invalid market data');
    });

    test('POST /api/patterns/detect should require minimum data points', async () => {
      const response = await request(app)
        .post('/api/patterns/detect')
        .send({
          symbol: 'AAPL',
          timeframe: '1h',
          data: generateTestMarketData(10) // Less than minimum required
        })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('Validation error');
    });
  });

  describe('Pattern History API', () => {
    beforeAll(async () => {
      // Add some test patterns
      await request(app)
        .post('/api/patterns/detect')
        .send({
          symbol: 'TSLA',
          timeframe: '1h',
          data: generateCupAndHandleTestData()
        });
    });

    test('GET /api/patterns/history/:symbol should return pattern history', async () => {
      const response = await request(app)
        .get('/api/patterns/history/TSLA')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('symbol', 'TSLA');
      expect(response.body.data).toHaveProperty('patterns');
      expect(response.body.data).toHaveProperty('pagination');
      expect(Array.isArray(response.body.data.patterns)).toBe(true);
    });

    test('GET /api/patterns/history/:symbol should support filtering', async () => {
      const response = await request(app)
        .get('/api/patterns/history/TSLA')
        .query({
          timeframe: '1h',
          type: 'cup_and_handle',
          limit: 10
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.filters).toHaveProperty('timeframe', '1h');
      expect(response.body.data.filters).toHaveProperty('type', 'cup_and_handle');
    });

    test('GET /api/patterns/history/:symbol should validate symbol parameter', async () => {
      const response = await request(app)
        .get('/api/patterns/history/')
        .expect(404);
    });
  });

  describe('Pattern Types API', () => {
    test('GET /api/patterns/types should return supported pattern types', async () => {
      const response = await request(app)
        .get('/api/patterns/types')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('patternTypes');
      expect(response.body.data).toHaveProperty('implemented');
      expect(response.body.data).toHaveProperty('planned');
      expect(Array.isArray(response.body.data.patternTypes)).toBe(true);
      
      const cupAndHandle = response.body.data.patternTypes.find(p => p.type === 'cup_and_handle');
      expect(cupAndHandle).toBeDefined();
      expect(cupAndHandle).toHaveProperty('name');
      expect(cupAndHandle).toHaveProperty('description');
      expect(cupAndHandle).toHaveProperty('category');
    });
  });

  describe('Pattern Statistics API', () => {
    test('GET /api/patterns/stats should return pattern statistics', async () => {
      const response = await request(app)
        .get('/api/patterns/stats')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('stats');
      expect(response.body.data.stats).toHaveProperty('totalPatterns');
      expect(response.body.data.stats).toHaveProperty('patternsByType');
      expect(response.body.data.stats).toHaveProperty('patternsByStatus');
      expect(response.body.data.stats).toHaveProperty('averageConfidence');
    });

    test('GET /api/patterns/stats should support filtering by symbol', async () => {
      const response = await request(app)
        .get('/api/patterns/stats')
        .query({ symbol: 'TSLA' })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.filters).toHaveProperty('symbol', 'TSLA');
    });

    test('GET /api/patterns/stats should validate days parameter', async () => {
      const response = await request(app)
        .get('/api/patterns/stats')
        .query({ days: 'invalid' })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('Validation error');
    });
  });

  describe('Error Handling', () => {
    test('should return 404 for unknown routes', async () => {
      const response = await request(app)
        .get('/api/unknown-endpoint')
        .expect(404);

      expect(response.body.error).toBe('Not Found');
    });

    test('should handle malformed JSON', async () => {
      const response = await request(app)
        .post('/api/patterns/detect')
        .set('Content-Type', 'application/json')
        .send('{ invalid json }')
        .expect(400);
    });
  });

  describe('Rate Limiting', () => {
    test('should apply rate limiting to pattern detection', async () => {
      const requests = [];
      
      // Make multiple rapid requests
      for (let i = 0; i < 25; i++) { // Exceeds rate limit of 20
        requests.push(
          request(app)
            .post('/api/patterns/detect')
            .send({
              symbol: 'TEST',
              timeframe: '1h',
              data: generateTestMarketData(25)
            })
        );
      }

      const responses = await Promise.all(requests);
      
      // Some requests should be rate limited
      const rateLimitedResponses = responses.filter(res => res.status === 429);
      expect(rateLimitedResponses.length).toBeGreaterThan(0);
    });
  });
});

// Helper functions for generating test data

function generateTestMarketData(count, symbol = 'TEST') {
  const data = [];
  let price = 100;
  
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
}

function generateCupAndHandleTestData() {
  const data = [];
  const basePrice = 100;
  let price = basePrice;
  
  // Cup formation
  for (let i = 0; i < 25; i++) {
    const timestamp = new Date(Date.now() - (40 - i) * 3600000);
    const cupProgress = i / 24;
    const cupFactor = Math.sin(cupProgress * Math.PI) * 0.8;
    price = basePrice - (20 * (1 - cupFactor));
    
    data.push({
      timestamp,
      open: price - 0.5,
      high: price + 1,
      low: price - 1,
      close: price,
      volume: 500000 + Math.random() * 200000,
      symbol: 'TSLA'
    });
  }
  
  // Handle formation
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
      symbol: 'TSLA'
    });
  }
  
  // Breakout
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
      symbol: 'TSLA'
    });
  }
  
  return data;
}
