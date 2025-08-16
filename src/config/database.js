const { Sequelize } = require('sequelize');
const logger = require('../utils/logger');

/**
 * Database Configuration and Connection
 */
class Database {
  constructor() {
    this.sequelize = null;
    this.isConnected = false;
  }

  /**
   * Initialize database connection
   */
  async initialize() {
    try {
      const config = {
        host: process.env.DB_HOST || 'localhost',
        port: process.env.DB_PORT || 5432,
        database: process.env.DB_NAME || 'chart_patterns',
        username: process.env.DB_USER || 'chart_user',
        password: process.env.DB_PASSWORD || 'chart_password',
        dialect: 'postgres',
        logging: process.env.NODE_ENV === 'development' ? (msg) => logger.debug(msg) : false,
        pool: {
          max: 20,
          min: 0,
          acquire: 30000,
          idle: 10000
        },
        define: {
          timestamps: true,
          underscored: true,
          freezeTableName: true
        },
        dialectOptions: {
          ssl: process.env.NODE_ENV === 'production' ? {
            require: true,
            rejectUnauthorized: false
          } : false
        }
      };

      this.sequelize = new Sequelize(config);

      // Test connection
      await this.sequelize.authenticate();
      this.isConnected = true;
      
      logger.info('Database connection established successfully');
      
      // Sync models in development
      if (process.env.NODE_ENV === 'development') {
        await this.sequelize.sync({ alter: true });
        logger.info('Database models synchronized');
      }

      return this.sequelize;
    } catch (error) {
      logger.error('Unable to connect to database:', error);
      throw error;
    }
  }

  /**
   * Get database instance
   */
  getInstance() {
    if (!this.sequelize) {
      throw new Error('Database not initialized. Call initialize() first.');
    }
    return this.sequelize;
  }

  /**
   * Close database connection
   */
  async close() {
    if (this.sequelize) {
      await this.sequelize.close();
      this.isConnected = false;
      logger.info('Database connection closed');
    }
  }

  /**
   * Check if database is connected
   */
  isHealthy() {
    return this.isConnected;
  }

  /**
   * Execute raw query
   */
  async query(sql, options = {}) {
    if (!this.sequelize) {
      throw new Error('Database not initialized');
    }
    return await this.sequelize.query(sql, options);
  }

  /**
   * Start transaction
   */
  async transaction(callback) {
    if (!this.sequelize) {
      throw new Error('Database not initialized');
    }
    return await this.sequelize.transaction(callback);
  }
}

// Export singleton instance
const database = new Database();
module.exports = database;
