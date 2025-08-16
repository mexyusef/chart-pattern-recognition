# Chart Pattern Recognition System

[![Node.js Version](https://img.shields.io/badge/node-%3E%3D16.0.0-brightgreen.svg)](https://nodejs.org/)
[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Docker](https://img.shields.io/badge/docker-ready-blue.svg)](Dockerfile)

A Chart Pattern Recognition System built with Node.js to identify technical patterns in financial market data.

This system provides real-time pattern detection, WebSocket streaming, and comprehensive API endpoints for financial applications.

## Features

### Core Functionality
- **Real-time Pattern Detection**: Automated recognition of chart patterns including:
  - Double Top/Bottom patterns
  - Head and Shoulders patterns
  - Triangle patterns (Ascending, Descending, Symmetrical)
  - Support and Resistance levels
- **Machine Learning Integration**: TensorFlow.js-powered pattern validation
- **WebSocket Real-time Streaming**: Live pattern updates and market data streaming
- **RESTful API**: Comprehensive endpoints for pattern analysis and data retrieval
- **Multi-timeframe Analysis**: Support for various timeframes (1m, 5m, 15m, 1h, 4h, 1d)

### Technical Features
- **High Performance**: Optimized algorithms for real-time processing
- **Scalable Architecture**: Docker containerization with microservices approach
- **Database Support**: PostgreSQL for persistent storage, Redis for caching
- **Security**: JWT authentication, rate limiting, input validation
- **Monitoring**: Prometheus metrics, Grafana dashboards
- **Comprehensive Testing**: Unit, integration, and performance tests

## Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Client Apps   │    │   Web Frontend  │    │  Mobile Apps    │
└─────────┬───────┘    └─────────┬───────┘    └─────────┬───────┘
          │                      │                      │
          └──────────────────────┼──────────────────────┘
                                 │
                    ┌─────────────┴─────────────┐
                    │     Load Balancer         │
                    │       (Nginx)             │
                    └─────────────┬─────────────┘
                                  │
                    ┌─────────────┴─────────────┐
                    │   Chart Pattern API       │
                    │    (Node.js/Express)      │
                    └─────────────┬─────────────┘
                                  │
          ┌───────────────────────┼───────────────────────┐
          │                       │                       │
┌─────────┴─────────┐   ┌─────────┴─────────┐   ┌─────────┴─────────┐
│   PostgreSQL      │   │      Redis        │   │   WebSocket       │
│   (Patterns DB)   │   │     (Cache)       │   │   (Real-time)     │
└───────────────────┘   └───────────────────┘   └───────────────────┘
```

## Quick Start

### Prerequisites

- **Node.js**: >= 16.0.0
- **Docker & Docker Compose**: Latest version
- **PostgreSQL**: 15+ (if running locally)
- **Redis**: 7+ (if running locally)

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/mexyusef/chart-pattern-recognition.git
   cd chart-pattern-recognition
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Environment setup**
   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   ```

4. **Start with Docker Compose (Recommended)**
   ```bash
   docker-compose up -d
   ```

5. **Or run locally**
   ```bash
   # Start PostgreSQL and Redis (if not using Docker)
   # Run database migrations
   npm run migrate
   
   # Start development server
   npm run dev
   ```

### Verification

Check if the system is running:
```bash
curl http://localhost:3000/health
```

Expected response:
```json
{
  "status": "healthy",
  "timestamp": "2024-01-15T12:00:00.000Z",
  "uptime": 123.456,
  "version": "1.0.0"
}
```

## API Documentation

### Authentication

Most endpoints require JWT authentication:

```bash
# Login to get JWT token
POST /api/auth/login
{
  "email": "user@example.com",
  "password": "password"
}

# Use token in subsequent requests
Authorization: Bearer <your-jwt-token>
```

### Pattern Detection Endpoints

#### Analyze Chart Data
```bash
POST /api/patterns/analyze
Content-Type: application/json
Authorization: Bearer <token>

{
  "symbol": "AAPL",
  "timeframe": "1h",
  "data": [
    {
      "timestamp": "2024-01-01T00:00:00Z",
      "open": 150.00,
      "high": 152.00,
      "low": 149.00,
      "close": 151.00,
      "volume": 1000000
    }
  ]
}
```

#### Get Historical Patterns
```bash
GET /api/patterns/history?symbol=AAPL&timeframe=1h&limit=100
Authorization: Bearer <token>
```

#### WebSocket Connection
```javascript
const ws = new WebSocket('ws://localhost:3000');

ws.on('open', () => {
  // Subscribe to pattern updates
  ws.send(JSON.stringify({
    type: 'subscribe',
    channel: 'patterns',
    symbols: ['AAPL', 'GOOGL']
  }));
});

ws.on('message', (data) => {
  const message = JSON.parse(data);
  console.log('Pattern update:', message);
});
```

## Testing

### Run All Tests
```bash
npm test
```

### Test Suites
```bash
# Unit tests
npm run test:unit

# Integration tests
npm run test:integration

# End-to-end tests
npm run test:e2e

# Performance tests
npm run test:performance

# Coverage report
npm run test:coverage
```

### Test Structure
```
tests/
├── unit/           # Unit tests for individual components
├── integration/    # API endpoint tests
├── e2e/           # End-to-end workflow tests
├── performance/   # Load and stress tests
└── setup.js       # Test configuration
```

## Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | Server port | `3000` |
| `NODE_ENV` | Environment | `development` |
| `DB_HOST` | PostgreSQL host | `localhost` |
| `DB_PORT` | PostgreSQL port | `5432` |
| `DB_NAME` | Database name | `chart_patterns` |
| `DB_USER` | Database user | `chart_user` |
| `DB_PASSWORD` | Database password | `chart_password` |
| `REDIS_HOST` | Redis host | `localhost` |
| `REDIS_PORT` | Redis port | `6379` |
| `JWT_SECRET` | JWT signing secret | Required |
| `CORS_ORIGIN` | CORS allowed origins | `*` |
| `LOG_LEVEL` | Logging level | `info` |

### Pattern Detection Settings

| Variable | Description | Default |
|----------|-------------|---------|
| `MIN_DATA_POINTS` | Minimum data points for analysis | `20` |
| `PATTERN_CONFIDENCE_THRESHOLD` | Minimum confidence score | `60` |
| `MAX_BUFFER_SIZE` | Maximum data buffer size | `1000` |

## Monitoring

The system includes comprehensive monitoring capabilities:

### Metrics
- **Prometheus**: Metrics collection at `:9090`
- **Grafana**: Dashboards at `:3001` (admin/admin)

### Key Metrics
- Request rates and response times
- Pattern detection accuracy
- WebSocket connection counts
- Database performance
- Memory and CPU usage

### Logs
- **Winston**: Structured logging
- **Morgan**: HTTP request logging
- **Files**: `logs/app.log`, `logs/error.log`

## 🏃‍♂️ Development

### Development Scripts
```bash
# Start development server with hot reload
npm run dev

# Lint code
npm run lint
npm run lint:fix

# Generate documentation
npm run docs:generate

# Security audit
npm run security:audit
```

### Database Operations
```bash
# Run migrations
npm run migrate

# Rollback migrations
npm run migrate:undo

# Seed database
npm run seed
```

### Docker Development
```bash
# Build image
npm run docker:build

# Start containers
npm run docker:run

# Stop containers
npm run docker:stop
```

## Project Structure

```
chart-pattern-recognition/
├── src/
│   ├── controllers/       # API controllers
│   ├── middleware/        # Express middleware
│   ├── models/            # Database models
│   ├── routes/            # API routes
│   ├── services/          # Business logic
│   │   └── patterns/      # Pattern detection algorithms
│   ├── utils/             # Utility functions
│   └── server.js          # Application entry point
├── tests/                 # Test suites
├── docs/                  # Documentation
├── database/              # Database migrations and seeds
├── nginx/                 # Nginx configuration
├── monitoring/            # Prometheus/Grafana configs
├── examples/              # Usage examples
├── docker-compose.yml     # Docker services
├── Dockerfile             # Container definition
└── package.json           # Dependencies and scripts
```

## Supported Patterns

### Reversal Patterns
- **Double Top/Bottom**: Identifies potential trend reversal points
- **Head and Shoulders**: Classic reversal pattern recognition
- **Triple Top/Bottom**: Extended reversal pattern detection

### Continuation Patterns
- **Triangle Patterns**: Ascending, Descending, Symmetrical triangles
- **Flag and Pennant**: Short-term continuation patterns
- **Rectangle**: Horizontal consolidation patterns

### Support and Resistance
- **Dynamic Levels**: Automatically calculated support/resistance
- **Fibonacci Levels**: Key retracement and extension levels
- **Pivot Points**: Daily, weekly, monthly pivots

## Contributing

We welcome contributions! Please see [CONTRIBUTING.md](CONTRIBUTING.md) for details.

### Development Workflow
1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Make your changes
4. Add tests for your changes
5. Ensure all tests pass (`npm test`)
6. Commit your changes (`git commit -m 'feat: add amazing feature'`)
7. Push to the branch (`git push origin feature/amazing-feature`)
8. Open a Pull Request

### Code Style
- **ESLint**: Enforce coding standards
- **Prettier**: Code formatting
- **JSDoc**: Document functions and classes
- **Conventional Commits**: Standardized commit messages

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Support

### Documentation
- [API Documentation](docs/api.md)
- [Deployment Guide](docs/deployment.md)
- [Architecture Overview](docs/architecture.md)

### Community
- **Issues**: [GitHub Issues](https://github.com/mexyusef/chart-pattern-recognition/issues)
- **Discussions**: [GitHub Discussions](https://github.com/mexyusef/chart-pattern-recognition/discussions)

### Professional Support
For enterprise support and custom implementations, please contact the maintainers.

---

## Roadmap

### Version 2.0
- [ ] Advanced ML models for pattern prediction
- [ ] Multi-asset correlation analysis
- [ ] Real-time market data integration
- [ ] Mobile application
- [ ] Cloud deployment templates
- [ ] Options and derivatives pattern recognition
- [ ] Sentiment analysis integration
- [ ] Advanced backtesting framework
- [ ] Custom pattern builder
