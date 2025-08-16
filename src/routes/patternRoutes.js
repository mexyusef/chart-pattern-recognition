const express = require('express');
const PatternController = require('../controllers/PatternController');
const { validateRequest } = require('../middleware/validation');
const { rateLimiter } = require('../middleware/rateLimiter');

const router = express.Router();
const patternController = new PatternController();

/**
 * Pattern Detection Routes
 */

// Detect patterns in market data
router.post('/patterns/detect', 
  rateLimiter.patternDetection,
  validateRequest.detectPatterns,
  (req, res, next) => patternController.detectPatterns(req, res, next)
);

// Get supported pattern types (must come before :patternId route)
router.get('/patterns/types',
  rateLimiter.general,
  (req, res, next) => patternController.getPatternTypes(req, res, next)
);

// Get pattern statistics (must come before :patternId route)
router.get('/patterns/stats',
  rateLimiter.general,
  validateRequest.getPatternStats,
  (req, res, next) => patternController.getPatternStats(req, res, next)
);

// Get pattern history for a symbol
router.get('/patterns/history/:symbol',
  rateLimiter.general,
  validateRequest.getPatternHistory,
  (req, res, next) => patternController.getPatternHistory(req, res, next)
);

// Get detailed pattern information (must come after specific routes)
router.get('/patterns/:patternId',
  rateLimiter.general,
  validateRequest.getPatternDetails,
  (req, res, next) => patternController.getPatternDetails(req, res, next)
);

module.exports = router;
