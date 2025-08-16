import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

// Custom metrics
const errorRate = new Rate('errors');
const patternDetectionTrend = new Trend('pattern_detection_duration');

// Test configuration
export const options = {
  stages: [
    { duration: '2m', target: 10 }, // Ramp up to 10 users
    { duration: '5m', target: 10 }, // Stay at 10 users
    { duration: '2m', target: 20 }, // Ramp up to 20 users
    { duration: '5m', target: 20 }, // Stay at 20 users
    { duration: '2m', target: 0 },  // Ramp down to 0 users
  ],
  thresholds: {
    http_req_duration: ['p(95)<2000'], // 95% of requests must complete below 2s
    http_req_failed: ['rate<0.1'],     // Error rate must be below 10%
    errors: ['rate<0.1'],              // Custom error rate must be below 10%
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';
const API_KEY = __ENV.API_KEY || '';

export function setup() {
  // Setup test data
  console.log('Setting up load test...');
  
  // Health check
  const healthResponse = http.get(`${BASE_URL}/health`);
  check(healthResponse, {
    'health check status is 200': (r) => r.status === 200,
  });
  
  return { baseUrl: BASE_URL };
}

export default function (data) {
  const headers = {
    'Content-Type': 'application/json',
  };
  
  if (API_KEY) {
    headers['X-API-Key'] = API_KEY;
  }

  // Test 1: Health Check
  const healthResponse = http.get(`${data.baseUrl}/health`);
  check(healthResponse, {
    'health check status is 200': (r) => r.status === 200,
    'health check response time < 500ms': (r) => r.timings.duration < 500,
  }) || errorRate.add(1);

  sleep(1);

  // Test 2: Get Pattern Types
  const typesResponse = http.get(`${data.baseUrl}/api/patterns/types`, { headers });
  check(typesResponse, {
    'pattern types status is 200': (r) => r.status === 200,
    'pattern types has data': (r) => {
      try {
        const body = JSON.parse(r.body);
        return body.success && Array.isArray(body.data);
      } catch {
        return false;
      }
    },
  }) || errorRate.add(1);

  sleep(1);

  // Test 3: Get Pattern Statistics
  const statsResponse = http.get(`${data.baseUrl}/api/patterns/stats`, { headers });
  check(statsResponse, {
    'pattern stats status is 200': (r) => r.status === 200,
    'pattern stats has data': (r) => {
      try {
        const body = JSON.parse(r.body);
        return body.success && typeof body.data === 'object';
      } catch {
        return false;
      }
    },
  }) || errorRate.add(1);

  sleep(1);

  // Test 4: Pattern Detection (most resource-intensive)
  const symbols = ['AAPL', 'GOOGL', 'MSFT', 'TSLA', 'AMZN'];
  const timeframes = ['1h', '4h', '1d'];
  const symbol = symbols[Math.floor(Math.random() * symbols.length)];
  const timeframe = timeframes[Math.floor(Math.random() * timeframes.length)];

  const detectionPayload = JSON.stringify({
    symbol: symbol,
    timeframe: timeframe,
    patterns: ['cup_and_handle', 'bull_flag']
  });

  const detectionStart = Date.now();
  const detectionResponse = http.post(
    `${data.baseUrl}/api/patterns/detect`,
    detectionPayload,
    { headers }
  );
  const detectionDuration = Date.now() - detectionStart;
  
  patternDetectionTrend.add(detectionDuration);

  const detectionSuccess = check(detectionResponse, {
    'pattern detection status is 200 or 404': (r) => r.status === 200 || r.status === 404,
    'pattern detection response time < 5s': (r) => r.timings.duration < 5000,
    'pattern detection has valid response': (r) => {
      try {
        const body = JSON.parse(r.body);
        return typeof body.success === 'boolean';
      } catch {
        return false;
      }
    },
  });

  if (!detectionSuccess) {
    errorRate.add(1);
  }

  sleep(2);

  // Test 5: WebSocket Connection Test (simplified)
  // Note: k6 doesn't support WebSocket load testing out of the box
  // This would typically be done with a separate WebSocket testing tool

  // Test 6: Authentication Flow (if API key is not provided)
  if (!API_KEY) {
    const loginPayload = JSON.stringify({
      email: `testuser${Math.floor(Math.random() * 1000)}@example.com`,
      password: 'testpassword123'
    });

    const loginResponse = http.post(
      `${data.baseUrl}/api/auth/login`,
      loginPayload,
      { headers }
    );

    check(loginResponse, {
      'login attempt processed': (r) => r.status === 401 || r.status === 200,
    }) || errorRate.add(1);
  }

  sleep(1);
}

export function teardown(data) {
  console.log('Tearing down load test...');
  
  // Final health check
  const finalHealthResponse = http.get(`${data.baseUrl}/health`);
  check(finalHealthResponse, {
    'final health check status is 200': (r) => r.status === 200,
  });
}

// Custom scenarios for specific testing
export const scenarios = {
  // Constant load
  constant_load: {
    executor: 'constant-vus',
    vus: 10,
    duration: '5m',
    tags: { test_type: 'constant_load' },
  },
  
  // Spike testing
  spike_test: {
    executor: 'ramping-vus',
    startVUs: 0,
    stages: [
      { duration: '10s', target: 100 }, // Spike to 100 users
      { duration: '1m', target: 100 },  // Stay at 100 users
      { duration: '10s', target: 0 },   // Quick ramp down
    ],
    tags: { test_type: 'spike' },
  },
  
  // Stress testing
  stress_test: {
    executor: 'ramping-vus',
    startVUs: 0,
    stages: [
      { duration: '2m', target: 50 },  // Ramp up to 50 users
      { duration: '5m', target: 50 },  // Stay at 50 users
      { duration: '2m', target: 100 }, // Ramp up to 100 users
      { duration: '5m', target: 100 }, // Stay at 100 users
      { duration: '2m', target: 0 },   // Ramp down
    ],
    tags: { test_type: 'stress' },
  },
};

// Performance thresholds for different test types
export const thresholds = {
  http_req_duration: {
    constant_load: ['p(95)<1000'],
    spike: ['p(95)<3000'],
    stress: ['p(95)<2000'],
  },
  http_req_failed: ['rate<0.05'],
  pattern_detection_duration: ['p(95)<3000'],
  errors: ['rate<0.05'],
};
