const jwt = require('jsonwebtoken');
const User = require('../models/database/User');
const logger = require('../utils/logger');

/**
 * Authentication Middleware
 */
class AuthMiddleware {
  /**
   * Verify JWT token
   */
  static async verifyToken(req, res, next) {
    try {
      const authHeader = req.headers.authorization;
      
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
          success: false,
          error: 'Access token required',
          timestamp: new Date().toISOString()
        });
      }

      const token = authHeader.substring(7);
      
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        
        // Get user from database
        const user = await User.findByPk(decoded.userId);
        
        if (!user || !user.isActive) {
          return res.status(401).json({
            success: false,
            error: 'Invalid or inactive user',
            timestamp: new Date().toISOString()
          });
        }

        req.user = user;
        next();
        
      } catch (jwtError) {
        logger.warn('JWT verification failed:', jwtError.message);
        return res.status(401).json({
          success: false,
          error: 'Invalid or expired token',
          timestamp: new Date().toISOString()
        });
      }
      
    } catch (error) {
      logger.error('Auth middleware error:', error);
      return res.status(500).json({
        success: false,
        error: 'Authentication error',
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * Verify API Key
   */
  static async verifyApiKey(req, res, next) {
    try {
      const apiKey = req.headers['x-api-key'] || req.query.apiKey;
      
      if (!apiKey) {
        return res.status(401).json({
          success: false,
          error: 'API key required',
          timestamp: new Date().toISOString()
        });
      }

      const user = await User.findByApiKey(apiKey);
      
      if (!user || !user.isActive) {
        return res.status(401).json({
          success: false,
          error: 'Invalid API key',
          timestamp: new Date().toISOString()
        });
      }

      req.user = user;
      req.authMethod = 'api_key';
      next();
      
    } catch (error) {
      logger.error('API key verification error:', error);
      return res.status(500).json({
        success: false,
        error: 'Authentication error',
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * Optional authentication (allows both authenticated and anonymous access)
   */
  static async optionalAuth(req, res, next) {
    try {
      const authHeader = req.headers.authorization;
      const apiKey = req.headers['x-api-key'] || req.query.apiKey;
      
      if (authHeader && authHeader.startsWith('Bearer ')) {
        // Try JWT authentication
        const token = authHeader.substring(7);
        try {
          const decoded = jwt.verify(token, process.env.JWT_SECRET);
          const user = await User.findByPk(decoded.userId);
          if (user && user.isActive) {
            req.user = user;
            req.authMethod = 'jwt';
          }
        } catch (jwtError) {
          // Continue without authentication
        }
      } else if (apiKey) {
        // Try API key authentication
        try {
          const user = await User.findByApiKey(apiKey);
          if (user && user.isActive) {
            req.user = user;
            req.authMethod = 'api_key';
          }
        } catch (apiError) {
          // Continue without authentication
        }
      }
      
      next();
      
    } catch (error) {
      logger.error('Optional auth middleware error:', error);
      next(); // Continue without authentication
    }
  }

  /**
   * Require specific role
   */
  static requireRole(roles) {
    return (req, res, next) => {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: 'Authentication required',
          timestamp: new Date().toISOString()
        });
      }

      const userRoles = Array.isArray(roles) ? roles : [roles];
      
      if (!userRoles.includes(req.user.role)) {
        return res.status(403).json({
          success: false,
          error: 'Insufficient permissions',
          timestamp: new Date().toISOString()
        });
      }

      next();
    };
  }

  /**
   * Require admin role
   */
  static requireAdmin(req, res, next) {
    return AuthMiddleware.requireRole('admin')(req, res, next);
  }

  /**
   * Require premium or admin role
   */
  static requirePremium(req, res, next) {
    return AuthMiddleware.requireRole(['premium', 'admin'])(req, res, next);
  }
}

/**
 * JWT Utility Functions
 */
class JWTUtils {
  /**
   * Generate access token
   */
  static generateAccessToken(user) {
    return jwt.sign(
      {
        userId: user.id,
        email: user.email,
        role: user.role
      },
      process.env.JWT_SECRET,
      {
        expiresIn: process.env.JWT_EXPIRES_IN || '24h',
        issuer: 'chart-pattern-recognition',
        audience: 'chart-pattern-api'
      }
    );
  }

  /**
   * Generate refresh token
   */
  static generateRefreshToken(user) {
    return jwt.sign(
      {
        userId: user.id,
        type: 'refresh'
      },
      process.env.JWT_SECRET,
      {
        expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
        issuer: 'chart-pattern-recognition',
        audience: 'chart-pattern-api'
      }
    );
  }

  /**
   * Verify refresh token
   */
  static verifyRefreshToken(token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      
      if (decoded.type !== 'refresh') {
        throw new Error('Invalid token type');
      }
      
      return decoded;
    } catch (error) {
      throw new Error('Invalid refresh token');
    }
  }

  /**
   * Generate token pair
   */
  static generateTokenPair(user) {
    return {
      accessToken: this.generateAccessToken(user),
      refreshToken: this.generateRefreshToken(user),
      expiresIn: process.env.JWT_EXPIRES_IN || '24h'
    };
  }
}

module.exports = {
  AuthMiddleware,
  JWTUtils
};
