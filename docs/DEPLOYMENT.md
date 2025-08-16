# Deployment Guide

This guide covers deploying the Chart Pattern Recognition System in various environments.

## Prerequisites

- Node.js 16.0.0 or higher
- npm or yarn package manager
- Git (for cloning repository)
- Process manager (PM2 recommended for production)

## Environment Setup

### Development Environment

```bash
# Clone repository
git clone <repository-url>
cd chart-pattern-recognition

# Install dependencies
npm install

# Copy environment file
cp .env.example .env

# Start development server
npm run dev
```

### Production Environment

```bash
# Install dependencies (production only)
npm ci --production

# Set environment variables
export NODE_ENV=production
export PORT=3000
export LOG_LEVEL=error

# Start server
npm start
```

## Environment Variables

Create a `.env` file with the following variables:

```bash
# Server Configuration
PORT=3000
NODE_ENV=production

# CORS Configuration
CORS_ORIGIN=https://yourdomain.com

# Logging Configuration
LOG_LEVEL=info

# Pattern Detection Configuration
MIN_DATA_POINTS=20
MAX_BUFFER_SIZE=100
PATTERN_CONFIDENCE_THRESHOLD=60

# Rate Limiting Configuration
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX_REQUESTS=100
PATTERN_DETECTION_RATE_LIMIT=20

# WebSocket Configuration
WS_PING_INTERVAL=30000
WS_CLIENT_TIMEOUT=300000
```

## Docker Deployment

### Dockerfile

```dockerfile
FROM node:16-alpine

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci --production && npm cache clean --force

# Copy source code
COPY . .

# Create non-root user
RUN addgroup -g 1001 -S nodejs
RUN adduser -S nodejs -u 1001

# Change ownership
RUN chown -R nodejs:nodejs /app
USER nodejs

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD curl -f http://localhost:3000/health || exit 1

# Start application
CMD ["npm", "start"]
```

### Docker Compose

```yaml
version: '3.8'

services:
  chart-pattern-api:
    build: .
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - PORT=3000
      - LOG_LEVEL=info
    volumes:
      - ./logs:/app/logs
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:3000/health"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 40s

  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf
      - ./ssl:/etc/nginx/ssl
    depends_on:
      - chart-pattern-api
    restart: unless-stopped
```

### Build and Run

```bash
# Build image
docker build -t chart-pattern-recognition .

# Run container
docker run -d \
  --name chart-pattern-api \
  -p 3000:3000 \
  -e NODE_ENV=production \
  chart-pattern-recognition

# Using Docker Compose
docker-compose up -d
```

## PM2 Deployment

### PM2 Configuration

Create `ecosystem.config.js`:

```javascript
module.exports = {
  apps: [{
    name: 'chart-pattern-api',
    script: 'src/server.js',
    instances: 'max',
    exec_mode: 'cluster',
    env: {
      NODE_ENV: 'development',
      PORT: 3000
    },
    env_production: {
      NODE_ENV: 'production',
      PORT: 3000,
      LOG_LEVEL: 'error'
    },
    error_file: './logs/err.log',
    out_file: './logs/out.log',
    log_file: './logs/combined.log',
    time: true,
    max_memory_restart: '1G',
    node_args: '--max-old-space-size=1024'
  }]
};
```

### PM2 Commands

```bash
# Install PM2 globally
npm install -g pm2

# Start application
pm2 start ecosystem.config.js --env production

# Monitor applications
pm2 monit

# View logs
pm2 logs

# Restart application
pm2 restart chart-pattern-api

# Stop application
pm2 stop chart-pattern-api

# Save PM2 configuration
pm2 save

# Setup startup script
pm2 startup
```

## Nginx Configuration

### Basic Configuration

```nginx
upstream chart_pattern_api {
    server 127.0.0.1:3000;
}

server {
    listen 80;
    server_name yourdomain.com;
    
    # Redirect HTTP to HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name yourdomain.com;
    
    # SSL Configuration
    ssl_certificate /etc/nginx/ssl/cert.pem;
    ssl_certificate_key /etc/nginx/ssl/key.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-RSA-AES256-GCM-SHA512:DHE-RSA-AES256-GCM-SHA512;
    
    # Security headers
    add_header X-Frame-Options DENY;
    add_header X-Content-Type-Options nosniff;
    add_header X-XSS-Protection "1; mode=block";
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains";
    
    # API routes
    location /api/ {
        proxy_pass http://chart_pattern_api;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        
        # Rate limiting
        limit_req zone=api burst=20 nodelay;
    }
    
    # WebSocket support
    location / {
        proxy_pass http://chart_pattern_api;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        
        # WebSocket timeout
        proxy_read_timeout 86400;
    }
}

# Rate limiting
http {
    limit_req_zone $binary_remote_addr zone=api:10m rate=10r/s;
}
```

## Cloud Deployment

### AWS EC2

1. **Launch EC2 Instance**
   - Choose Ubuntu 20.04 LTS
   - Select appropriate instance type (t3.medium recommended)
   - Configure security groups (ports 22, 80, 443, 3000)

2. **Setup Instance**
   ```bash
   # Update system
   sudo apt update && sudo apt upgrade -y
   
   # Install Node.js
   curl -fsSL https://deb.nodesource.com/setup_16.x | sudo -E bash -
   sudo apt-get install -y nodejs
   
   # Install PM2
   sudo npm install -g pm2
   
   # Clone and setup application
   git clone <repository-url>
   cd chart-pattern-recognition
   npm ci --production
   ```

3. **Configure Environment**
   ```bash
   # Create .env file
   sudo nano .env
   
   # Start with PM2
   pm2 start ecosystem.config.js --env production
   pm2 save
   pm2 startup
   ```

### Heroku

1. **Prepare Application**
   ```bash
   # Create Procfile
   echo "web: npm start" > Procfile
   
   # Ensure package.json has engines
   "engines": {
     "node": "16.x"
   }
   ```

2. **Deploy**
   ```bash
   # Install Heroku CLI
   # Login to Heroku
   heroku login
   
   # Create app
   heroku create your-app-name
   
   # Set environment variables
   heroku config:set NODE_ENV=production
   heroku config:set LOG_LEVEL=info
   
   # Deploy
   git push heroku main
   ```

### DigitalOcean App Platform

1. **Create App**
   - Connect GitHub repository
   - Select Node.js environment
   - Configure build and run commands

2. **Environment Variables**
   ```
   NODE_ENV=production
   PORT=8080
   LOG_LEVEL=info
   ```

## Monitoring and Logging

### Application Monitoring

```bash
# PM2 monitoring
pm2 monit

# View logs
pm2 logs --lines 100

# Application metrics
curl http://localhost:3000/health
```

### Log Management

```bash
# Rotate logs with logrotate
sudo nano /etc/logrotate.d/chart-pattern-api

/path/to/app/logs/*.log {
    daily
    missingok
    rotate 52
    compress
    delaycompress
    notifempty
    create 644 nodejs nodejs
    postrotate
        pm2 reloadLogs
    endscript
}
```

### Health Checks

```bash
# Basic health check
curl -f http://localhost:3000/health

# Detailed monitoring script
#!/bin/bash
HEALTH_URL="http://localhost:3000/health"
RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" $HEALTH_URL)

if [ $RESPONSE -eq 200 ]; then
    echo "Service is healthy"
    exit 0
else
    echo "Service is unhealthy (HTTP $RESPONSE)"
    exit 1
fi
```

## Security Considerations

### Production Security

1. **Environment Variables**
   - Never commit `.env` files
   - Use secure secret management
   - Rotate API keys regularly

2. **Network Security**
   - Use HTTPS in production
   - Configure firewall rules
   - Implement rate limiting

3. **Application Security**
   - Keep dependencies updated
   - Use security headers
   - Validate all inputs
   - Implement authentication for production

### SSL/TLS Setup

```bash
# Using Let's Encrypt with Certbot
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d yourdomain.com
sudo certbot renew --dry-run
```

## Backup and Recovery

### Database Backup (if applicable)

```bash
# Backup patterns data
curl http://localhost:3000/api/patterns/stats > backup-$(date +%Y%m%d).json
```

### Application Backup

```bash
# Backup application files
tar -czf app-backup-$(date +%Y%m%d).tar.gz /path/to/app
```

## Troubleshooting

### Common Issues

1. **Port Already in Use**
   ```bash
   sudo lsof -i :3000
   sudo kill -9 <PID>
   ```

2. **Memory Issues**
   ```bash
   # Increase Node.js memory limit
   node --max-old-space-size=4096 src/server.js
   ```

3. **Permission Issues**
   ```bash
   # Fix file permissions
   sudo chown -R nodejs:nodejs /app
   chmod +x src/server.js
   ```

### Log Analysis

```bash
# Check application logs
tail -f logs/combined.log

# Check system logs
sudo journalctl -u your-service-name -f

# Check PM2 logs
pm2 logs --lines 50
```

## Performance Optimization

### Node.js Optimization

```javascript
// In production
process.env.NODE_ENV = 'production';

// Cluster mode with PM2
instances: 'max',
exec_mode: 'cluster'
```

### Nginx Optimization

```nginx
# Enable gzip compression
gzip on;
gzip_types text/plain application/json;

# Enable caching
location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg)$ {
    expires 1y;
    add_header Cache-Control "public, immutable";
}
```

This deployment guide provides comprehensive instructions for deploying the Chart Pattern Recognition System in various environments with proper security, monitoring, and optimization considerations.
