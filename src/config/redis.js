const Redis = require('ioredis');
const logger = require('../utils/logger');

/**
 * Redis Configuration and Connection
 */
class RedisClient {
  constructor() {
    this.client = null;
    this.isConnected = false;
  }

  /**
   * Initialize Redis connection
   */
  async initialize() {
    try {
      const config = {
        host: process.env.REDIS_HOST || 'localhost',
        port: process.env.REDIS_PORT || 6379,
        password: process.env.REDIS_PASSWORD || null,
        retryDelayOnFailover: 100,
        maxRetriesPerRequest: 3,
        lazyConnect: true,
        keepAlive: 30000,
        connectTimeout: 10000,
        commandTimeout: 5000,
        db: 0
      };

      this.client = new Redis(config);

      // Event handlers
      this.client.on('connect', () => {
        this.isConnected = true;
        logger.info('Redis connection established');
      });

      this.client.on('ready', () => {
        logger.info('Redis client ready');
      });

      this.client.on('error', (error) => {
        this.isConnected = false;
        logger.error('Redis connection error:', error);
      });

      this.client.on('close', () => {
        this.isConnected = false;
        logger.warn('Redis connection closed');
      });

      this.client.on('reconnecting', () => {
        logger.info('Redis reconnecting...');
      });

      // Connect to Redis
      await this.client.connect();
      
      return this.client;
    } catch (error) {
      logger.error('Failed to initialize Redis:', error);
      throw error;
    }
  }

  /**
   * Get Redis client instance
   */
  getInstance() {
    if (!this.client) {
      throw new Error('Redis not initialized. Call initialize() first.');
    }
    return this.client;
  }

  /**
   * Close Redis connection
   */
  async close() {
    if (this.client) {
      await this.client.quit();
      this.isConnected = false;
      logger.info('Redis connection closed');
    }
  }

  /**
   * Check if Redis is connected
   */
  isHealthy() {
    return this.isConnected;
  }

  /**
   * Set key-value pair with optional expiration
   */
  async set(key, value, ttl = null) {
    if (!this.client) {
      throw new Error('Redis not initialized');
    }
    
    const serializedValue = typeof value === 'object' ? JSON.stringify(value) : value;
    
    if (ttl) {
      return await this.client.setex(key, ttl, serializedValue);
    } else {
      return await this.client.set(key, serializedValue);
    }
  }

  /**
   * Get value by key
   */
  async get(key) {
    if (!this.client) {
      throw new Error('Redis not initialized');
    }
    
    const value = await this.client.get(key);
    
    if (!value) return null;
    
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  }

  /**
   * Delete key
   */
  async del(key) {
    if (!this.client) {
      throw new Error('Redis not initialized');
    }
    return await this.client.del(key);
  }

  /**
   * Check if key exists
   */
  async exists(key) {
    if (!this.client) {
      throw new Error('Redis not initialized');
    }
    return await this.client.exists(key);
  }

  /**
   * Set expiration for key
   */
  async expire(key, seconds) {
    if (!this.client) {
      throw new Error('Redis not initialized');
    }
    return await this.client.expire(key, seconds);
  }

  /**
   * Get all keys matching pattern
   */
  async keys(pattern) {
    if (!this.client) {
      throw new Error('Redis not initialized');
    }
    return await this.client.keys(pattern);
  }

  /**
   * Increment counter
   */
  async incr(key) {
    if (!this.client) {
      throw new Error('Redis not initialized');
    }
    return await this.client.incr(key);
  }

  /**
   * Add to set
   */
  async sadd(key, ...members) {
    if (!this.client) {
      throw new Error('Redis not initialized');
    }
    return await this.client.sadd(key, ...members);
  }

  /**
   * Get set members
   */
  async smembers(key) {
    if (!this.client) {
      throw new Error('Redis not initialized');
    }
    return await this.client.smembers(key);
  }

  /**
   * Remove from set
   */
  async srem(key, ...members) {
    if (!this.client) {
      throw new Error('Redis not initialized');
    }
    return await this.client.srem(key, ...members);
  }

  /**
   * Push to list
   */
  async lpush(key, ...values) {
    if (!this.client) {
      throw new Error('Redis not initialized');
    }
    const serializedValues = values.map(v => typeof v === 'object' ? JSON.stringify(v) : v);
    return await this.client.lpush(key, ...serializedValues);
  }

  /**
   * Get list range
   */
  async lrange(key, start, stop) {
    if (!this.client) {
      throw new Error('Redis not initialized');
    }
    const values = await this.client.lrange(key, start, stop);
    return values.map(v => {
      try {
        return JSON.parse(v);
      } catch {
        return v;
      }
    });
  }

  /**
   * Flush all data (use with caution)
   */
  async flushall() {
    if (!this.client) {
      throw new Error('Redis not initialized');
    }
    return await this.client.flushall();
  }
}

// Export singleton instance
const redisClient = new RedisClient();
module.exports = redisClient;
