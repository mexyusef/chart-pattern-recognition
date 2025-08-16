const axios = require('axios');
const crypto = require('crypto');
const logger = require('../utils/logger');
const redisClient = require('../config/redis');

/**
 * Webhook Service for sending pattern notifications
 */
class WebhookService {
  constructor() {
    this.maxRetries = 3;
    this.retryDelay = 1000; // 1 second
    this.timeout = 10000; // 10 seconds
    this.webhookSecret = process.env.WEBHOOK_SECRET || 'default-webhook-secret';
  }

  /**
   * Send webhook notification for pattern detection
   */
  async sendPatternNotification(pattern, webhookUrl, options = {}) {
    try {
      const payload = this.createPatternPayload(pattern, options);
      const signature = this.generateSignature(payload);
      
      const response = await this.sendWebhook(webhookUrl, payload, signature);
      
      logger.info(`Webhook sent successfully for pattern ${pattern.id}`, {
        patternId: pattern.id,
        webhookUrl: this.maskUrl(webhookUrl),
        statusCode: response.status
      });

      // Store webhook delivery record
      await this.storeWebhookDelivery(pattern.id, webhookUrl, 'success', response.status);
      
      return {
        success: true,
        statusCode: response.status,
        deliveryId: this.generateDeliveryId()
      };

    } catch (error) {
      logger.error(`Webhook delivery failed for pattern ${pattern.id}`, {
        patternId: pattern.id,
        webhookUrl: this.maskUrl(webhookUrl),
        error: error.message
      });

      // Store failed delivery record
      await this.storeWebhookDelivery(pattern.id, webhookUrl, 'failed', null, error.message);
      
      return {
        success: false,
        error: error.message,
        deliveryId: this.generateDeliveryId()
      };
    }
  }

  /**
   * Send webhook with retry logic
   */
  async sendWebhook(url, payload, signature, attempt = 1) {
    try {
      const headers = {
        'Content-Type': 'application/json',
        'User-Agent': 'ChartPatternRecognition-Webhook/1.0',
        'X-Webhook-Signature': signature,
        'X-Webhook-Timestamp': Date.now().toString(),
        'X-Webhook-Delivery': this.generateDeliveryId()
      };

      const response = await axios.post(url, payload, {
        headers,
        timeout: this.timeout,
        validateStatus: (status) => status < 500 // Don't retry on 4xx errors
      });

      if (response.status >= 400) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      return response;

    } catch (error) {
      if (attempt < this.maxRetries && this.shouldRetry(error)) {
        logger.warn(`Webhook delivery attempt ${attempt} failed, retrying...`, {
          url: this.maskUrl(url),
          error: error.message,
          nextAttempt: attempt + 1
        });

        await this.delay(this.retryDelay * attempt);
        return this.sendWebhook(url, payload, signature, attempt + 1);
      }

      throw error;
    }
  }

  /**
   * Create pattern notification payload
   */
  createPatternPayload(pattern, options = {}) {
    const basePayload = {
      event: 'pattern.detected',
      timestamp: new Date().toISOString(),
      data: {
        pattern: {
          id: pattern.id,
          type: pattern.type,
          symbol: pattern.symbol,
          timeframe: pattern.timeframe,
          confidence: pattern.confidence,
          status: pattern.status,
          startTime: pattern.startTime,
          endTime: pattern.endTime,
          detectedAt: pattern.detectedAt,
          keyPoints: pattern.keyPoints,
          metadata: pattern.metadata
        }
      }
    };

    // Add optional fields
    if (options.includeMarketData && options.marketData) {
      basePayload.data.marketData = options.marketData;
    }

    if (options.includeAnalysis && pattern.analysis) {
      basePayload.data.analysis = pattern.analysis;
    }

    if (options.customData) {
      basePayload.data.custom = options.customData;
    }

    return basePayload;
  }

  /**
   * Generate HMAC signature for webhook security
   */
  generateSignature(payload) {
    const payloadString = JSON.stringify(payload);
    return crypto
      .createHmac('sha256', this.webhookSecret)
      .update(payloadString)
      .digest('hex');
  }

  /**
   * Verify webhook signature
   */
  verifySignature(payload, signature) {
    const expectedSignature = this.generateSignature(payload);
    return crypto.timingSafeEqual(
      Buffer.from(signature, 'hex'),
      Buffer.from(expectedSignature, 'hex')
    );
  }

  /**
   * Send bulk notifications to multiple webhooks
   */
  async sendBulkNotifications(pattern, webhookUrls, options = {}) {
    const results = [];

    for (const url of webhookUrls) {
      try {
        const result = await this.sendPatternNotification(pattern, url, options);
        results.push({
          url: this.maskUrl(url),
          ...result
        });
      } catch (error) {
        results.push({
          url: this.maskUrl(url),
          success: false,
          error: error.message
        });
      }
    }

    return results;
  }

  /**
   * Send test webhook
   */
  async sendTestWebhook(webhookUrl) {
    try {
      const testPayload = {
        event: 'webhook.test',
        timestamp: new Date().toISOString(),
        data: {
          message: 'This is a test webhook from Chart Pattern Recognition System',
          version: '1.0.0'
        }
      };

      const signature = this.generateSignature(testPayload);
      const response = await this.sendWebhook(webhookUrl, testPayload, signature);

      return {
        success: true,
        statusCode: response.status,
        message: 'Test webhook sent successfully'
      };

    } catch (error) {
      return {
        success: false,
        error: error.message,
        message: 'Test webhook failed'
      };
    }
  }

  /**
   * Get webhook delivery history
   */
  async getDeliveryHistory(patternId, limit = 50) {
    try {
      const key = `webhook:deliveries:${patternId}`;
      const deliveries = await redisClient.lrange(key, 0, limit - 1);
      
      return deliveries.map(delivery => {
        try {
          return JSON.parse(delivery);
        } catch {
          return delivery;
        }
      });
    } catch (error) {
      logger.error('Error retrieving webhook delivery history:', error);
      return [];
    }
  }

  /**
   * Store webhook delivery record
   */
  async storeWebhookDelivery(patternId, webhookUrl, status, statusCode, error = null) {
    try {
      const deliveryRecord = {
        patternId,
        webhookUrl: this.maskUrl(webhookUrl),
        status,
        statusCode,
        error,
        timestamp: new Date().toISOString(),
        deliveryId: this.generateDeliveryId()
      };

      const key = `webhook:deliveries:${patternId}`;
      await redisClient.lpush(key, JSON.stringify(deliveryRecord));
      
      // Keep only last 100 deliveries per pattern
      await redisClient.ltrim(key, 0, 99);
      
      // Set expiration for cleanup (30 days)
      await redisClient.expire(key, 30 * 24 * 60 * 60);

    } catch (error) {
      logger.error('Error storing webhook delivery record:', error);
    }
  }

  /**
   * Get webhook statistics
   */
  async getWebhookStats(timeframe = '24h') {
    try {
      const pattern = 'webhook:deliveries:*';
      const keys = await redisClient.keys(pattern);
      
      let totalDeliveries = 0;
      let successfulDeliveries = 0;
      let failedDeliveries = 0;

      const cutoffTime = this.getCutoffTime(timeframe);

      for (const key of keys) {
        const deliveries = await redisClient.lrange(key, 0, -1);
        
        for (const deliveryStr of deliveries) {
          try {
            const delivery = JSON.parse(deliveryStr);
            const deliveryTime = new Date(delivery.timestamp);
            
            if (deliveryTime >= cutoffTime) {
              totalDeliveries++;
              if (delivery.status === 'success') {
                successfulDeliveries++;
              } else {
                failedDeliveries++;
              }
            }
          } catch (error) {
            // Skip invalid records
          }
        }
      }

      return {
        timeframe,
        totalDeliveries,
        successfulDeliveries,
        failedDeliveries,
        successRate: totalDeliveries > 0 ? (successfulDeliveries / totalDeliveries * 100).toFixed(2) : 0
      };

    } catch (error) {
      logger.error('Error retrieving webhook statistics:', error);
      return {
        timeframe,
        totalDeliveries: 0,
        successfulDeliveries: 0,
        failedDeliveries: 0,
        successRate: 0
      };
    }
  }

  /**
   * Utility methods
   */
  shouldRetry(error) {
    // Retry on network errors and 5xx HTTP errors
    return error.code === 'ECONNRESET' ||
           error.code === 'ENOTFOUND' ||
           error.code === 'ECONNREFUSED' ||
           error.code === 'ETIMEDOUT' ||
           (error.response && error.response.status >= 500);
  }

  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  generateDeliveryId() {
    return crypto.randomBytes(16).toString('hex');
  }

  maskUrl(url) {
    try {
      const urlObj = new URL(url);
      return `${urlObj.protocol}//${urlObj.hostname}${urlObj.pathname}`;
    } catch {
      return 'invalid-url';
    }
  }

  getCutoffTime(timeframe) {
    const now = new Date();
    switch (timeframe) {
      case '1h':
        return new Date(now.getTime() - 60 * 60 * 1000);
      case '24h':
        return new Date(now.getTime() - 24 * 60 * 60 * 1000);
      case '7d':
        return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      case '30d':
        return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      default:
        return new Date(now.getTime() - 24 * 60 * 60 * 1000);
    }
  }
}

module.exports = WebhookService;
