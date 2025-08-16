const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const slowDown = require('express-slow-down');
const validator = require('validator');
const logger = require('../utils/logger');

/**
 * Security Middleware Collection
 */
class SecurityMiddleware {
  /**
   * Input sanitization middleware
   */
  static sanitizeInput(req, res, next) {
    try {
      // Sanitize request body
      if (req.body && typeof req.body === 'object') {
        req.body = SecurityMiddleware.sanitizeObject(req.body);
      }

      // Sanitize query parameters
      if (req.query && typeof req.query === 'object') {
        req.query = SecurityMiddleware.sanitizeObject(req.query);
      }

      // Sanitize URL parameters
      if (req.params && typeof req.params === 'object') {
        req.params = SecurityMiddleware.sanitizeObject(req.params);
      }

      next();
    } catch (error) {
      logger.error('Input sanitization error:', error);
      return res.status(400).json({
        success: false,
        error: 'Invalid input data',
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * Recursively sanitize object properties
   */
  static sanitizeObject(obj) {
    if (obj === null || obj === undefined) return obj;
    
    if (Array.isArray(obj)) {
      return obj.map(item => SecurityMiddleware.sanitizeObject(item));
    }
    
    if (typeof obj === 'object') {
      const sanitized = {};
      for (const [key, value] of Object.entries(obj)) {
        const sanitizedKey = SecurityMiddleware.sanitizeString(key);
        sanitized[sanitizedKey] = SecurityMiddleware.sanitizeObject(value);
      }
      return sanitized;
    }
    
    if (typeof obj === 'string') {
      return SecurityMiddleware.sanitizeString(obj);
    }
    
    return obj;
  }

  /**
   * Sanitize string input
   */
  static sanitizeString(str) {
    if (typeof str !== 'string') return str;
    
    // Remove potential XSS vectors
    return validator.escape(str.trim());
  }

  /**
   * SQL injection protection middleware
   */
  static preventSQLInjection(req, res, next) {
    const sqlPatterns = [
      /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|UNION|SCRIPT)\b)/gi,
      /(\b(OR|AND)\s+\d+\s*=\s*\d+)/gi,
      /(;|\-\-|\/\*|\*\/)/g,
      /(\b(WAITFOR|DELAY)\b)/gi
    ];

    const checkForSQLInjection = (obj) => {
      if (typeof obj === 'string') {
        return sqlPatterns.some(pattern => pattern.test(obj));
      }
      
      if (Array.isArray(obj)) {
        return obj.some(item => checkForSQLInjection(item));
      }
      
      if (typeof obj === 'object' && obj !== null) {
        return Object.values(obj).some(value => checkForSQLInjection(value));
      }
      
      return false;
    };

    try {
      const hasSQLInjection = 
        checkForSQLInjection(req.body) ||
        checkForSQLInjection(req.query) ||
        checkForSQLInjection(req.params);

      if (hasSQLInjection) {
        logger.warn(`Potential SQL injection attempt from IP: ${req.ip}`, {
          body: req.body,
          query: req.query,
          params: req.params,
          userAgent: req.get('User-Agent')
        });

        return res.status(400).json({
          success: false,
          error: 'Invalid request format',
          timestamp: new Date().toISOString()
        });
      }

      next();
    } catch (error) {
      logger.error('SQL injection check error:', error);
      next();
    }
  }

  /**
   * Request size limiting middleware
   */
  static limitRequestSize(maxSize = '10mb') {
    return (req, res, next) => {
      const contentLength = parseInt(req.get('Content-Length') || '0');
      const maxBytes = typeof maxSize === 'string' ? 
        parseInt(maxSize) * (maxSize.includes('mb') ? 1024 * 1024 : 1024) : 
        maxSize;

      if (contentLength > maxBytes) {
        logger.warn(`Request size limit exceeded: ${contentLength} bytes from IP: ${req.ip}`);
        
        return res.status(413).json({
          success: false,
          error: 'Request entity too large',
          maxSize: maxSize,
          timestamp: new Date().toISOString()
        });
      }

      next();
    };
  }

  /**
   * IP whitelist/blacklist middleware
   */
  static ipFilter(options = {}) {
    const { whitelist = [], blacklist = [] } = options;

    return (req, res, next) => {
      const clientIP = req.ip || req.connection.remoteAddress;

      // Check blacklist first
      if (blacklist.length > 0 && blacklist.includes(clientIP)) {
        logger.warn(`Blocked request from blacklisted IP: ${clientIP}`);
        
        return res.status(403).json({
          success: false,
          error: 'Access denied',
          timestamp: new Date().toISOString()
        });
      }

      // Check whitelist if defined
      if (whitelist.length > 0 && !whitelist.includes(clientIP)) {
        logger.warn(`Blocked request from non-whitelisted IP: ${clientIP}`);
        
        return res.status(403).json({
          success: false,
          error: 'Access denied',
          timestamp: new Date().toISOString()
        });
      }

      next();
    };
  }

  /**
   * Request logging middleware for security monitoring
   */
  static securityLogger(req, res, next) {
    const startTime = Date.now();

    // Log suspicious patterns
    const suspiciousPatterns = [
      /\.\.\//g, // Directory traversal
      /<script/gi, // XSS attempts
      /javascript:/gi, // JavaScript injection
      /vbscript:/gi, // VBScript injection
      /onload=/gi, // Event handler injection
      /onerror=/gi // Error handler injection
    ];

    const requestData = JSON.stringify({
      body: req.body,
      query: req.query,
      params: req.params
    });

    const hasSuspiciousContent = suspiciousPatterns.some(pattern => 
      pattern.test(requestData) || pattern.test(req.url)
    );

    if (hasSuspiciousContent) {
      logger.warn('Suspicious request detected', {
        ip: req.ip,
        method: req.method,
        url: req.url,
        userAgent: req.get('User-Agent'),
        body: req.body,
        query: req.query
      });
    }

    // Override res.end to log response
    const originalEnd = res.end;
    res.end = function(...args) {
      const responseTime = Date.now() - startTime;
      
      // Log slow requests (potential DoS)
      if (responseTime > 5000) {
        logger.warn('Slow request detected', {
          ip: req.ip,
          method: req.method,
          url: req.url,
          responseTime,
          statusCode: res.statusCode
        });
      }

      originalEnd.apply(this, args);
    };

    next();
  }

  /**
   * Enhanced helmet configuration
   */
  static getHelmetConfig() {
    return helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          scriptSrc: ["'self'"],
          imgSrc: ["'self'", "data:", "https:"],
          connectSrc: ["'self'", "ws:", "wss:"],
          fontSrc: ["'self'"],
          objectSrc: ["'none'"],
          mediaSrc: ["'self'"],
          frameSrc: ["'none'"],
        },
      },
      crossOriginEmbedderPolicy: false,
      hsts: {
        maxAge: 31536000,
        includeSubDomains: true,
        preload: true
      },
      noSniff: true,
      frameguard: { action: 'deny' },
      xssFilter: true,
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' }
    });
  }

  /**
   * Slow down middleware for brute force protection
   */
  static getSlowDown() {
    return slowDown({
      windowMs: 15 * 60 * 1000, // 15 minutes
      delayAfter: 10, // allow 10 requests per windowMs without delay
      delayMs: 500, // add 500ms delay per request after delayAfter
      maxDelayMs: 20000, // max delay of 20 seconds
      skipSuccessfulRequests: true
    });
  }
}

module.exports = SecurityMiddleware;
