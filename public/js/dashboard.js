/**
 * Chart Pattern Recognition Dashboard JavaScript
 */
class PatternDashboard {
    constructor() {
        this.apiBaseUrl = '/api';
        this.authToken = localStorage.getItem('authToken');
        this.websocket = null;
        this.init();
    }

    /**
     * Initialize dashboard
     */
    init() {
        this.setupEventListeners();
        this.loadInitialData();
        this.connectWebSocket();
    }

    /**
     * Setup event listeners
     */
    setupEventListeners() {
        // Pattern detection form
        document.getElementById('patternForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.detectPatterns();
        });

        // Authentication modals
        document.getElementById('loginBtn').addEventListener('click', () => {
            this.showModal('loginModal');
        });

        document.getElementById('registerBtn').addEventListener('click', () => {
            this.showModal('registerModal');
        });

        document.getElementById('cancelLogin').addEventListener('click', () => {
            this.hideModal('loginModal');
        });

        document.getElementById('cancelRegister').addEventListener('click', () => {
            this.hideModal('registerModal');
        });

        // Authentication forms
        document.getElementById('loginForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.login();
        });

        document.getElementById('registerForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.register();
        });
    }

    /**
     * Load initial dashboard data
     */
    async loadInitialData() {
        try {
            await this.loadStats();
            await this.loadRecentPatterns();
        } catch (error) {
            console.error('Error loading initial data:', error);
            this.showNotification('Error loading dashboard data', 'error');
        }
    }

    /**
     * Load pattern statistics
     */
    async loadStats() {
        try {
            const response = await this.apiCall('/patterns/stats');
            
            if (response.success) {
                const stats = response.data;
                document.getElementById('totalPatterns').textContent = stats.totalPatterns || 0;
                document.getElementById('bullishPatterns').textContent = stats.bullishPatterns || 0;
                document.getElementById('bearishPatterns').textContent = stats.bearishPatterns || 0;
                document.getElementById('avgConfidence').textContent = `${stats.averageConfidence || 0}%`;
            }
        } catch (error) {
            console.error('Error loading stats:', error);
            // Set default values
            document.getElementById('totalPatterns').textContent = '0';
            document.getElementById('bullishPatterns').textContent = '0';
            document.getElementById('bearishPatterns').textContent = '0';
            document.getElementById('avgConfidence').textContent = '0%';
        }
    }

    /**
     * Load recent patterns
     */
    async loadRecentPatterns() {
        try {
            const response = await this.apiCall('/patterns/history/recent?limit=10');
            
            if (response.success) {
                this.displayPatterns(response.data.patterns || []);
            }
        } catch (error) {
            console.error('Error loading recent patterns:', error);
            this.displayPatterns([]);
        }
    }

    /**
     * Detect patterns for given symbol and timeframe
     */
    async detectPatterns() {
        const symbol = document.getElementById('symbol').value.trim();
        const timeframe = document.getElementById('timeframe').value;

        if (!symbol) {
            this.showNotification('Please enter a symbol', 'error');
            return;
        }

        try {
            this.showLoading('Detecting patterns...');

            const response = await this.apiCall('/patterns/detect', 'POST', {
                symbol: symbol.toUpperCase(),
                timeframe
            });

            this.hideLoading();

            if (response.success) {
                this.showNotification(`Found ${response.data.patterns.length} patterns for ${symbol}`, 'success');
                this.displayPatterns(response.data.patterns);
                await this.loadStats(); // Refresh stats
            } else {
                this.showNotification(response.error || 'Pattern detection failed', 'error');
            }
        } catch (error) {
            this.hideLoading();
            console.error('Error detecting patterns:', error);
            this.showNotification('Error detecting patterns', 'error');
        }
    }

    /**
     * Display patterns in the UI
     */
    displayPatterns(patterns) {
        const container = document.getElementById('patternsList');
        
        if (patterns.length === 0) {
            container.innerHTML = `
                <div class="text-center py-8 text-gray-500">
                    <i class="fas fa-search text-4xl mb-4"></i>
                    <p>No patterns found. Try detecting patterns for a symbol.</p>
                </div>
            `;
            return;
        }

        container.innerHTML = patterns.map(pattern => this.createPatternCard(pattern)).join('');
    }

    /**
     * Create pattern card HTML
     */
    createPatternCard(pattern) {
        const isBullish = ['cup_and_handle', 'bull_flag', 'double_bottom'].includes(pattern.type);
        const isBearish = ['head_and_shoulders', 'double_top'].includes(pattern.type);
        const cardClass = isBullish ? 'bullish' : isBearish ? 'bearish' : 'neutral';
        const iconClass = isBullish ? 'fa-arrow-trend-up text-green-600' : 
                         isBearish ? 'fa-arrow-trend-down text-red-600' : 
                         'fa-minus text-gray-600';

        return `
            <div class="pattern-card ${cardClass} bg-white p-4 rounded-lg shadow card-hover">
                <div class="flex items-center justify-between">
                    <div class="flex items-center space-x-3">
                        <i class="fas ${iconClass} text-xl"></i>
                        <div>
                            <h4 class="text-lg font-medium text-gray-900">${this.formatPatternType(pattern.type)}</h4>
                            <p class="text-sm text-gray-600">${pattern.symbol} • ${pattern.timeframe}</p>
                        </div>
                    </div>
                    <div class="text-right">
                        <div class="text-lg font-bold ${this.getConfidenceColor(pattern.confidence)}">${pattern.confidence}%</div>
                        <div class="text-xs text-gray-500">${this.formatDate(pattern.detectedAt)}</div>
                    </div>
                </div>
                <div class="mt-3 flex items-center justify-between text-sm text-gray-600">
                    <span>Duration: ${this.formatDuration(pattern.startTime, pattern.endTime)}</span>
                    <span class="px-2 py-1 rounded-full text-xs ${this.getStatusColor(pattern.status)}">${pattern.status}</span>
                </div>
            </div>
        `;
    }

    /**
     * Connect to WebSocket for real-time updates
     */
    connectWebSocket() {
        try {
            const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
            const wsUrl = `${protocol}//${window.location.host}/ws`;
            
            this.websocket = new WebSocket(wsUrl);

            this.websocket.onopen = () => {
                console.log('WebSocket connected');
                this.showNotification('Connected to real-time updates', 'success');
            };

            this.websocket.onmessage = (event) => {
                try {
                    const data = JSON.parse(event.data);
                    this.handleWebSocketMessage(data);
                } catch (error) {
                    console.error('Error parsing WebSocket message:', error);
                }
            };

            this.websocket.onclose = () => {
                console.log('WebSocket disconnected');
                // Attempt to reconnect after 5 seconds
                setTimeout(() => this.connectWebSocket(), 5000);
            };

            this.websocket.onerror = (error) => {
                console.error('WebSocket error:', error);
            };
        } catch (error) {
            console.error('Error connecting to WebSocket:', error);
        }
    }

    /**
     * Handle WebSocket messages
     */
    handleWebSocketMessage(data) {
        switch (data.type) {
            case 'pattern_detected':
                this.showNotification(`New ${this.formatPatternType(data.pattern.type)} pattern detected for ${data.pattern.symbol}`, 'info');
                this.loadRecentPatterns();
                this.loadStats();
                break;
            case 'welcome':
                console.log('WebSocket welcome:', data.message);
                break;
            default:
                console.log('Unknown WebSocket message:', data);
        }
    }

    /**
     * User authentication - Login
     */
    async login() {
        const email = document.getElementById('loginEmail').value;
        const password = document.getElementById('loginPassword').value;

        try {
            const response = await this.apiCall('/auth/login', 'POST', { email, password });

            if (response.success) {
                this.authToken = response.data.tokens.accessToken;
                localStorage.setItem('authToken', this.authToken);
                this.hideModal('loginModal');
                this.showNotification('Login successful', 'success');
                this.updateAuthUI(response.data.user);
            } else {
                this.showNotification(response.error || 'Login failed', 'error');
            }
        } catch (error) {
            console.error('Login error:', error);
            this.showNotification('Login failed', 'error');
        }
    }

    /**
     * User authentication - Register
     */
    async register() {
        const email = document.getElementById('registerEmail').value;
        const password = document.getElementById('registerPassword').value;
        const firstName = document.getElementById('registerFirstName').value;
        const lastName = document.getElementById('registerLastName').value;

        try {
            const response = await this.apiCall('/auth/register', 'POST', {
                email, password, firstName, lastName
            });

            if (response.success) {
                this.authToken = response.data.tokens.accessToken;
                localStorage.setItem('authToken', this.authToken);
                this.hideModal('registerModal');
                this.showNotification('Registration successful', 'success');
                this.updateAuthUI(response.data.user);
            } else {
                this.showNotification(response.error || 'Registration failed', 'error');
            }
        } catch (error) {
            console.error('Registration error:', error);
            this.showNotification('Registration failed', 'error');
        }
    }

    /**
     * Update authentication UI
     */
    updateAuthUI(user) {
        const loginBtn = document.getElementById('loginBtn');
        const registerBtn = document.getElementById('registerBtn');
        
        loginBtn.innerHTML = `<i class="fas fa-user mr-1"></i> ${user.firstName || user.email}`;
        registerBtn.style.display = 'none';
    }

    /**
     * Make API call
     */
    async apiCall(endpoint, method = 'GET', data = null) {
        const headers = {
            'Content-Type': 'application/json'
        };

        if (this.authToken) {
            headers['Authorization'] = `Bearer ${this.authToken}`;
        }

        const config = {
            method,
            headers
        };

        if (data) {
            config.body = JSON.stringify(data);
        }

        const response = await fetch(`${this.apiBaseUrl}${endpoint}`, config);
        return await response.json();
    }

    /**
     * Utility methods
     */
    showModal(modalId) {
        document.getElementById(modalId).classList.remove('hidden');
    }

    hideModal(modalId) {
        document.getElementById(modalId).classList.add('hidden');
    }

    showLoading(message) {
        // Simple loading implementation
        console.log('Loading:', message);
    }

    hideLoading() {
        console.log('Loading complete');
    }

    showNotification(message, type = 'info') {
        // Simple notification - could be enhanced with a proper notification system
        const colors = {
            success: 'text-green-600',
            error: 'text-red-600',
            info: 'text-blue-600',
            warning: 'text-yellow-600'
        };
        
        console.log(`${type.toUpperCase()}: ${message}`);
        
        // You could implement a proper toast notification system here
        alert(message);
    }

    formatPatternType(type) {
        return type.split('_').map(word => 
            word.charAt(0).toUpperCase() + word.slice(1)
        ).join(' ');
    }

    formatDate(dateString) {
        return new Date(dateString).toLocaleDateString();
    }

    formatDuration(startTime, endTime) {
        const start = new Date(startTime);
        const end = new Date(endTime);
        const diffHours = Math.round((end - start) / (1000 * 60 * 60));
        
        if (diffHours < 24) {
            return `${diffHours}h`;
        } else {
            const diffDays = Math.round(diffHours / 24);
            return `${diffDays}d`;
        }
    }

    getConfidenceColor(confidence) {
        if (confidence >= 80) return 'text-green-600';
        if (confidence >= 60) return 'text-yellow-600';
        return 'text-red-600';
    }

    getStatusColor(status) {
        const colors = {
            detected: 'bg-blue-100 text-blue-800',
            confirmed: 'bg-green-100 text-green-800',
            failed: 'bg-red-100 text-red-800',
            completed: 'bg-gray-100 text-gray-800'
        };
        return colors[status] || 'bg-gray-100 text-gray-800';
    }
}

// Initialize dashboard when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new PatternDashboard();
});
