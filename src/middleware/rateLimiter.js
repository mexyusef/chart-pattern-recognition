const logger = require('../utils/logger');

/**
 * Simple in-memory rate limiter
 */
class RateLimiter {
  constructor() {
    this.clients = new Map(); // Store client request counts
    this.cleanupInterval = setInterval(() => this.cleanup(), 60000); // Cleanup every minute
  }

  /**
   * Create rate limiter middleware
   */
  createLimiter(windowMs, maxRequests, message = 'Too many requests') {
    return (req, res, next) => {
      const clientId = this.getClientId(req);
      const now = Date.now();
      const windowStart = now - windowMs;

      // Get or create client record
      if (!this.clients.has(clientId)) {
        this.clients.set(clientId, []);
      }

      const requests = this.clients.get(clientId);
      
      // Remove old requests outside the window
      const validRequests = requests.filter(timestamp => timestamp > windowStart);
      
      // Check if limit exceeded
      if (validRequests.length >= maxRequests) {
        logger.warn(`Rate limit exceeded for client ${clientId}: ${validRequests.length}/${maxRequests}`);
        
        return res.status(429).json({
          success: false,
          error: message,
          retryAfter: Math.ceil(windowMs / 1000),
          timestamp: new Date().toISOString()
        });
      }

      // Add current request
      validRequests.push(now);
      this.clients.set(clientId, validRequests);

      // Add rate limit headers
      res.set({
        'X-RateLimit-Limit': maxRequests,
        'X-RateLimit-Remaining': Math.max(0, maxRequests - validRequests.length),
        'X-RateLimit-Reset': new Date(now + windowMs).toISOString()
      });

      next();
    };
  }

  /**
   * Get client identifier (user-aware)
   */
  getClientId(req) {
    // Use user ID if authenticated, otherwise IP
    if (req.user) {
      return `user:${req.user.id}`;
    }
    return `ip:${req.ip || req.connection.remoteAddress || req.socket.remoteAddress || 'unknown'}`;
  }

  /**
   * Create user-tier aware rate limiter
   */
  createUserTierLimiter(windowMs, baseMaxRequests, message = 'Too many requests') {
    return (req, res, next) => {
      const clientId = this.getClientId(req);
      const now = Date.now();
      const windowStart = now - windowMs;

      // Calculate max requests based on user tier
      let maxRequests = baseMaxRequests;
      if (req.user) {
        switch (req.user.rateLimitTier) {
          case 'enterprise':
            maxRequests = baseMaxRequests * 10;
            break;
          case 'premium':
            maxRequests = baseMaxRequests * 5;
            break;
          case 'basic':
          default:
            maxRequests = baseMaxRequests;
            break;
        }
      }

      // Get or create client record
      if (!this.clients.has(clientId)) {
        this.clients.set(clientId, []);
      }

      const requests = this.clients.get(clientId);

      // Remove old requests outside the window
      const validRequests = requests.filter(timestamp => timestamp > windowStart);

      // Check if limit exceeded
      if (validRequests.length >= maxRequests) {
        logger.warn(`Rate limit exceeded for ${req.user ? `user ${req.user.email}` : `IP ${req.ip}`}: ${validRequests.length}/${maxRequests}`);

        return res.status(429).json({
          success: false,
          error: message,
          retryAfter: Math.ceil(windowMs / 1000),
          timestamp: new Date().toISOString()
        });
      }

      // Add current request
      validRequests.push(now);
      this.clients.set(clientId, validRequests);

      // Add rate limit headers
      res.set({
        'X-RateLimit-Limit': maxRequests,
        'X-RateLimit-Remaining': Math.max(0, maxRequests - validRequests.length),
        'X-RateLimit-Reset': new Date(now + windowMs).toISOString(),
        'X-RateLimit-Tier': req.user ? req.user.rateLimitTier : 'anonymous'
      });

      next();
    };
  }

  /**
   * Cleanup old client records
   */
  cleanup() {
    const now = Date.now();
    const maxAge = 24 * 60 * 60 * 1000; // 24 hours

    this.clients.forEach((requests, clientId) => {
      const validRequests = requests.filter(timestamp => now - timestamp < maxAge);
      
      if (validRequests.length === 0) {
        this.clients.delete(clientId);
      } else {
        this.clients.set(clientId, validRequests);
      }
    });

    logger.debug(`Rate limiter cleanup completed. Active clients: ${this.clients.size}`);
  }

  /**
   * Get current statistics
   */
  getStats() {
    return {
      activeClients: this.clients.size,
      totalRequests: Array.from(this.clients.values()).reduce((sum, requests) => sum + requests.length, 0)
    };
  }

  /**
   * Destroy rate limiter
   */
  destroy() {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }
    this.clients.clear();
  }
}

// Create rate limiter instance
const rateLimiterInstance = new RateLimiter();

/**
 * Rate limiter configurations
 */
const rateLimiter = {
  // General API endpoints - user-tier aware
  general: rateLimiterInstance.createUserTierLimiter(
    15 * 60 * 1000, // 15 minutes
    100,
    'Too many requests. Please try again later.'
  ),

  // Pattern detection endpoint - user-tier aware (more resource intensive)
  patternDetection: rateLimiterInstance.createUserTierLimiter(
    15 * 60 * 1000, // 15 minutes
    20,
    'Too many pattern detection requests. Please try again later.'
  ),

  // Authentication endpoints - strict limiting
  auth: rateLimiterInstance.createLimiter(
    15 * 60 * 1000, // 15 minutes
    10,
    'Too many authentication attempts. Please try again later.'
  ),

  // WebSocket connections
  websocket: rateLimiterInstance.createLimiter(
    60 * 1000, // 1 minute
    10,
    'Too many WebSocket connection attempts.'
  ),

  // API key generation
  apiKeyGeneration: rateLimiterInstance.createLimiter(
    60 * 60 * 1000, // 1 hour
    5,
    'Too many API key generation requests.'
  ),

  // Strict rate limiting - 10 requests per minute
  strict: rateLimiterInstance.createLimiter(
    60 * 1000, // 1 minute
    10,
    'Rate limit exceeded. Please slow down your requests.'
  )
};

module.exports = { rateLimiter, RateLimiter };
