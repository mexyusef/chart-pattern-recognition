const Pattern = require('../../models/Pattern');
const logger = require('../../utils/logger');

/**
 * Head and Shoulders Pattern Detection
 * Bearish reversal pattern with three peaks, middle peak being highest
 */
class HeadAndShouldersPattern {
  constructor() {
    this.minDataPoints = 15;
    this.confidenceThreshold = 60;
  }

  /**
   * Detect Head and Shoulders patterns in market data
   */
  async detect(marketData, symbol, timeframe) {
    try {
      if (marketData.length < this.minDataPoints) {
        return [];
      }

      const patterns = [];
      const peaks = this.findPeaks(marketData);
      const valleys = this.findValleys(marketData);

      // Need at least 3 peaks and 2 valleys for head and shoulders
      if (peaks.length < 3 || valleys.length < 2) {
        return patterns;
      }

      // Look for head and shoulders formations
      for (let i = 0; i < peaks.length - 2; i++) {
        const leftShoulder = peaks[i];
        const head = peaks[i + 1];
        const rightShoulder = peaks[i + 2];

        // Find valleys between peaks
        const leftValley = valleys.find(v => v.index > leftShoulder.index && v.index < head.index);
        const rightValley = valleys.find(v => v.index > head.index && v.index < rightShoulder.index);

        if (!leftValley || !rightValley) continue;

        const analysis = this.analyzeHeadAndShoulders({
          leftShoulder,
          head,
          rightShoulder,
          leftValley,
          rightValley,
          marketData
        });

        if (analysis.confidence >= this.confidenceThreshold) {
          const pattern = new Pattern({
            type: 'head_and_shoulders',
            symbol,
            timeframe,
            startTime: marketData[leftShoulder.index].timestamp,
            endTime: marketData[rightShoulder.index].timestamp,
            confidence: analysis.confidence,
            keyPoints: [
              {
                timestamp: marketData[leftShoulder.index].timestamp,
                price: leftShoulder.price,
                type: 'left_shoulder',
                description: 'Left shoulder peak'
              },
              {
                timestamp: marketData[leftValley.index].timestamp,
                price: leftValley.price,
                type: 'left_valley',
                description: 'Left valley between shoulder and head'
              },
              {
                timestamp: marketData[head.index].timestamp,
                price: head.price,
                type: 'head',
                description: 'Head peak (highest point)'
              },
              {
                timestamp: marketData[rightValley.index].timestamp,
                price: rightValley.price,
                type: 'right_valley',
                description: 'Right valley between head and shoulder'
              },
              {
                timestamp: marketData[rightShoulder.index].timestamp,
                price: rightShoulder.price,
                type: 'right_shoulder',
                description: 'Right shoulder peak'
              }
            ],
            metadata: {
              headHeight: analysis.headHeight,
              shoulderSymmetry: analysis.shoulderSymmetry,
              necklineSlope: analysis.necklineSlope,
              volumeConfirmation: analysis.volumeConfirmation,
              priceTarget: analysis.priceTarget
            }
          });

          patterns.push(pattern);
        }
      }

      return patterns;
    } catch (error) {
      logger.error('Error in Head and Shoulders detection:', error);
      return [];
    }
  }

  /**
   * Find peaks in market data
   */
  findPeaks(marketData, minProminence = 0.02) {
    const peaks = [];
    
    for (let i = 2; i < marketData.length - 2; i++) {
      const current = marketData[i];
      const prev2 = marketData[i - 2];
      const prev1 = marketData[i - 1];
      const next1 = marketData[i + 1];
      const next2 = marketData[i + 2];

      // Check if current point is higher than surrounding points
      if (current.high > prev2.high && 
          current.high > prev1.high && 
          current.high > next1.high && 
          current.high > next2.high) {
        
        // Calculate prominence
        const leftMin = Math.min(prev2.low, prev1.low);
        const rightMin = Math.min(next1.low, next2.low);
        const prominence = (current.high - Math.max(leftMin, rightMin)) / current.high;

        if (prominence >= minProminence) {
          peaks.push({
            index: i,
            price: current.high,
            prominence
          });
        }
      }
    }

    return peaks;
  }

  /**
   * Find valleys in market data
   */
  findValleys(marketData, minProminence = 0.02) {
    const valleys = [];
    
    for (let i = 2; i < marketData.length - 2; i++) {
      const current = marketData[i];
      const prev2 = marketData[i - 2];
      const prev1 = marketData[i - 1];
      const next1 = marketData[i + 1];
      const next2 = marketData[i + 2];

      // Check if current point is lower than surrounding points
      if (current.low < prev2.low && 
          current.low < prev1.low && 
          current.low < next1.low && 
          current.low < next2.low) {
        
        // Calculate prominence
        const leftMax = Math.max(prev2.high, prev1.high);
        const rightMax = Math.max(next1.high, next2.high);
        const prominence = (Math.min(leftMax, rightMax) - current.low) / current.low;

        if (prominence >= minProminence) {
          valleys.push({
            index: i,
            price: current.low,
            prominence
          });
        }
      }
    }

    return valleys;
  }

  /**
   * Analyze Head and Shoulders formation
   */
  analyzeHeadAndShoulders(formation) {
    const { leftShoulder, head, rightShoulder, leftValley, rightValley, marketData } = formation;
    
    let confidence = 0;
    const factors = [];

    // 1. Head should be significantly higher than shoulders (20+ points)
    const headHeight = head.price - Math.max(leftShoulder.price, rightShoulder.price);
    const headHeightRatio = headHeight / head.price;
    
    if (headHeightRatio >= 0.05) { // 5% higher
      confidence += 25;
      factors.push('Strong head prominence');
    } else if (headHeightRatio >= 0.03) { // 3% higher
      confidence += 15;
      factors.push('Moderate head prominence');
    }

    // 2. Shoulder symmetry (15+ points)
    const shoulderDiff = Math.abs(leftShoulder.price - rightShoulder.price);
    const shoulderSymmetry = 1 - (shoulderDiff / Math.max(leftShoulder.price, rightShoulder.price));
    
    if (shoulderSymmetry >= 0.95) { // Within 5%
      confidence += 20;
      factors.push('Excellent shoulder symmetry');
    } else if (shoulderSymmetry >= 0.90) { // Within 10%
      confidence += 15;
      factors.push('Good shoulder symmetry');
    } else if (shoulderSymmetry >= 0.85) { // Within 15%
      confidence += 10;
      factors.push('Acceptable shoulder symmetry');
    }

    // 3. Neckline analysis (15+ points)
    const necklineSlope = Math.abs(rightValley.price - leftValley.price) / leftValley.price;
    
    if (necklineSlope <= 0.02) { // Nearly horizontal
      confidence += 20;
      factors.push('Strong horizontal neckline');
    } else if (necklineSlope <= 0.05) { // Slight slope
      confidence += 15;
      factors.push('Good neckline formation');
    } else if (necklineSlope <= 0.08) { // Moderate slope
      confidence += 10;
      factors.push('Acceptable neckline slope');
    }

    // 4. Volume confirmation (15+ points)
    const volumeConfirmation = this.analyzeVolumePattern(formation, marketData);
    confidence += volumeConfirmation.score;
    if (volumeConfirmation.score > 0) {
      factors.push(volumeConfirmation.description);
    }

    // 5. Time symmetry (10+ points)
    const leftDuration = head.index - leftShoulder.index;
    const rightDuration = rightShoulder.index - head.index;
    const timeSymmetry = 1 - Math.abs(leftDuration - rightDuration) / Math.max(leftDuration, rightDuration);
    
    if (timeSymmetry >= 0.8) {
      confidence += 15;
      factors.push('Good time symmetry');
    } else if (timeSymmetry >= 0.6) {
      confidence += 10;
      factors.push('Acceptable time symmetry');
    }

    // Calculate price target (neckline break target)
    const necklinePrice = (leftValley.price + rightValley.price) / 2;
    const priceTarget = necklinePrice - headHeight;

    return {
      confidence: Math.min(confidence, 100),
      factors,
      headHeight,
      shoulderSymmetry,
      necklineSlope,
      volumeConfirmation,
      priceTarget
    };
  }

  /**
   * Analyze volume pattern for confirmation
   */
  analyzeVolumePattern(formation, marketData) {
    const { leftShoulder, head, rightShoulder } = formation;
    
    try {
      const leftShoulderVolume = marketData[leftShoulder.index].volume;
      const headVolume = marketData[head.index].volume;
      const rightShoulderVolume = marketData[rightShoulder.index].volume;

      // Ideal pattern: decreasing volume from left shoulder to right shoulder
      if (headVolume < leftShoulderVolume && rightShoulderVolume < headVolume) {
        return {
          score: 15,
          description: 'Excellent volume confirmation (decreasing pattern)'
        };
      } else if (rightShoulderVolume < leftShoulderVolume) {
        return {
          score: 10,
          description: 'Good volume confirmation (right shoulder lower)'
        };
      } else if (headVolume > leftShoulderVolume && headVolume > rightShoulderVolume) {
        return {
          score: 8,
          description: 'Moderate volume confirmation (head volume highest)'
        };
      }

      return {
        score: 0,
        description: 'No volume confirmation'
      };
    } catch (error) {
      return {
        score: 0,
        description: 'Volume analysis failed'
      };
    }
  }
}

module.exports = HeadAndShouldersPattern;
