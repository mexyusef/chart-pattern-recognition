# Chart Pattern Recognition API Documentation

## Overview

The Chart Pattern Recognition API provides endpoints for detecting financial chart patterns in market data. The API supports both historical pattern analysis and real-time pattern detection via WebSocket connections.

## Base URL

```
http://localhost:3000/api
```

## Authentication

Currently, no authentication is required. For production deployments, consider implementing API key authentication or OAuth.

## Rate Limiting

- **General endpoints**: 100 requests per minute
- **Pattern detection**: 20 requests per minute
- **Rate limit headers** are included in responses

## Error Handling

All endpoints return consistent error responses:

```json
{
  "success": false,
  "error": "Error message",
  "timestamp": "2023-01-01T00:00:00.000Z"
}
```

Common HTTP status codes:
- `400` - Bad Request (validation errors)
- `404` - Not Found
- `429` - Too Many Requests (rate limited)
- `500` - Internal Server Error

## Endpoints

### Health Check

Check the health status of the API.

**Endpoint:** `GET /health`

**Response:**
```json
{
  "status": "healthy",
  "timestamp": "2023-01-01T00:00:00.000Z",
  "uptime": 3600,
  "version": "1.0.0"
}
```

---

### Pattern Detection

Detect patterns in historical market data.

**Endpoint:** `POST /api/patterns/detect`

**Request Body:**
```json
{
  "symbol": "AAPL",
  "timeframe": "1h",
  "data": [
    {
      "timestamp": "2023-01-01T00:00:00Z",
      "open": 100.0,
      "high": 105.0,
      "low": 98.0,
      "close": 103.0,
      "volume": 1000000,
      "symbol": "AAPL"
    }
    // Minimum 20 data points required
  ]
}
```

**Parameters:**
- `symbol` (string, required): Stock symbol
- `timeframe` (string, required): One of `1m`, `5m`, `15m`, `30m`, `1h`, `4h`, `1d`
- `data` (array, required): Array of OHLCV data points (minimum 20, maximum 1000)

**Response:**
```json
{
  "success": true,
  "data": {
    "symbol": "AAPL",
    "timeframe": "1h",
    "patterns": [
      {
        "id": "pattern-123",
        "type": "cup_and_handle",
        "confidence": 85,
        "status": "detected",
        "duration": 15.5,
        "isBullish": true,
        "detectedAt": "2023-01-01T00:00:00.000Z"
      }
    ],
    "totalPatterns": 1,
    "processingTime": "45ms",
    "dataPoints": 50
  },
  "timestamp": "2023-01-01T00:00:00.000Z"
}
```

---

### Pattern History

Get historical patterns for a symbol.

**Endpoint:** `GET /api/patterns/history/{symbol}`

**Path Parameters:**
- `symbol` (string, required): Stock symbol

**Query Parameters:**
- `timeframe` (string, optional): Filter by timeframe
- `type` (string, optional): Filter by pattern type
- `status` (string, optional): Filter by status (`detected`, `confirmed`, `failed`, `completed`)
- `limit` (integer, optional): Number of results (default: 50, max: 100)
- `offset` (integer, optional): Pagination offset (default: 0)

**Response:**
```json
{
  "success": true,
  "data": {
    "symbol": "AAPL",
    "patterns": [
      {
        "id": "pattern-123",
        "type": "cup_and_handle",
        "confidence": 85,
        "status": "detected",
        "duration": 15.5,
        "isBullish": true,
        "detectedAt": "2023-01-01T00:00:00.000Z"
      }
    ],
    "pagination": {
      "total": 25,
      "limit": 50,
      "offset": 0,
      "hasMore": false
    },
    "filters": {
      "timeframe": "1h",
      "type": "cup_and_handle",
      "status": null
    }
  },
  "timestamp": "2023-01-01T00:00:00.000Z"
}
```

---

### Pattern Details

Get detailed information about a specific pattern.

**Endpoint:** `GET /api/patterns/{patternId}`

**Path Parameters:**
- `patternId` (string, required): Pattern ID

**Response:**
```json
{
  "success": true,
  "data": {
    "pattern": {
      "id": "pattern-123",
      "type": "cup_and_handle",
      "symbol": "AAPL",
      "timeframe": "1h",
      "startTime": "2023-01-01T00:00:00.000Z",
      "endTime": "2023-01-15T00:00:00.000Z",
      "confidence": 85,
      "status": "detected",
      "keyPoints": [
        {
          "timestamp": "2023-01-01T00:00:00.000Z",
          "price": 100.0,
          "type": "cup_left_high",
          "description": "Left rim of cup"
        }
      ],
      "metadata": {
        "cupDepth": 22.5,
        "cupDuration": 20,
        "handleDuration": 5,
        "volumeConfirmation": true
      },
      "detectedAt": "2023-01-01T00:00:00.000Z"
    }
  },
  "timestamp": "2023-01-01T00:00:00.000Z"
}
```

---

### Pattern Types

Get information about supported pattern types.

**Endpoint:** `GET /api/patterns/types`

**Response:**
```json
{
  "success": true,
  "data": {
    "patternTypes": [
      {
        "type": "cup_and_handle",
        "name": "Cup and Handle",
        "description": "Bullish continuation pattern with cup formation followed by handle consolidation",
        "category": "bullish",
        "minDataPoints": 20,
        "typicalDuration": "1-6 months"
      },
      {
        "type": "bull_flag",
        "name": "Bull Flag",
        "description": "Short-term bullish continuation pattern with strong upward movement followed by brief consolidation",
        "category": "bullish",
        "minDataPoints": 10,
        "typicalDuration": "1-4 weeks"
      }
    ],
    "totalTypes": 5,
    "implemented": ["cup_and_handle", "bull_flag"],
    "planned": ["head_and_shoulders", "double_top", "double_bottom"]
  },
  "timestamp": "2023-01-01T00:00:00.000Z"
}
```

---

### Pattern Statistics

Get statistical information about detected patterns.

**Endpoint:** `GET /api/patterns/stats`

**Query Parameters:**
- `symbol` (string, optional): Filter by symbol
- `timeframe` (string, optional): Filter by timeframe
- `days` (integer, optional): Number of days to include (default: 30, max: 365)

**Response:**
```json
{
  "success": true,
  "data": {
    "stats": {
      "totalPatterns": 150,
      "patternsByType": {
        "cup_and_handle": 75,
        "bull_flag": 60,
        "head_and_shoulders": 15
      },
      "patternsByStatus": {
        "detected": 100,
        "confirmed": 35,
        "failed": 10,
        "completed": 5
      },
      "patternsByTimeframe": {
        "1h": 80,
        "4h": 45,
        "1d": 25
      },
      "averageConfidence": 78,
      "bullishPatterns": 135,
      "bearishPatterns": 15
    },
    "filters": {
      "symbol": "AAPL",
      "timeframe": null,
      "days": 30
    },
    "period": {
      "from": "2023-01-01T00:00:00.000Z",
      "to": "2023-01-31T00:00:00.000Z"
    }
  },
  "timestamp": "2023-01-01T00:00:00.000Z"
}
```

## WebSocket API

### Connection

Connect to the WebSocket server for real-time pattern detection.

**URL:** `ws://localhost:3000`

### Message Types

#### Subscribe to Pattern Detection

```json
{
  "type": "subscribe",
  "symbol": "AAPL",
  "timeframe": "1h"
}
```

#### Unsubscribe from Pattern Detection

```json
{
  "type": "unsubscribe",
  "symbol": "AAPL",
  "timeframe": "1h"
}
```

#### Send Market Data

```json
{
  "type": "market_data",
  "symbol": "AAPL",
  "timeframe": "1h",
  "data": {
    "timestamp": "2023-01-01T00:00:00Z",
    "open": 100.0,
    "high": 105.0,
    "low": 98.0,
    "close": 103.0,
    "volume": 1000000,
    "symbol": "AAPL"
  }
}
```

#### Get Pattern History

```json
{
  "type": "get_patterns",
  "symbol": "AAPL"
}
```

#### Ping

```json
{
  "type": "ping"
}
```

### Server Messages

#### Welcome Message

```json
{
  "type": "welcome",
  "clientId": "client_123",
  "timestamp": "2023-01-01T00:00:00.000Z",
  "message": "Connected to Chart Pattern Recognition WebSocket"
}
```

#### Pattern Detected

```json
{
  "type": "pattern_detected",
  "symbol": "AAPL",
  "timeframe": "1h",
  "patterns": [
    {
      "id": "pattern-123",
      "type": "cup_and_handle",
      "confidence": 85,
      "status": "detected"
    }
  ],
  "timestamp": "2023-01-01T00:00:00.000Z"
}
```

#### Subscription Confirmed

```json
{
  "type": "subscribed",
  "symbol": "AAPL",
  "timeframe": "1h",
  "timestamp": "2023-01-01T00:00:00.000Z"
}
```

#### Error Message

```json
{
  "type": "error",
  "message": "Invalid message format",
  "timestamp": "2023-01-01T00:00:00.000Z"
}
```

## Data Models

### Market Data (OHLCV)

```json
{
  "timestamp": "2023-01-01T00:00:00Z",
  "open": 100.0,
  "high": 105.0,
  "low": 98.0,
  "close": 103.0,
  "volume": 1000000,
  "symbol": "AAPL"
}
```

### Pattern

```json
{
  "id": "pattern-123",
  "type": "cup_and_handle",
  "symbol": "AAPL",
  "timeframe": "1h",
  "startTime": "2023-01-01T00:00:00.000Z",
  "endTime": "2023-01-15T00:00:00.000Z",
  "confidence": 85,
  "status": "detected",
  "keyPoints": [],
  "metadata": {},
  "detectedAt": "2023-01-01T00:00:00.000Z"
}
```

## Examples

See the `/examples` directory for complete usage examples including:
- WebSocket client implementation
- Pattern detection workflows
- Real-time data processing
