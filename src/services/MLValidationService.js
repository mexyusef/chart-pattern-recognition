const logger = require('../utils/logger');

/**
 * Machine Learning Pattern Validation Service
 * Uses statistical analysis and feature extraction for pattern validation
 */
class MLValidationService {
  constructor() {
    this.isInitialized = false;
    this.models = new Map();
    this.featureExtractors = new Map();
    this.initialize();
  }

  /**
   * Initialize ML service
   */
  async initialize() {
    try {
      // Initialize feature extractors for different pattern types
      this.initializeFeatureExtractors();
      
      // Initialize statistical models
      this.initializeStatisticalModels();
      
      this.isInitialized = true;
      logger.info('ML Validation Service initialized');
    } catch (error) {
      logger.error('Failed to initialize ML Validation Service:', error);
    }
  }

  /**
   * Initialize feature extractors
   */
  initializeFeatureExtractors() {
    // Cup and Handle feature extractor
    this.featureExtractors.set('cup_and_handle', {
      extract: (pattern, marketData) => this.extractCupAndHandleFeatures(pattern, marketData)
    });

    // Bull Flag feature extractor
    this.featureExtractors.set('bull_flag', {
      extract: (pattern, marketData) => this.extractBullFlagFeatures(pattern, marketData)
    });

    // Head and Shoulders feature extractor
    this.featureExtractors.set('head_and_shoulders', {
      extract: (pattern, marketData) => this.extractHeadAndShouldersFeatures(pattern, marketData)
    });

    // Double Top feature extractor
    this.featureExtractors.set('double_top', {
      extract: (pattern, marketData) => this.extractDoubleTopFeatures(pattern, marketData)
    });
  }

  /**
   * Initialize statistical models
   */
  initializeStatisticalModels() {
    // Simple statistical validation models
    this.models.set('statistical_validator', {
      validate: (features) => this.statisticalValidation(features)
    });

    this.models.set('confidence_adjuster', {
      adjust: (confidence, features) => this.adjustConfidenceScore(confidence, features)
    });
  }

  /**
   * Validate pattern using ML techniques
   */
  async validatePattern(pattern, marketData) {
    try {
      if (!this.isInitialized) {
        logger.warn('ML Validation Service not initialized, skipping validation');
        return {
          isValid: true,
          confidence: pattern.confidence,
          adjustedConfidence: pattern.confidence,
          mlScore: 0,
          features: {},
          validationNotes: ['ML validation not available']
        };
      }

      // Extract features for the pattern
      const features = await this.extractFeatures(pattern, marketData);
      
      // Perform statistical validation
      const statisticalResult = this.models.get('statistical_validator').validate(features);
      
      // Adjust confidence score based on ML analysis
      const adjustedConfidence = this.models.get('confidence_adjuster').adjust(pattern.confidence, features);
      
      // Calculate ML score
      const mlScore = this.calculateMLScore(features, statisticalResult);
      
      return {
        isValid: statisticalResult.isValid,
        confidence: pattern.confidence,
        adjustedConfidence: Math.min(adjustedConfidence, 100),
        mlScore,
        features,
        validationNotes: statisticalResult.notes,
        recommendations: this.generateRecommendations(features, statisticalResult)
      };

    } catch (error) {
      logger.error('Error in ML pattern validation:', error);
      return {
        isValid: true,
        confidence: pattern.confidence,
        adjustedConfidence: pattern.confidence,
        mlScore: 0,
        features: {},
        validationNotes: ['ML validation failed'],
        error: error.message
      };
    }
  }

  /**
   * Extract features for pattern validation
   */
  async extractFeatures(pattern, marketData) {
    const extractor = this.featureExtractors.get(pattern.type);
    
    if (!extractor) {
      logger.warn(`No feature extractor found for pattern type: ${pattern.type}`);
      return this.extractGenericFeatures(pattern, marketData);
    }

    return extractor.extract(pattern, marketData);
  }

  /**
   * Extract generic features for any pattern
   */
  extractGenericFeatures(pattern, marketData) {
    try {
      const startIndex = marketData.findIndex(d => d.timestamp >= pattern.startTime);
      const endIndex = marketData.findIndex(d => d.timestamp >= pattern.endTime);
      
      if (startIndex === -1 || endIndex === -1) {
        return {};
      }

      const patternData = marketData.slice(startIndex, endIndex + 1);
      
      return {
        duration: patternData.length,
        priceRange: this.calculatePriceRange(patternData),
        volumeProfile: this.calculateVolumeProfile(patternData),
        volatility: this.calculateVolatility(patternData),
        trendStrength: this.calculateTrendStrength(patternData),
        supportResistance: this.identifySupportResistance(patternData)
      };
    } catch (error) {
      logger.error('Error extracting generic features:', error);
      return {};
    }
  }

  /**
   * Extract Cup and Handle specific features
   */
  extractCupAndHandleFeatures(pattern, marketData) {
    const genericFeatures = this.extractGenericFeatures(pattern, marketData);
    
    try {
      // Add Cup and Handle specific features
      const cupDepth = pattern.metadata?.cupDepth || 0;
      const handleDepth = pattern.metadata?.handleDepth || 0;
      const cupSymmetry = pattern.metadata?.cupSymmetry || 0;
      
      return {
        ...genericFeatures,
        cupDepth,
        handleDepth,
        cupSymmetry,
        depthRatio: handleDepth / cupDepth,
        volumeDecline: this.analyzeVolumeDecline(pattern, marketData)
      };
    } catch (error) {
      logger.error('Error extracting Cup and Handle features:', error);
      return genericFeatures;
    }
  }

  /**
   * Extract Bull Flag specific features
   */
  extractBullFlagFeatures(pattern, marketData) {
    const genericFeatures = this.extractGenericFeatures(pattern, marketData);
    
    try {
      const flagpoleHeight = pattern.metadata?.flagpoleHeight || 0;
      const flagSlope = pattern.metadata?.flagSlope || 0;
      const consolidationTightness = pattern.metadata?.consolidationTightness || 0;
      
      return {
        ...genericFeatures,
        flagpoleHeight,
        flagSlope,
        consolidationTightness,
        flagpoleStrength: this.calculateFlagpoleStrength(pattern, marketData),
        breakoutVolume: this.analyzeBreakoutVolume(pattern, marketData)
      };
    } catch (error) {
      logger.error('Error extracting Bull Flag features:', error);
      return genericFeatures;
    }
  }

  /**
   * Extract Head and Shoulders specific features
   */
  extractHeadAndShouldersFeatures(pattern, marketData) {
    const genericFeatures = this.extractGenericFeatures(pattern, marketData);
    
    try {
      const headHeight = pattern.metadata?.headHeight || 0;
      const shoulderSymmetry = pattern.metadata?.shoulderSymmetry || 0;
      const necklineSlope = pattern.metadata?.necklineSlope || 0;
      
      return {
        ...genericFeatures,
        headHeight,
        shoulderSymmetry,
        necklineSlope,
        headProminence: this.calculateHeadProminence(pattern, marketData),
        necklineStrength: this.calculateNecklineStrength(pattern, marketData)
      };
    } catch (error) {
      logger.error('Error extracting Head and Shoulders features:', error);
      return genericFeatures;
    }
  }

  /**
   * Extract Double Top specific features
   */
  extractDoubleTopFeatures(pattern, marketData) {
    const genericFeatures = this.extractGenericFeatures(pattern, marketData);
    
    try {
      const peakSymmetry = pattern.metadata?.peakSymmetry || 0;
      const valleyDepth = pattern.metadata?.valleyDepth || 0;
      const timeBetweenPeaks = pattern.metadata?.timeBetweenPeaks || 0;
      
      return {
        ...genericFeatures,
        peakSymmetry,
        valleyDepth,
        timeBetweenPeaks,
        peakStrength: this.calculatePeakStrength(pattern, marketData),
        valleySupport: this.calculateValleySupport(pattern, marketData)
      };
    } catch (error) {
      logger.error('Error extracting Double Top features:', error);
      return genericFeatures;
    }
  }

  /**
   * Statistical validation using feature analysis
   */
  statisticalValidation(features) {
    const notes = [];
    let score = 0;
    let isValid = true;

    // Validate duration
    if (features.duration) {
      if (features.duration >= 10 && features.duration <= 100) {
        score += 10;
        notes.push('Good pattern duration');
      } else if (features.duration < 5) {
        score -= 15;
        notes.push('Pattern too short');
        isValid = false;
      }
    }

    // Validate volatility
    if (features.volatility) {
      if (features.volatility >= 0.02 && features.volatility <= 0.15) {
        score += 10;
        notes.push('Appropriate volatility level');
      } else if (features.volatility > 0.25) {
        score -= 10;
        notes.push('High volatility may affect pattern reliability');
      }
    }

    // Validate trend strength
    if (features.trendStrength) {
      if (Math.abs(features.trendStrength) >= 0.1) {
        score += 15;
        notes.push('Strong trend context');
      }
    }

    return {
      isValid,
      score,
      notes
    };
  }

  /**
   * Adjust confidence score based on ML analysis
   */
  adjustConfidenceScore(originalConfidence, features) {
    let adjustment = 0;

    // Adjust based on volatility
    if (features.volatility) {
      if (features.volatility > 0.2) {
        adjustment -= 10; // High volatility reduces confidence
      } else if (features.volatility < 0.05) {
        adjustment += 5; // Low volatility increases confidence
      }
    }

    // Adjust based on volume profile
    if (features.volumeProfile && features.volumeProfile.consistency > 0.7) {
      adjustment += 5; // Consistent volume increases confidence
    }

    // Adjust based on trend strength
    if (features.trendStrength && Math.abs(features.trendStrength) > 0.15) {
      adjustment += 8; // Strong trend increases confidence
    }

    return Math.max(0, Math.min(100, originalConfidence + adjustment));
  }

  /**
   * Calculate ML score
   */
  calculateMLScore(features, statisticalResult) {
    let score = statisticalResult.score;
    
    // Add feature-based scoring
    if (features.supportResistance && features.supportResistance.strength > 0.8) {
      score += 15;
    }
    
    if (features.volumeProfile && features.volumeProfile.trend === 'confirming') {
      score += 10;
    }

    return Math.max(0, Math.min(100, score));
  }

  /**
   * Generate recommendations based on analysis
   */
  generateRecommendations(features, statisticalResult) {
    const recommendations = [];

    if (features.volatility > 0.2) {
      recommendations.push('High volatility detected - consider waiting for market stabilization');
    }

    if (features.volumeProfile && features.volumeProfile.consistency < 0.5) {
      recommendations.push('Inconsistent volume pattern - wait for volume confirmation');
    }

    if (statisticalResult.score < 50) {
      recommendations.push('Pattern shows weak statistical characteristics - use with caution');
    }

    if (features.trendStrength && Math.abs(features.trendStrength) < 0.05) {
      recommendations.push('Weak trend context - pattern may be less reliable');
    }

    return recommendations;
  }

  // Helper methods for feature calculation
  calculatePriceRange(data) {
    const prices = data.map(d => d.close);
    const high = Math.max(...prices);
    const low = Math.min(...prices);
    return (high - low) / low;
  }

  calculateVolumeProfile(data) {
    const volumes = data.map(d => d.volume);
    const avgVolume = volumes.reduce((a, b) => a + b, 0) / volumes.length;
    const consistency = 1 - (Math.max(...volumes) - Math.min(...volumes)) / avgVolume;
    
    return {
      average: avgVolume,
      consistency: Math.max(0, consistency),
      trend: volumes[volumes.length - 1] > volumes[0] ? 'increasing' : 'decreasing'
    };
  }

  calculateVolatility(data) {
    const returns = [];
    for (let i = 1; i < data.length; i++) {
      returns.push((data[i].close - data[i - 1].close) / data[i - 1].close);
    }
    
    const mean = returns.reduce((a, b) => a + b, 0) / returns.length;
    const variance = returns.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / returns.length;
    
    return Math.sqrt(variance);
  }

  calculateTrendStrength(data) {
    if (data.length < 2) return 0;
    
    const firstPrice = data[0].close;
    const lastPrice = data[data.length - 1].close;
    
    return (lastPrice - firstPrice) / firstPrice;
  }

  identifySupportResistance(data) {
    // Simplified support/resistance identification
    const prices = data.map(d => d.close);
    const high = Math.max(...prices);
    const low = Math.min(...prices);
    
    const resistance = prices.filter(p => p > high * 0.95).length / prices.length;
    const support = prices.filter(p => p < low * 1.05).length / prices.length;
    
    return {
      resistance,
      support,
      strength: Math.max(resistance, support)
    };
  }

  // Pattern-specific helper methods
  analyzeVolumeDecline(pattern, marketData) {
    // Analyze volume decline during cup formation
    return 0.5; // Placeholder
  }

  calculateFlagpoleStrength(pattern, marketData) {
    // Calculate flagpole strength
    return 0.7; // Placeholder
  }

  analyzeBreakoutVolume(pattern, marketData) {
    // Analyze breakout volume
    return 0.6; // Placeholder
  }

  calculateHeadProminence(pattern, marketData) {
    // Calculate head prominence
    return 0.8; // Placeholder
  }

  calculateNecklineStrength(pattern, marketData) {
    // Calculate neckline strength
    return 0.6; // Placeholder
  }

  calculatePeakStrength(pattern, marketData) {
    // Calculate peak strength
    return 0.7; // Placeholder
  }

  calculateValleySupport(pattern, marketData) {
    // Calculate valley support
    return 0.5; // Placeholder
  }
}

module.exports = MLValidationService;
