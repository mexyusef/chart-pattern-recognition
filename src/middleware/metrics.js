const promClient = require('prom-client');
const logger = require('../utils/logger');

/**
 * Metrics Collection Middleware
 */
class MetricsCollector {
  constructor() {
    this.register = new promClient.Registry();
    this.initializeMetrics();
    this.setupDefaultMetrics();
  }

  /**
   * Initialize custom metrics
   */
  initializeMetrics() {
    // HTTP Request metrics
    this.httpRequestDuration = new promClient.Histogram({
      name: 'http_request_duration_seconds',
      help: 'Duration of HTTP requests in seconds',
      labelNames: ['method', 'route', 'status_code'],
      buckets: [0.1, 0.3, 0.5, 0.7, 1, 3, 5, 7, 10]
    });

    this.httpRequestTotal = new promClient.Counter({
      name: 'http_requests_total',
      help: 'Total number of HTTP requests',
      labelNames: ['method', 'route', 'status_code']
    });

    // Pattern Detection metrics
    this.patternDetectionDuration = new promClient.Histogram({
      name: 'pattern_detection_duration_seconds',
      help: 'Duration of pattern detection operations',
      labelNames: ['pattern_type', 'symbol', 'timeframe'],
      buckets: [0.1, 0.5, 1, 2, 5, 10, 30]
    });

    this.patternDetectionTotal = new promClient.Counter({
      name: 'pattern_detections_total',
      help: 'Total number of pattern detections',
      labelNames: ['pattern_type', 'symbol', 'timeframe', 'status']
    });

    this.patternsDetectedGauge = new promClient.Gauge({
      name: 'patterns_detected_current',
      help: 'Current number of detected patterns',
      labelNames: ['pattern_type', 'status']
    });

    // WebSocket metrics
    this.websocketConnections = new promClient.Gauge({
      name: 'websocket_connections_current',
      help: 'Current number of WebSocket connections'
    });

    this.websocketMessages = new promClient.Counter({
      name: 'websocket_messages_total',
      help: 'Total number of WebSocket messages',
      labelNames: ['type', 'direction']
    });

    // Database metrics
    this.databaseQueries = new promClient.Counter({
      name: 'database_queries_total',
      help: 'Total number of database queries',
      labelNames: ['operation', 'table', 'status']
    });

    this.databaseQueryDuration = new promClient.Histogram({
      name: 'database_query_duration_seconds',
      help: 'Duration of database queries',
      labelNames: ['operation', 'table'],
      buckets: [0.01, 0.05, 0.1, 0.5, 1, 2, 5]
    });

    // Cache metrics
    this.cacheOperations = new promClient.Counter({
      name: 'cache_operations_total',
      help: 'Total number of cache operations',
      labelNames: ['operation', 'status']
    });

    this.cacheHitRatio = new promClient.Gauge({
      name: 'cache_hit_ratio',
      help: 'Cache hit ratio'
    });

    // Authentication metrics
    this.authAttempts = new promClient.Counter({
      name: 'auth_attempts_total',
      help: 'Total number of authentication attempts',
      labelNames: ['method', 'status']
    });

    // Rate limiting metrics
    this.rateLimitHits = new promClient.Counter({
      name: 'rate_limit_hits_total',
      help: 'Total number of rate limit hits',
      labelNames: ['endpoint', 'user_tier']
    });

    // Webhook metrics
    this.webhookDeliveries = new promClient.Counter({
      name: 'webhook_deliveries_total',
      help: 'Total number of webhook deliveries',
      labelNames: ['status']
    });

    this.webhookDeliveryDuration = new promClient.Histogram({
      name: 'webhook_delivery_duration_seconds',
      help: 'Duration of webhook deliveries',
      buckets: [0.1, 0.5, 1, 2, 5, 10, 30]
    });

    // Business metrics
    this.activeUsers = new promClient.Gauge({
      name: 'active_users_current',
      help: 'Current number of active users'
    });

    this.apiKeyUsage = new promClient.Counter({
      name: 'api_key_usage_total',
      help: 'Total API key usage',
      labelNames: ['user_tier', 'endpoint']
    });

    // Register all metrics
    this.register.registerMetric(this.httpRequestDuration);
    this.register.registerMetric(this.httpRequestTotal);
    this.register.registerMetric(this.patternDetectionDuration);
    this.register.registerMetric(this.patternDetectionTotal);
    this.register.registerMetric(this.patternsDetectedGauge);
    this.register.registerMetric(this.websocketConnections);
    this.register.registerMetric(this.websocketMessages);
    this.register.registerMetric(this.databaseQueries);
    this.register.registerMetric(this.databaseQueryDuration);
    this.register.registerMetric(this.cacheOperations);
    this.register.registerMetric(this.cacheHitRatio);
    this.register.registerMetric(this.authAttempts);
    this.register.registerMetric(this.rateLimitHits);
    this.register.registerMetric(this.webhookDeliveries);
    this.register.registerMetric(this.webhookDeliveryDuration);
    this.register.registerMetric(this.activeUsers);
    this.register.registerMetric(this.apiKeyUsage);
  }

  /**
   * Setup default Node.js metrics
   */
  setupDefaultMetrics() {
    promClient.collectDefaultMetrics({
      register: this.register,
      prefix: 'nodejs_',
      gcDurationBuckets: [0.001, 0.01, 0.1, 1, 2, 5]
    });
  }

  /**
   * HTTP Request tracking middleware
   */
  trackHttpRequests() {
    return (req, res, next) => {
      const start = Date.now();
      
      res.on('finish', () => {
        const duration = (Date.now() - start) / 1000;
        const route = req.route ? req.route.path : req.path;
        
        this.httpRequestDuration
          .labels(req.method, route, res.statusCode)
          .observe(duration);
        
        this.httpRequestTotal
          .labels(req.method, route, res.statusCode)
          .inc();
      });
      
      next();
    };
  }

  /**
   * Track pattern detection
   */
  trackPatternDetection(patternType, symbol, timeframe, duration, status) {
    this.patternDetectionDuration
      .labels(patternType, symbol, timeframe)
      .observe(duration);
    
    this.patternDetectionTotal
      .labels(patternType, symbol, timeframe, status)
      .inc();
  }

  /**
   * Update pattern count gauge
   */
  updatePatternCount(patternType, status, count) {
    this.patternsDetectedGauge
      .labels(patternType, status)
      .set(count);
  }

  /**
   * Track WebSocket connections
   */
  trackWebSocketConnection(increment = true) {
    if (increment) {
      this.websocketConnections.inc();
    } else {
      this.websocketConnections.dec();
    }
  }

  /**
   * Track WebSocket messages
   */
  trackWebSocketMessage(type, direction) {
    this.websocketMessages
      .labels(type, direction)
      .inc();
  }

  /**
   * Track database operations
   */
  trackDatabaseQuery(operation, table, duration, status) {
    this.databaseQueries
      .labels(operation, table, status)
      .inc();
    
    this.databaseQueryDuration
      .labels(operation, table)
      .observe(duration);
  }

  /**
   * Track cache operations
   */
  trackCacheOperation(operation, status) {
    this.cacheOperations
      .labels(operation, status)
      .inc();
  }

  /**
   * Update cache hit ratio
   */
  updateCacheHitRatio(ratio) {
    this.cacheHitRatio.set(ratio);
  }

  /**
   * Track authentication attempts
   */
  trackAuthAttempt(method, status) {
    this.authAttempts
      .labels(method, status)
      .inc();
  }

  /**
   * Track rate limit hits
   */
  trackRateLimitHit(endpoint, userTier) {
    this.rateLimitHits
      .labels(endpoint, userTier)
      .inc();
  }

  /**
   * Track webhook deliveries
   */
  trackWebhookDelivery(status, duration) {
    this.webhookDeliveries
      .labels(status)
      .inc();
    
    this.webhookDeliveryDuration
      .observe(duration);
  }

  /**
   * Update active users count
   */
  updateActiveUsers(count) {
    this.activeUsers.set(count);
  }

  /**
   * Track API key usage
   */
  trackApiKeyUsage(userTier, endpoint) {
    this.apiKeyUsage
      .labels(userTier, endpoint)
      .inc();
  }

  /**
   * Get metrics endpoint handler
   */
  getMetricsHandler() {
    return async (req, res) => {
      try {
        res.set('Content-Type', this.register.contentType);
        const metrics = await this.register.metrics();
        res.end(metrics);
      } catch (error) {
        logger.error('Error generating metrics:', error);
        res.status(500).end('Error generating metrics');
      }
    };
  }

  /**
   * Get metrics registry
   */
  getRegistry() {
    return this.register;
  }

  /**
   * Reset all metrics (useful for testing)
   */
  reset() {
    this.register.resetMetrics();
  }
}

// Export singleton instance
const metricsCollector = new MetricsCollector();
module.exports = metricsCollector;
