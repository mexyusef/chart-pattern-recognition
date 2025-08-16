const PatternRecognitionService = require('../services/PatternRecognitionService');
const MarketData = require('../models/MarketData');
const logger = require('../utils/logger');

/**
 * Pattern Controller - Handles HTTP requests for pattern detection
 */
class PatternController {
  constructor() {
    this.patternService = new PatternRecognitionService();
  }

  /**
   * Detect patterns in historical market data
   * POST /api/patterns/detect
   */
  async detectPatterns(req, res, next) {
    try {
      const { symbol, timeframe, data } = req.body;

      // Validate required fields
      if (!symbol || !timeframe || !data) {
        return res.status(400).json({
          success: false,
          error: 'Symbol, timeframe, and data are required',
          timestamp: new Date().toISOString()
        });
      }

      // Validate timeframe
      const validTimeframes = ['1m', '5m', '15m', '30m', '1h', '4h', '1d'];
      if (!validTimeframes.includes(timeframe)) {
        return res.status(400).json({
          success: false,
          error: `Invalid timeframe. Must be one of: ${validTimeframes.join(', ')}`,
          timestamp: new Date().toISOString()
        });
      }

      // Validate market data
      const { error } = MarketData.validateArray(data);
      if (error) {
        return res.status(400).json({
          success: false,
          error: `Invalid market data: ${error.details[0].message}`,
          timestamp: new Date().toISOString()
        });
      }

      // Detect patterns
      const startTime = Date.now();
      const patterns = await this.patternService.detectPatterns(data, symbol, timeframe);
      const processingTime = Date.now() - startTime;

      logger.info(`Pattern detection completed for ${symbol}:${timeframe} in ${processingTime}ms`);

      res.json({
        success: true,
        data: {
          symbol,
          timeframe,
          patterns: patterns.map(pattern => pattern.getSummary()),
          totalPatterns: patterns.length,
          processingTime: `${processingTime}ms`,
          dataPoints: data.length
        },
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      logger.error('Error in detectPatterns:', error);
      next(error);
    }
  }

  /**
   * Get pattern history for a symbol
   * GET /api/patterns/history/:symbol
   */
  async getPatternHistory(req, res, next) {
    try {
      const { symbol } = req.params;
      const { timeframe, type, status, limit = 50, offset = 0 } = req.query;

      if (!symbol) {
        return res.status(400).json({
          success: false,
          error: 'Symbol is required',
          timestamp: new Date().toISOString()
        });
      }

      // Get patterns for symbol
      let patterns = this.patternService.getPatternsBySymbol(symbol);

      // Apply filters
      if (timeframe) {
        patterns = patterns.filter(p => p.timeframe === timeframe);
      }

      if (type) {
        patterns = patterns.filter(p => p.type === type);
      }

      if (status) {
        patterns = patterns.filter(p => p.status === status);
      }

      // Sort by detection time (newest first)
      patterns.sort((a, b) => b.detectedAt - a.detectedAt);

      // Apply pagination
      const total = patterns.length;
      const paginatedPatterns = patterns.slice(offset, offset + parseInt(limit));

      res.json({
        success: true,
        data: {
          symbol,
          patterns: paginatedPatterns.map(pattern => pattern.getSummary()),
          pagination: {
            total,
            limit: parseInt(limit),
            offset: parseInt(offset),
            hasMore: offset + parseInt(limit) < total
          },
          filters: { timeframe, type, status }
        },
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      logger.error('Error in getPatternHistory:', error);
      next(error);
    }
  }

  /**
   * Get detailed pattern information
   * GET /api/patterns/:patternId
   */
  async getPatternDetails(req, res, next) {
    try {
      const { patternId } = req.params;

      if (!patternId) {
        return res.status(400).json({
          success: false,
          error: 'Pattern ID is required',
          timestamp: new Date().toISOString()
        });
      }

      const pattern = this.patternService.getPattern(patternId);

      if (!pattern) {
        return res.status(404).json({
          success: false,
          error: 'Pattern not found',
          timestamp: new Date().toISOString()
        });
      }

      res.json({
        success: true,
        data: {
          pattern: pattern.toObject()
        },
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      logger.error('Error in getPatternDetails:', error);
      next(error);
    }
  }

  /**
   * Get supported pattern types
   * GET /api/patterns/types
   */
  async getPatternTypes(req, res, next) {
    try {
      const patternTypes = [
        {
          type: 'cup_and_handle',
          name: 'Cup and Handle',
          description: 'Bullish continuation pattern with cup formation followed by handle consolidation',
          category: 'bullish',
          minDataPoints: 20,
          typicalDuration: '1-6 months'
        },
        {
          type: 'bull_flag',
          name: 'Bull Flag',
          description: 'Short-term bullish continuation pattern with strong upward movement followed by brief consolidation',
          category: 'bullish',
          minDataPoints: 10,
          typicalDuration: '1-4 weeks'
        },
        {
          type: 'head_and_shoulders',
          name: 'Head and Shoulders',
          description: 'Bearish reversal pattern with three peaks, middle peak being highest',
          category: 'bearish',
          minDataPoints: 15,
          typicalDuration: '2-6 months'
        },
        {
          type: 'double_top',
          name: 'Double Top',
          description: 'Bearish reversal pattern with two peaks at similar levels',
          category: 'bearish',
          minDataPoints: 12,
          typicalDuration: '1-4 months'
        },
        {
          type: 'double_bottom',
          name: 'Double Bottom',
          description: 'Bullish reversal pattern with two troughs at similar levels',
          category: 'bullish',
          minDataPoints: 12,
          typicalDuration: '1-4 months'
        }
      ];

      res.json({
        success: true,
        data: {
          patternTypes,
          totalTypes: patternTypes.length,
          implemented: ['cup_and_handle', 'bull_flag'],
          planned: ['head_and_shoulders', 'double_top', 'double_bottom']
        },
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      logger.error('Error in getPatternTypes:', error);
      next(error);
    }
  }

  /**
   * Get pattern statistics
   * GET /api/patterns/stats
   */
  async getPatternStats(req, res, next) {
    try {
      const { symbol, timeframe, days = 30 } = req.query;

      // Get all patterns or filter by symbol
      let patterns = symbol 
        ? this.patternService.getPatternsBySymbol(symbol)
        : Array.from(this.patternService.patterns.values());

      // Filter by timeframe if specified
      if (timeframe) {
        patterns = patterns.filter(p => p.timeframe === timeframe);
      }

      // Filter by date range
      const cutoffDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
      patterns = patterns.filter(p => p.detectedAt >= cutoffDate);

      // Calculate statistics
      const stats = {
        totalPatterns: patterns.length,
        patternsByType: {},
        patternsByStatus: {},
        patternsByTimeframe: {},
        averageConfidence: 0,
        bullishPatterns: 0,
        bearishPatterns: 0
      };

      patterns.forEach(pattern => {
        // Count by type
        stats.patternsByType[pattern.type] = (stats.patternsByType[pattern.type] || 0) + 1;
        
        // Count by status
        stats.patternsByStatus[pattern.status] = (stats.patternsByStatus[pattern.status] || 0) + 1;
        
        // Count by timeframe
        stats.patternsByTimeframe[pattern.timeframe] = (stats.patternsByTimeframe[pattern.timeframe] || 0) + 1;
        
        // Count bullish/bearish
        if (pattern.isBullish()) {
          stats.bullishPatterns++;
        } else if (pattern.isBearish()) {
          stats.bearishPatterns++;
        }
      });

      // Calculate average confidence
      if (patterns.length > 0) {
        stats.averageConfidence = Math.round(
          patterns.reduce((sum, p) => sum + p.confidence, 0) / patterns.length
        );
      }

      res.json({
        success: true,
        data: {
          stats,
          filters: { symbol, timeframe, days: parseInt(days) },
          period: {
            from: cutoffDate.toISOString(),
            to: new Date().toISOString()
          }
        },
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      logger.error('Error in getPatternStats:', error);
      next(error);
    }
  }
}

module.exports = PatternController;
