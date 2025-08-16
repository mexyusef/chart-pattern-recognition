const Pattern = require('../models/Pattern');
const MarketData = require('../models/MarketData');
const logger = require('../utils/logger');

/**
 * Pattern Recognition Service - Core algorithms for detecting chart patterns
 */
class PatternRecognitionService {
  constructor() {
    this.patterns = new Map(); // Store detected patterns
    this.minDataPoints = 20; // Minimum data points required for pattern detection
  }

  /**
   * Detect all patterns in the given market data
   */
  async detectPatterns(marketData, symbol, timeframe) {
    try {
      // Validate input data
      const { error } = MarketData.validateArray(marketData);
      if (error) {
        throw new Error(`Invalid market data: ${error.details[0].message}`);
      }

      if (marketData.length < this.minDataPoints) {
        throw new Error(`Insufficient data points. Need at least ${this.minDataPoints}, got ${marketData.length}`);
      }

      const detectedPatterns = [];

      // Convert to MarketData objects
      const dataObjects = marketData.map(data => new MarketData(data));

      // Detect Cup and Handle patterns
      const cupAndHandlePatterns = await this.detectCupAndHandle(dataObjects, symbol, timeframe);
      detectedPatterns.push(...cupAndHandlePatterns);

      // Detect Bull Flag patterns
      const bullFlagPatterns = await this.detectBullFlag(dataObjects, symbol, timeframe);
      detectedPatterns.push(...bullFlagPatterns);

      // Store patterns
      detectedPatterns.forEach(pattern => {
        this.patterns.set(pattern.id, pattern);
      });

      logger.info(`Detected ${detectedPatterns.length} patterns for ${symbol} on ${timeframe}`);
      return detectedPatterns;

    } catch (error) {
      logger.error('Error in pattern detection:', error);
      throw error;
    }
  }

  /**
   * Detect Cup and Handle pattern
   */
  async detectCupAndHandle(data, symbol, timeframe) {
    const patterns = [];
    const minCupLength = 15; // Minimum periods for cup formation
    const maxCupLength = Math.floor(data.length * 0.8); // Maximum 80% of data

    for (let i = minCupLength; i < data.length - 5; i++) {
      try {
        const cupData = data.slice(0, i);
        const handleData = data.slice(i);

        const cupAnalysis = this.analyzeCupFormation(cupData);
        if (!cupAnalysis.isValid) continue;

        const handleAnalysis = this.analyzeHandleFormation(handleData, cupAnalysis.cupHigh);
        if (!handleAnalysis.isValid) continue;

        // Calculate confidence score
        const confidence = this.calculateCupAndHandleConfidence(cupAnalysis, handleAnalysis);
        
        if (confidence >= 60) { // Minimum confidence threshold
          const pattern = new Pattern({
            type: 'cup_and_handle',
            symbol,
            timeframe,
            startTime: cupData[0].timestamp,
            endTime: handleData[handleAnalysis.handleEnd].timestamp,
            confidence,
            keyPoints: [
              { timestamp: cupData[0].timestamp, price: cupAnalysis.leftHigh, type: 'cup_left_high' },
              { timestamp: cupData[cupAnalysis.bottomIndex].timestamp, price: cupAnalysis.cupBottom, type: 'cup_bottom' },
              { timestamp: cupData[cupData.length - 1].timestamp, price: cupAnalysis.rightHigh, type: 'cup_right_high' },
              { timestamp: handleData[0].timestamp, price: handleData[0].close, type: 'handle_start' },
              { timestamp: handleData[handleAnalysis.handleEnd].timestamp, price: handleData[handleAnalysis.handleEnd].close, type: 'handle_end' }
            ],
            metadata: {
              cupDepth: cupAnalysis.cupDepth,
              cupDuration: cupData.length,
              handleDuration: handleAnalysis.handleEnd + 1,
              volumeConfirmation: handleAnalysis.volumeConfirmation
            }
          });

          patterns.push(pattern);
        }
      } catch (error) {
        logger.warn('Error analyzing cup and handle at position', i, error.message);
      }
    }

    return patterns;
  }

  /**
   * Analyze cup formation
   */
  analyzeCupFormation(data) {
    if (data.length < 10) return { isValid: false };

    // Find the highest points at the beginning and end (cup rim)
    const leftHigh = Math.max(...data.slice(0, 3).map(d => d.high));
    const rightHigh = Math.max(...data.slice(-3).map(d => d.high));
    
    // Find the lowest point (cup bottom)
    let bottomIndex = 0;
    let cupBottom = data[0].low;
    
    for (let i = 1; i < data.length; i++) {
      if (data[i].low < cupBottom) {
        cupBottom = data[i].low;
        bottomIndex = i;
      }
    }

    // Calculate cup depth
    const cupHigh = Math.max(leftHigh, rightHigh);
    const cupDepth = ((cupHigh - cupBottom) / cupHigh) * 100;

    // Validation criteria
    const isValid = 
      cupDepth >= 12 && cupDepth <= 33 && // 12-33% depth
      bottomIndex > 2 && bottomIndex < data.length - 2 && // Bottom not at edges
      Math.abs(leftHigh - rightHigh) / cupHigh < 0.05; // Rim heights similar (within 5%)

    return {
      isValid,
      leftHigh,
      rightHigh,
      cupHigh,
      cupBottom,
      cupDepth,
      bottomIndex
    };
  }

  /**
   * Analyze handle formation
   */
  analyzeHandleFormation(data, cupHigh) {
    if (data.length < 3) return { isValid: false };

    const maxHandleLength = Math.min(15, Math.floor(data.length * 0.6));
    let bestHandle = { isValid: false, confidence: 0 };

    for (let handleEnd = 2; handleEnd < Math.min(maxHandleLength, data.length); handleEnd++) {
      const handleData = data.slice(0, handleEnd + 1);
      
      // Calculate handle retracement
      const handleHigh = Math.max(...handleData.map(d => d.high));
      const handleLow = Math.min(...handleData.map(d => d.low));
      const retracement = ((handleHigh - handleLow) / cupHigh) * 100;

      // Check volume pattern (should decrease during handle)
      const avgVolumeFirst = this.calculateAverageVolume(handleData.slice(0, Math.floor(handleData.length / 2)));
      const avgVolumeLast = this.calculateAverageVolume(handleData.slice(Math.floor(handleData.length / 2)));
      const volumeConfirmation = avgVolumeLast < avgVolumeFirst;

      // Validation criteria
      const isValid = 
        retracement >= 5 && retracement <= 15 && // 5-15% retracement
        handleData.length >= 3 && handleData.length <= 15; // Reasonable duration

      if (isValid) {
        const confidence = this.calculateHandleConfidence(retracement, volumeConfirmation, handleData.length);
        if (confidence > bestHandle.confidence) {
          bestHandle = {
            isValid: true,
            handleEnd,
            retracement,
            volumeConfirmation,
            confidence
          };
        }
      }
    }

    return bestHandle;
  }

  /**
   * Calculate Cup and Handle confidence score
   */
  calculateCupAndHandleConfidence(cupAnalysis, handleAnalysis) {
    let confidence = 50; // Base confidence

    // Cup depth scoring (optimal around 20-25%)
    const optimalDepth = 22.5;
    const depthScore = Math.max(0, 100 - Math.abs(cupAnalysis.cupDepth - optimalDepth) * 2);
    confidence += depthScore * 0.3;

    // Handle retracement scoring (optimal around 10%)
    const optimalRetracement = 10;
    const retracementScore = Math.max(0, 100 - Math.abs(handleAnalysis.retracement - optimalRetracement) * 3);
    confidence += retracementScore * 0.2;

    // Volume confirmation
    if (handleAnalysis.volumeConfirmation) {
      confidence += 15;
    }

    // Cup symmetry (rim heights)
    const rimDifference = Math.abs(cupAnalysis.leftHigh - cupAnalysis.rightHigh) / cupAnalysis.cupHigh;
    const symmetryScore = Math.max(0, 100 - rimDifference * 1000);
    confidence += symmetryScore * 0.1;

    return Math.min(100, Math.max(0, Math.round(confidence)));
  }

  /**
   * Calculate handle confidence
   */
  calculateHandleConfidence(retracement, volumeConfirmation, duration) {
    let confidence = 50;
    
    // Optimal retracement around 10%
    confidence += Math.max(0, 20 - Math.abs(retracement - 10) * 2);
    
    // Volume confirmation
    if (volumeConfirmation) confidence += 20;
    
    // Duration scoring (optimal 5-8 periods)
    const optimalDuration = 6.5;
    confidence += Math.max(0, 15 - Math.abs(duration - optimalDuration) * 2);
    
    return Math.min(100, Math.max(0, confidence));
  }

  /**
   * Detect Bull Flag pattern
   */
  async detectBullFlag(data, symbol, timeframe) {
    const patterns = [];
    const minFlagpoleLength = 3; // Minimum periods for flagpole
    const maxFlagLength = 20; // Maximum periods for flag consolidation

    for (let flagpoleEnd = minFlagpoleLength; flagpoleEnd < data.length - 3; flagpoleEnd++) {
      try {
        const flagpoleData = data.slice(0, flagpoleEnd + 1);
        const flagData = data.slice(flagpoleEnd);

        const flagpoleAnalysis = this.analyzeFlagpole(flagpoleData);
        if (!flagpoleAnalysis.isValid) continue;

        const flagAnalysis = this.analyzeFlagConsolidation(flagData, flagpoleAnalysis.flagpoleHigh);
        if (!flagAnalysis.isValid) continue;

        // Calculate confidence score
        const confidence = this.calculateBullFlagConfidence(flagpoleAnalysis, flagAnalysis);

        if (confidence >= 65) { // Minimum confidence threshold
          const pattern = new Pattern({
            type: 'bull_flag',
            symbol,
            timeframe,
            startTime: flagpoleData[0].timestamp,
            endTime: flagData[flagAnalysis.flagEnd].timestamp,
            confidence,
            keyPoints: [
              { timestamp: flagpoleData[0].timestamp, price: flagpoleData[0].close, type: 'flagpole_start' },
              { timestamp: flagpoleData[flagpoleData.length - 1].timestamp, price: flagpoleAnalysis.flagpoleHigh, type: 'flagpole_top' },
              { timestamp: flagData[0].timestamp, price: flagData[0].close, type: 'flag_start' },
              { timestamp: flagData[flagAnalysis.flagEnd].timestamp, price: flagData[flagAnalysis.flagEnd].close, type: 'flag_end' }
            ],
            metadata: {
              flagpoleGain: flagpoleAnalysis.flagpoleGain,
              flagpoleDuration: flagpoleData.length,
              flagDuration: flagAnalysis.flagEnd + 1,
              flagRetracement: flagAnalysis.retracement,
              volumeConfirmation: flagpoleAnalysis.volumeConfirmation
            }
          });

          patterns.push(pattern);
        }
      } catch (error) {
        logger.warn('Error analyzing bull flag at position', flagpoleEnd, error.message);
      }
    }

    return patterns;
  }

  /**
   * Analyze flagpole formation
   */
  analyzeFlagpole(data) {
    if (data.length < 3) return { isValid: false };

    const startPrice = data[0].close;
    const endPrice = data[data.length - 1].close;
    const flagpoleHigh = Math.max(...data.map(d => d.high));

    // Calculate flagpole gain
    const flagpoleGain = ((endPrice - startPrice) / startPrice) * 100;

    // Check for strong upward movement
    let consecutiveGains = 0;
    let maxConsecutiveGains = 0;

    for (let i = 1; i < data.length; i++) {
      if (data[i].close > data[i - 1].close) {
        consecutiveGains++;
        maxConsecutiveGains = Math.max(maxConsecutiveGains, consecutiveGains);
      } else {
        consecutiveGains = 0;
      }
    }

    // Check volume pattern (should increase during flagpole)
    const firstHalfVolume = this.calculateAverageVolume(data.slice(0, Math.floor(data.length / 2)));
    const secondHalfVolume = this.calculateAverageVolume(data.slice(Math.floor(data.length / 2)));
    const volumeConfirmation = secondHalfVolume > firstHalfVolume * 1.1; // 10% increase

    // Validation criteria
    const isValid =
      flagpoleGain >= 5 && // Minimum 5% gain
      maxConsecutiveGains >= 2 && // At least 2 consecutive gains
      data.length >= 3 && data.length <= 10; // Reasonable duration

    return {
      isValid,
      flagpoleGain,
      flagpoleHigh,
      consecutiveGains: maxConsecutiveGains,
      volumeConfirmation
    };
  }

  /**
   * Analyze flag consolidation
   */
  analyzeFlagConsolidation(data, flagpoleHigh) {
    if (data.length < 3) return { isValid: false };

    const maxFlagLength = Math.min(20, data.length);
    let bestFlag = { isValid: false, confidence: 0 };

    for (let flagEnd = 2; flagEnd < maxFlagLength; flagEnd++) {
      const flagData = data.slice(0, flagEnd + 1);

      // Calculate flag retracement
      const flagHigh = Math.max(...flagData.map(d => d.high));
      const flagLow = Math.min(...flagData.map(d => d.low));
      const retracement = ((flagpoleHigh - flagLow) / flagpoleHigh) * 100;

      // Check for sideways/slight downward movement
      const slope = this.calculateTrendSlope(flagData);
      const volatility = this.calculateVolatility(flagData);

      // Check volume pattern (should decrease during flag)
      const avgVolumeFirst = this.calculateAverageVolume(flagData.slice(0, Math.floor(flagData.length / 2)));
      const avgVolumeLast = this.calculateAverageVolume(flagData.slice(Math.floor(flagData.length / 2)));
      const volumeDecrease = avgVolumeLast < avgVolumeFirst * 0.8; // 20% decrease

      // Validation criteria
      const isValid =
        retracement >= 5 && retracement <= 25 && // 5-25% retracement
        slope <= 0.02 && slope >= -0.05 && // Slight downward to flat slope
        volatility < 0.15 && // Low volatility during consolidation
        flagData.length >= 3 && flagData.length <= 20; // Reasonable duration

      if (isValid) {
        const confidence = this.calculateFlagConfidence(retracement, slope, volatility, volumeDecrease);
        if (confidence > bestFlag.confidence) {
          bestFlag = {
            isValid: true,
            flagEnd,
            retracement,
            slope,
            volatility,
            volumeDecrease,
            confidence
          };
        }
      }
    }

    return bestFlag;
  }

  /**
   * Calculate Bull Flag confidence score
   */
  calculateBullFlagConfidence(flagpoleAnalysis, flagAnalysis) {
    let confidence = 50; // Base confidence

    // Flagpole strength scoring
    const flagpoleScore = Math.min(30, flagpoleAnalysis.flagpoleGain * 2); // Up to 30 points
    confidence += flagpoleScore;

    // Flag retracement scoring (optimal around 15%)
    const optimalRetracement = 15;
    const retracementScore = Math.max(0, 20 - Math.abs(flagAnalysis.retracement - optimalRetracement));
    confidence += retracementScore;

    // Volume confirmation
    if (flagpoleAnalysis.volumeConfirmation) confidence += 10;
    if (flagAnalysis.volumeDecrease) confidence += 10;

    // Consecutive gains in flagpole
    confidence += Math.min(10, flagpoleAnalysis.consecutiveGains * 2);

    return Math.min(100, Math.max(0, Math.round(confidence)));
  }

  /**
   * Calculate flag confidence
   */
  calculateFlagConfidence(retracement, slope, volatility, volumeDecrease) {
    let confidence = 50;

    // Optimal retracement around 15%
    confidence += Math.max(0, 15 - Math.abs(retracement - 15));

    // Slope scoring (prefer slight downward slope)
    const optimalSlope = -0.02;
    confidence += Math.max(0, 10 - Math.abs(slope - optimalSlope) * 200);

    // Low volatility bonus
    confidence += Math.max(0, 15 - volatility * 100);

    // Volume decrease confirmation
    if (volumeDecrease) confidence += 10;

    return Math.min(100, Math.max(0, confidence));
  }

  /**
   * Calculate trend slope using linear regression
   */
  calculateTrendSlope(data) {
    const n = data.length;
    if (n < 2) return 0;

    const prices = data.map(d => d.close);
    const x = Array.from({ length: n }, (_, i) => i);

    const sumX = x.reduce((a, b) => a + b, 0);
    const sumY = prices.reduce((a, b) => a + b, 0);
    const sumXY = x.reduce((sum, xi, i) => sum + xi * prices[i], 0);
    const sumXX = x.reduce((sum, xi) => sum + xi * xi, 0);

    const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    return slope / prices[0]; // Normalize by starting price
  }

  /**
   * Calculate price volatility (standard deviation)
   */
  calculateVolatility(data) {
    const prices = data.map(d => d.close);
    const mean = prices.reduce((a, b) => a + b, 0) / prices.length;
    const variance = prices.reduce((sum, price) => sum + Math.pow(price - mean, 2), 0) / prices.length;
    return Math.sqrt(variance) / mean; // Coefficient of variation
  }

  /**
   * Calculate average volume
   */
  calculateAverageVolume(data) {
    if (data.length === 0) return 0;
    return data.reduce((sum, d) => sum + d.volume, 0) / data.length;
  }

  /**
   * Get pattern by ID
   */
  getPattern(patternId) {
    return this.patterns.get(patternId);
  }

  /**
   * Get all patterns for a symbol
   */
  getPatternsBySymbol(symbol) {
    return Array.from(this.patterns.values()).filter(pattern => pattern.symbol === symbol);
  }

  /**
   * Clear old patterns (older than specified days)
   */
  clearOldPatterns(daysOld = 30) {
    const cutoffDate = new Date(Date.now() - daysOld * 24 * 60 * 60 * 1000);
    
    for (const [id, pattern] of this.patterns.entries()) {
      if (pattern.detectedAt < cutoffDate) {
        this.patterns.delete(id);
      }
    }
  }
}

module.exports = PatternRecognitionService;
