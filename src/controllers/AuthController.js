const User = require('../models/database/User');
const { JWTUtils } = require('../middleware/auth');
const logger = require('../utils/logger');
const Joi = require('joi');

/**
 * Authentication Controller
 */
class AuthController {
  /**
   * Register new user
   * POST /api/auth/register
   */
  async register(req, res, next) {
    try {
      // Validate request
      const schema = Joi.object({
        email: Joi.string().email().required(),
        password: Joi.string().min(8).required(),
        firstName: Joi.string().max(100).optional(),
        lastName: Joi.string().max(100).optional()
      });

      const { error, value } = schema.validate(req.body);
      if (error) {
        return res.status(400).json({
          success: false,
          error: `Validation error: ${error.details[0].message}`,
          timestamp: new Date().toISOString()
        });
      }

      const { email, password, firstName, lastName } = value;

      // Check if user already exists
      const existingUser = await User.findByEmail(email);
      if (existingUser) {
        return res.status(409).json({
          success: false,
          error: 'User with this email already exists',
          timestamp: new Date().toISOString()
        });
      }

      // Create user
      const user = await User.createUser({
        email,
        passwordHash: password,
        firstName,
        lastName
      });

      // Generate tokens
      const tokens = JWTUtils.generateTokenPair(user);

      logger.info(`New user registered: ${email}`);

      res.status(201).json({
        success: true,
        data: {
          user: user.toJSON(),
          tokens
        },
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      logger.error('Registration error:', error);
      next(error);
    }
  }

  /**
   * Login user
   * POST /api/auth/login
   */
  async login(req, res, next) {
    try {
      // Validate request
      const schema = Joi.object({
        email: Joi.string().email().required(),
        password: Joi.string().required()
      });

      const { error, value } = schema.validate(req.body);
      if (error) {
        return res.status(400).json({
          success: false,
          error: `Validation error: ${error.details[0].message}`,
          timestamp: new Date().toISOString()
        });
      }

      const { email, password } = value;

      // Find user
      const user = await User.findByEmail(email);
      if (!user) {
        return res.status(401).json({
          success: false,
          error: 'Invalid credentials',
          timestamp: new Date().toISOString()
        });
      }

      // Check if user is active
      if (!user.isActive) {
        return res.status(401).json({
          success: false,
          error: 'Account is deactivated',
          timestamp: new Date().toISOString()
        });
      }

      // Validate password
      const isValidPassword = await user.validatePassword(password);
      if (!isValidPassword) {
        return res.status(401).json({
          success: false,
          error: 'Invalid credentials',
          timestamp: new Date().toISOString()
        });
      }

      // Generate tokens
      const tokens = JWTUtils.generateTokenPair(user);

      logger.info(`User logged in: ${email}`);

      res.json({
        success: true,
        data: {
          user: user.toJSON(),
          tokens
        },
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      logger.error('Login error:', error);
      next(error);
    }
  }

  /**
   * Refresh access token
   * POST /api/auth/refresh
   */
  async refresh(req, res, next) {
    try {
      const { refreshToken } = req.body;

      if (!refreshToken) {
        return res.status(400).json({
          success: false,
          error: 'Refresh token required',
          timestamp: new Date().toISOString()
        });
      }

      // Verify refresh token
      const decoded = JWTUtils.verifyRefreshToken(refreshToken);
      
      // Get user
      const user = await User.findByPk(decoded.userId);
      if (!user || !user.isActive) {
        return res.status(401).json({
          success: false,
          error: 'Invalid refresh token',
          timestamp: new Date().toISOString()
        });
      }

      // Generate new tokens
      const tokens = JWTUtils.generateTokenPair(user);

      res.json({
        success: true,
        data: {
          tokens
        },
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      logger.error('Token refresh error:', error);
      return res.status(401).json({
        success: false,
        error: 'Invalid refresh token',
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * Get current user profile
   * GET /api/auth/profile
   */
  async getProfile(req, res, next) {
    try {
      const user = req.user;

      res.json({
        success: true,
        data: {
          user: user.toJSON()
        },
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      logger.error('Get profile error:', error);
      next(error);
    }
  }

  /**
   * Update user profile
   * PUT /api/auth/profile
   */
  async updateProfile(req, res, next) {
    try {
      // Validate request
      const schema = Joi.object({
        firstName: Joi.string().max(100).optional(),
        lastName: Joi.string().max(100).optional(),
        email: Joi.string().email().optional()
      });

      const { error, value } = schema.validate(req.body);
      if (error) {
        return res.status(400).json({
          success: false,
          error: `Validation error: ${error.details[0].message}`,
          timestamp: new Date().toISOString()
        });
      }

      const user = req.user;

      // Check if email is being changed and if it's already taken
      if (value.email && value.email !== user.email) {
        const existingUser = await User.findByEmail(value.email);
        if (existingUser) {
          return res.status(409).json({
            success: false,
            error: 'Email already in use',
            timestamp: new Date().toISOString()
          });
        }
      }

      // Update user
      await user.update(value);

      logger.info(`User profile updated: ${user.email}`);

      res.json({
        success: true,
        data: {
          user: user.toJSON()
        },
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      logger.error('Update profile error:', error);
      next(error);
    }
  }

  /**
   * Change password
   * PUT /api/auth/password
   */
  async changePassword(req, res, next) {
    try {
      // Validate request
      const schema = Joi.object({
        currentPassword: Joi.string().required(),
        newPassword: Joi.string().min(8).required()
      });

      const { error, value } = schema.validate(req.body);
      if (error) {
        return res.status(400).json({
          success: false,
          error: `Validation error: ${error.details[0].message}`,
          timestamp: new Date().toISOString()
        });
      }

      const { currentPassword, newPassword } = value;
      const user = req.user;

      // Validate current password
      const isValidPassword = await user.validatePassword(currentPassword);
      if (!isValidPassword) {
        return res.status(401).json({
          success: false,
          error: 'Current password is incorrect',
          timestamp: new Date().toISOString()
        });
      }

      // Update password
      await user.update({ passwordHash: newPassword });

      logger.info(`Password changed for user: ${user.email}`);

      res.json({
        success: true,
        message: 'Password updated successfully',
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      logger.error('Change password error:', error);
      next(error);
    }
  }

  /**
   * Generate new API key
   * POST /api/auth/api-key
   */
  async generateApiKey(req, res, next) {
    try {
      const user = req.user;
      
      // Generate new API key
      const apiKey = user.generateApiKey();
      await user.save();

      logger.info(`New API key generated for user: ${user.email}`);

      res.json({
        success: true,
        data: {
          apiKey
        },
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      logger.error('Generate API key error:', error);
      next(error);
    }
  }
}

module.exports = AuthController;
