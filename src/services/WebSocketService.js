const WebSocket = require('ws');
const logger = require('../utils/logger');
const PatternRecognitionService = require('./PatternRecognitionService');

/**
 * WebSocket Service for real-time pattern detection and alerts
 */
class WebSocketService {
  constructor(wss) {
    this.wss = wss;
    this.clients = new Map(); // Store client connections with metadata
    this.patternService = new PatternRecognitionService();
    this.dataBuffers = new Map(); // Store market data buffers for each symbol
    this.maxBufferSize = 100; // Maximum data points to keep in buffer
    
    this.setupWebSocketServer();
  }

  /**
   * Setup WebSocket server event handlers
   */
  setupWebSocketServer() {
    this.wss.on('connection', (ws, req) => {
      const clientId = this.generateClientId();
      
      // Initialize client metadata
      this.clients.set(clientId, {
        ws,
        subscriptions: new Set(),
        lastActivity: new Date(),
        ip: req.socket.remoteAddress
      });

      logger.info(`WebSocket client connected: ${clientId} from ${req.socket.remoteAddress}`);

      // Setup client event handlers
      this.setupClientHandlers(ws, clientId);

      // Send welcome message
      this.sendMessage(ws, {
        type: 'welcome',
        clientId,
        timestamp: new Date().toISOString(),
        message: 'Connected to Chart Pattern Recognition WebSocket'
      });
    });

    // Cleanup disconnected clients periodically
    setInterval(() => this.cleanupClients(), 30000); // Every 30 seconds
  }

  /**
   * Setup individual client event handlers
   */
  setupClientHandlers(ws, clientId) {
    ws.on('message', async (data) => {
      try {
        const message = JSON.parse(data.toString());
        await this.handleClientMessage(clientId, message);
        
        // Update last activity
        const client = this.clients.get(clientId);
        if (client) {
          client.lastActivity = new Date();
        }
      } catch (error) {
        logger.error(`Error handling message from client ${clientId}:`, error);
        this.sendError(ws, 'Invalid message format');
      }
    });

    ws.on('close', () => {
      logger.info(`WebSocket client disconnected: ${clientId}`);
      this.clients.delete(clientId);
    });

    ws.on('error', (error) => {
      logger.error(`WebSocket error for client ${clientId}:`, error);
      this.clients.delete(clientId);
    });

    // Send ping every 30 seconds to keep connection alive
    const pingInterval = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.ping();
      } else {
        clearInterval(pingInterval);
      }
    }, 30000);
  }

  /**
   * Handle incoming client messages
   */
  async handleClientMessage(clientId, message) {
    const client = this.clients.get(clientId);
    if (!client) return;

    const { ws } = client;

    switch (message.type) {
      case 'subscribe':
        await this.handleSubscribe(clientId, message);
        break;

      case 'unsubscribe':
        await this.handleUnsubscribe(clientId, message);
        break;

      case 'market_data':
        await this.handleMarketData(clientId, message);
        break;

      case 'get_patterns':
        await this.handleGetPatterns(clientId, message);
        break;

      case 'ping':
        this.sendMessage(ws, { type: 'pong', timestamp: new Date().toISOString() });
        break;

      default:
        this.sendError(ws, `Unknown message type: ${message.type}`);
    }
  }

  /**
   * Handle subscription to symbol patterns
   */
  async handleSubscribe(clientId, message) {
    const client = this.clients.get(clientId);
    if (!client) return;

    const { symbol, timeframe } = message;
    if (!symbol || !timeframe) {
      this.sendError(client.ws, 'Symbol and timeframe are required for subscription');
      return;
    }

    const subscriptionKey = `${symbol}:${timeframe}`;
    client.subscriptions.add(subscriptionKey);

    this.sendMessage(client.ws, {
      type: 'subscribed',
      symbol,
      timeframe,
      timestamp: new Date().toISOString()
    });

    logger.info(`Client ${clientId} subscribed to ${subscriptionKey}`);
  }

  /**
   * Handle unsubscription from symbol patterns
   */
  async handleUnsubscribe(clientId, message) {
    const client = this.clients.get(clientId);
    if (!client) return;

    const { symbol, timeframe } = message;
    const subscriptionKey = `${symbol}:${timeframe}`;
    
    client.subscriptions.delete(subscriptionKey);

    this.sendMessage(client.ws, {
      type: 'unsubscribed',
      symbol,
      timeframe,
      timestamp: new Date().toISOString()
    });

    logger.info(`Client ${clientId} unsubscribed from ${subscriptionKey}`);
  }

  /**
   * Handle incoming market data for real-time analysis
   */
  async handleMarketData(clientId, message) {
    try {
      const { symbol, timeframe, data } = message;
      
      if (!symbol || !timeframe || !data) {
        const client = this.clients.get(clientId);
        if (client) {
          this.sendError(client.ws, 'Symbol, timeframe, and data are required');
        }
        return;
      }

      // Add to data buffer
      const bufferKey = `${symbol}:${timeframe}`;
      if (!this.dataBuffers.has(bufferKey)) {
        this.dataBuffers.set(bufferKey, []);
      }

      const buffer = this.dataBuffers.get(bufferKey);
      buffer.push(data);

      // Maintain buffer size
      if (buffer.length > this.maxBufferSize) {
        buffer.shift();
      }

      // Perform pattern detection if we have enough data
      if (buffer.length >= 20) {
        const patterns = await this.patternService.detectPatterns(buffer, symbol, timeframe);
        
        if (patterns.length > 0) {
          // Broadcast new patterns to subscribed clients
          this.broadcastPatterns(symbol, timeframe, patterns);
        }
      }

    } catch (error) {
      logger.error('Error processing market data:', error);
      const client = this.clients.get(clientId);
      if (client) {
        this.sendError(client.ws, 'Error processing market data');
      }
    }
  }

  /**
   * Handle request for historical patterns
   */
  async handleGetPatterns(clientId, message) {
    const client = this.clients.get(clientId);
    if (!client) return;

    const { symbol } = message;
    
    try {
      const patterns = symbol 
        ? this.patternService.getPatternsBySymbol(symbol)
        : Array.from(this.patternService.patterns.values());

      this.sendMessage(client.ws, {
        type: 'patterns_response',
        patterns: patterns.map(p => p.getSummary()),
        symbol,
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      logger.error('Error getting patterns:', error);
      this.sendError(client.ws, 'Error retrieving patterns');
    }
  }

  /**
   * Broadcast detected patterns to subscribed clients
   */
  broadcastPatterns(symbol, timeframe, patterns) {
    const subscriptionKey = `${symbol}:${timeframe}`;
    
    this.clients.forEach((client, clientId) => {
      if (client.subscriptions.has(subscriptionKey) && client.ws.readyState === WebSocket.OPEN) {
        this.sendMessage(client.ws, {
          type: 'pattern_detected',
          symbol,
          timeframe,
          patterns: patterns.map(p => p.getSummary()),
          timestamp: new Date().toISOString()
        });
      }
    });

    logger.info(`Broadcasted ${patterns.length} patterns for ${subscriptionKey} to ${this.getSubscriberCount(subscriptionKey)} clients`);
  }

  /**
   * Send message to WebSocket client
   */
  sendMessage(ws, message) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message));
    }
  }

  /**
   * Send error message to WebSocket client
   */
  sendError(ws, errorMessage) {
    this.sendMessage(ws, {
      type: 'error',
      message: errorMessage,
      timestamp: new Date().toISOString()
    });
  }

  /**
   * Generate unique client ID
   */
  generateClientId() {
    return `client_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Get number of subscribers for a symbol:timeframe
   */
  getSubscriberCount(subscriptionKey) {
    let count = 0;
    this.clients.forEach(client => {
      if (client.subscriptions.has(subscriptionKey)) {
        count++;
      }
    });
    return count;
  }

  /**
   * Cleanup inactive clients
   */
  cleanupClients() {
    const now = new Date();
    const timeout = 5 * 60 * 1000; // 5 minutes

    this.clients.forEach((client, clientId) => {
      if (now - client.lastActivity > timeout || client.ws.readyState !== WebSocket.OPEN) {
        logger.info(`Cleaning up inactive client: ${clientId}`);
        this.clients.delete(clientId);
      }
    });
  }

  /**
   * Get service statistics
   */
  getStats() {
    return {
      connectedClients: this.clients.size,
      totalSubscriptions: Array.from(this.clients.values()).reduce((sum, client) => sum + client.subscriptions.size, 0),
      dataBuffers: this.dataBuffers.size,
      detectedPatterns: this.patternService.patterns.size
    };
  }
}

module.exports = WebSocketService;
