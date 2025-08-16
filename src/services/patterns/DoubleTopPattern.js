const Pattern = require('../../models/Pattern');
const logger = require('../../utils/logger');

/**
 * Double Top Pattern Detection
 * Bearish reversal pattern with two peaks at similar levels
 */
class DoubleTopPattern {
  constructor() {
    this.minDataPoints = 12;
    this.confidenceThreshold = 60;
  }

  /**
   * Detect Double Top patterns in market data
   */
  async detect(marketData, symbol, timeframe) {
    try {
      if (marketData.length < this.minDataPoints) {
        return [];
      }

      const patterns = [];
      const peaks = this.findPeaks(marketData);

      // Need at least 2 peaks for double top
      if (peaks.length < 2) {
        return patterns;
      }

      // Look for double top formations
      for (let i = 0; i < peaks.length - 1; i++) {
        for (let j = i + 1; j < peaks.length; j++) {
          const firstPeak = peaks[i];
          const secondPeak = peaks[j];

          // Find valley between peaks
          const valley = this.findValleyBetweenPeaks(marketData, firstPeak.index, secondPeak.index);
          
          if (!valley) continue;

          const analysis = this.analyzeDoubleTop({
            firstPeak,
            secondPeak,
            valley,
            marketData
          });

          if (analysis.confidence >= this.confidenceThreshold) {
            const pattern = new Pattern({
              type: 'double_top',
              symbol,
              timeframe,
              startTime: marketData[firstPeak.index].timestamp,
              endTime: marketData[secondPeak.index].timestamp,
              confidence: analysis.confidence,
              keyPoints: [
                {
                  timestamp: marketData[firstPeak.index].timestamp,
                  price: firstPeak.price,
                  type: 'first_peak',
                  description: 'First peak of double top'
                },
                {
                  timestamp: marketData[valley.index].timestamp,
                  price: valley.price,
                  type: 'valley',
                  description: 'Valley between peaks'
                },
                {
                  timestamp: marketData[secondPeak.index].timestamp,
                  price: secondPeak.price,
                  type: 'second_peak',
                  description: 'Second peak of double top'
                }
              ],
              metadata: {
                peakSymmetry: analysis.peakSymmetry,
                valleyDepth: analysis.valleyDepth,
                timeBetweenPeaks: analysis.timeBetweenPeaks,
                volumeConfirmation: analysis.volumeConfirmation,
                priceTarget: analysis.priceTarget,
                supportLevel: valley.price
              }
            });

            patterns.push(pattern);
          }
        }
      }

      return patterns;
    } catch (error) {
      logger.error('Error in Double Top detection:', error);
      return [];
    }
  }

  /**
   * Find peaks in market data
   */
  findPeaks(marketData, minProminence = 0.03) {
    const peaks = [];
    
    for (let i = 3; i < marketData.length - 3; i++) {
      const current = marketData[i];
      const window = marketData.slice(i - 3, i + 4);
      
      // Check if current point is the highest in the window
      const isHighest = window.every((point, idx) => 
        idx === 3 || point.high <= current.high
      );

      if (isHighest) {
        // Calculate prominence
        const leftMin = Math.min(...marketData.slice(Math.max(0, i - 5), i).map(d => d.low));
        const rightMin = Math.min(...marketData.slice(i + 1, Math.min(marketData.length, i + 6)).map(d => d.low));
        const prominence = (current.high - Math.max(leftMin, rightMin)) / current.high;

        if (prominence >= minProminence) {
          peaks.push({
            index: i,
            price: current.high,
            prominence,
            timestamp: current.timestamp
          });
        }
      }
    }

    return peaks;
  }

  /**
   * Find valley between two peaks
   */
  findValleyBetweenPeaks(marketData, startIndex, endIndex) {
    let minPrice = Infinity;
    let valleyIndex = -1;

    for (let i = startIndex + 1; i < endIndex; i++) {
      if (marketData[i].low < minPrice) {
        minPrice = marketData[i].low;
        valleyIndex = i;
      }
    }

    if (valleyIndex === -1) return null;

    return {
      index: valleyIndex,
      price: minPrice,
      timestamp: marketData[valleyIndex].timestamp
    };
  }

  /**
   * Analyze Double Top formation
   */
  analyzeDoubleTop(formation) {
    const { firstPeak, secondPeak, valley, marketData } = formation;
    
    let confidence = 0;
    const factors = [];

    // 1. Peak symmetry - peaks should be at similar levels (25+ points)
    const peakDiff = Math.abs(firstPeak.price - secondPeak.price);
    const avgPeakPrice = (firstPeak.price + secondPeak.price) / 2;
    const peakSymmetry = 1 - (peakDiff / avgPeakPrice);
    
    if (peakSymmetry >= 0.98) { // Within 2%
      confidence += 30;
      factors.push('Excellent peak symmetry');
    } else if (peakSymmetry >= 0.95) { // Within 5%
      confidence += 25;
      factors.push('Very good peak symmetry');
    } else if (peakSymmetry >= 0.92) { // Within 8%
      confidence += 20;
      factors.push('Good peak symmetry');
    } else if (peakSymmetry >= 0.88) { // Within 12%
      confidence += 15;
      factors.push('Acceptable peak symmetry');
    }

    // 2. Valley depth - should be significant (20+ points)
    const valleyDepth = (avgPeakPrice - valley.price) / avgPeakPrice;
    
    if (valleyDepth >= 0.15) { // 15% or more
      confidence += 25;
      factors.push('Deep valley confirmation');
    } else if (valleyDepth >= 0.10) { // 10-15%
      confidence += 20;
      factors.push('Good valley depth');
    } else if (valleyDepth >= 0.05) { // 5-10%
      confidence += 15;
      factors.push('Moderate valley depth');
    } else if (valleyDepth >= 0.03) { // 3-5%
      confidence += 10;
      factors.push('Shallow valley');
    }

    // 3. Time between peaks - should be reasonable (10+ points)
    const timeBetweenPeaks = secondPeak.index - firstPeak.index;
    
    if (timeBetweenPeaks >= 10 && timeBetweenPeaks <= 50) {
      confidence += 15;
      factors.push('Good time spacing between peaks');
    } else if (timeBetweenPeaks >= 5 && timeBetweenPeaks <= 80) {
      confidence += 10;
      factors.push('Acceptable time spacing');
    }

    // 4. Volume confirmation (15+ points)
    const volumeConfirmation = this.analyzeVolumePattern(formation, marketData);
    confidence += volumeConfirmation.score;
    if (volumeConfirmation.score > 0) {
      factors.push(volumeConfirmation.description);
    }

    // 5. Trend context - should occur after uptrend (10+ points)
    const trendConfirmation = this.analyzeTrendContext(formation, marketData);
    confidence += trendConfirmation.score;
    if (trendConfirmation.score > 0) {
      factors.push(trendConfirmation.description);
    }

    // Calculate price target
    const priceTarget = valley.price - valleyDepth * avgPeakPrice;

    return {
      confidence: Math.min(confidence, 100),
      factors,
      peakSymmetry,
      valleyDepth,
      timeBetweenPeaks,
      volumeConfirmation,
      priceTarget
    };
  }

  /**
   * Analyze volume pattern for confirmation
   */
  analyzeVolumePattern(formation, marketData) {
    const { firstPeak, secondPeak, valley } = formation;
    
    try {
      const firstPeakVolume = marketData[firstPeak.index].volume;
      const secondPeakVolume = marketData[secondPeak.index].volume;
      const valleyVolume = marketData[valley.index].volume;

      // Ideal pattern: first peak higher volume, second peak lower volume
      if (firstPeakVolume > secondPeakVolume && secondPeakVolume > valleyVolume) {
        return {
          score: 15,
          description: 'Excellent volume confirmation (decreasing pattern)'
        };
      } else if (firstPeakVolume > secondPeakVolume) {
        return {
          score: 12,
          description: 'Good volume confirmation (second peak lower)'
        };
      } else if (secondPeakVolume < valleyVolume) {
        return {
          score: 8,
          description: 'Moderate volume confirmation'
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

  /**
   * Analyze trend context
   */
  analyzeTrendContext(formation, marketData) {
    const { firstPeak } = formation;
    
    try {
      // Look at trend before first peak
      const lookbackPeriod = Math.min(20, firstPeak.index);
      const startIndex = firstPeak.index - lookbackPeriod;
      
      if (startIndex < 0) {
        return { score: 0, description: 'Insufficient data for trend analysis' };
      }

      const startPrice = marketData[startIndex].close;
      const peakPrice = firstPeak.price;
      const trendGain = (peakPrice - startPrice) / startPrice;

      if (trendGain >= 0.20) { // 20% or more uptrend
        return {
          score: 15,
          description: 'Strong uptrend before pattern'
        };
      } else if (trendGain >= 0.10) { // 10-20% uptrend
        return {
          score: 12,
          description: 'Good uptrend before pattern'
        };
      } else if (trendGain >= 0.05) { // 5-10% uptrend
        return {
          score: 8,
          description: 'Moderate uptrend before pattern'
        };
      }

      return {
        score: 0,
        description: 'No clear uptrend before pattern'
      };
    } catch (error) {
      return {
        score: 0,
        description: 'Trend analysis failed'
      };
    }
  }
}

module.exports = DoubleTopPattern;
