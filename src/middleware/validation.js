const Joi = require('joi');
const logger = require('../utils/logger');

/**
 * Request validation middleware
 */
const validateRequest = {
  /**
   * Validate pattern detection request
   */
  detectPatterns: (req, res, next) => {
    const schema = Joi.object({
      symbol: Joi.string().min(1).max(20).required(),
      timeframe: Joi.string().valid('1m', '5m', '15m', '30m', '1h', '4h', '1d').required(),
      data: Joi.array().items(
        Joi.object({
          timestamp: Joi.date().required(),
          open: Joi.number().positive().required(),
          high: Joi.number().positive().required(),
          low: Joi.number().positive().required(),
          close: Joi.number().positive().required(),
          volume: Joi.number().min(0).required(),
          symbol: Joi.string().min(1).max(20).required()
        })
      ).min(20).max(1000).required()
    });

    const { error } = schema.validate(req.body);
    if (error) {
      logger.warn('Validation error in detectPatterns:', error.details[0].message);
      return res.status(400).json({
        success: false,
        error: `Validation error: ${error.details[0].message}`,
        timestamp: new Date().toISOString()
      });
    }

    next();
  },

  /**
   * Validate pattern history request
   */
  getPatternHistory: (req, res, next) => {
    const paramSchema = Joi.object({
      symbol: Joi.string().min(1).max(20).required()
    });

    const querySchema = Joi.object({
      timeframe: Joi.string().valid('1m', '5m', '15m', '30m', '1h', '4h', '1d').optional(),
      type: Joi.string().valid(
        'cup_and_handle',
        'bull_flag',
        'head_and_shoulders',
        'double_top',
        'double_bottom',
        'triangle',
        'wedge'
      ).optional(),
      status: Joi.string().valid('detected', 'confirmed', 'failed', 'completed').optional(),
      limit: Joi.number().integer().min(1).max(100).default(50),
      offset: Joi.number().integer().min(0).default(0)
    });

    // Validate params
    const { error: paramError } = paramSchema.validate(req.params);
    if (paramError) {
      logger.warn('Validation error in getPatternHistory params:', paramError.details[0].message);
      return res.status(400).json({
        success: false,
        error: `Parameter validation error: ${paramError.details[0].message}`,
        timestamp: new Date().toISOString()
      });
    }

    // Validate query
    const { error: queryError, value } = querySchema.validate(req.query);
    if (queryError) {
      logger.warn('Validation error in getPatternHistory query:', queryError.details[0].message);
      return res.status(400).json({
        success: false,
        error: `Query validation error: ${queryError.details[0].message}`,
        timestamp: new Date().toISOString()
      });
    }

    // Set validated values
    req.query = value;
    next();
  },

  /**
   * Validate pattern details request
   */
  getPatternDetails: (req, res, next) => {
    const schema = Joi.object({
      patternId: Joi.string().min(1).max(100).required()
    });

    const { error } = schema.validate(req.params);
    if (error) {
      logger.warn('Validation error in getPatternDetails:', error.details[0].message);
      return res.status(400).json({
        success: false,
        error: `Validation error: ${error.details[0].message}`,
        timestamp: new Date().toISOString()
      });
    }

    next();
  },

  /**
   * Validate pattern statistics request
   */
  getPatternStats: (req, res, next) => {
    const schema = Joi.object({
      symbol: Joi.string().min(1).max(20).optional(),
      timeframe: Joi.string().valid('1m', '5m', '15m', '30m', '1h', '4h', '1d').optional(),
      days: Joi.number().integer().min(1).max(365).default(30)
    });

    const { error, value } = schema.validate(req.query);
    if (error) {
      logger.warn('Validation error in getPatternStats:', error.details[0].message);
      return res.status(400).json({
        success: false,
        error: `Validation error: ${error.details[0].message}`,
        timestamp: new Date().toISOString()
      });
    }

    // Set validated values
    req.query = value;
    next();
  }
};

module.exports = { validateRequest };
