# Contributing to Chart Pattern Recognition System

We love your input! We want to make contributing to this project as easy and transparent as possible, whether it's:

- Reporting a bug
- Discussing the current state of the code
- Submitting a fix
- Proposing new features
- Becoming a maintainer

## Development Process

We use GitHub to host code, to track issues and feature requests, as well as accept pull requests.

### Pull Requests

1. Fork the repo and create your branch from `main`.
2. If you've added code that should be tested, add tests.
3. If you've changed APIs, update the documentation.
4. Ensure the test suite passes.
5. Make sure your code lints.
6. Issue that pull request!

## Development Setup

### Prerequisites
- Node.js 18+
- Docker & Docker Compose
- PostgreSQL 15+
- Redis 7+

### Local Development
```bash
# Clone your fork
git clone https://github.com/mexyusef/chart-pattern-recognition.git
cd chart-pattern-recognition

# Install dependencies
npm install

# Copy environment file
cp .env.example .env

# Start development services
docker-compose -f docker-compose.dev.yml up -d

# Run database migrations
npm run migrate

# Start development server
npm run dev
```

### Running Tests
```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run specific test suites
npm run test:unit
npm run test:integration
npm run test:e2e

# Generate coverage report
npm run test:coverage
```

### Code Style

We use ESLint and Prettier for code formatting:

```bash
# Check linting
npm run lint

# Fix linting issues
npm run lint:fix
```

## Coding Standards

### JavaScript Style Guide
- Use ES6+ features
- Use async/await over Promises where possible
- Use meaningful variable and function names
- Add JSDoc comments for functions and classes
- Follow the existing code style

### Commit Messages
We follow the [Conventional Commits](https://conventionalcommits.org/) specification:

```
type(scope): description

[optional body]

[optional footer]
```

Types:
- `feat`: A new feature
- `fix`: A bug fix
- `docs`: Documentation only changes
- `style`: Changes that do not affect the meaning of the code
- `refactor`: A code change that neither fixes a bug nor adds a feature
- `perf`: A code change that improves performance
- `test`: Adding missing tests or correcting existing tests
- `chore`: Changes to the build process or auxiliary tools

Examples:
```
feat(patterns): add double top pattern detection
fix(websocket): resolve connection timeout issue
docs(api): update pattern detection endpoint documentation
```

## Adding New Pattern Types

To add a new pattern type:

1. Create a new pattern class in `src/services/patterns/`
2. Implement the required methods:
   - `detect(marketData, symbol, timeframe)`
   - Pattern-specific analysis methods
3. Add the pattern to the pattern registry
4. Write comprehensive tests
5. Update documentation

Example pattern structure:
```javascript
class NewPattern {
  constructor() {
    this.minDataPoints = 15;
    this.confidenceThreshold = 60;
  }

  async detect(marketData, symbol, timeframe) {
    // Implementation
  }

  analyzePattern(formation) {
    // Analysis logic
  }
}
```

## Testing Guidelines

### Unit Tests
- Test individual functions and methods
- Mock external dependencies
- Aim for 90%+ code coverage
- Use descriptive test names

### Integration Tests
- Test API endpoints
- Test database interactions
- Test WebSocket functionality
- Use test database

### Performance Tests
- Load testing with k6
- Memory usage monitoring
- Response time validation
- Concurrent user testing

## Documentation

### API Documentation
- Update OpenAPI/Swagger specs
- Include request/response examples
- Document error codes and messages
- Add authentication requirements

### Code Documentation
- JSDoc comments for all public methods
- README updates for new features
- Architecture decision records (ADRs)
- Deployment guides

## Issue Reporting

### Bug Reports
Include:
- Clear description of the issue
- Steps to reproduce
- Expected vs actual behavior
- Environment details (Node.js version, OS, etc.)
- Relevant logs or error messages

### Feature Requests
Include:
- Clear description of the feature
- Use case and motivation
- Proposed implementation approach
- Any breaking changes

## Security

### Reporting Security Issues
Please do not report security vulnerabilities through public GitHub issues. Instead, email us at security@chartpatterns.com.

### Security Guidelines
- Never commit secrets or API keys
- Use environment variables for configuration
- Validate all user inputs
- Follow OWASP security guidelines
- Keep dependencies updated

## Performance Considerations

### Pattern Detection
- Optimize algorithms for large datasets
- Use efficient data structures
- Implement caching where appropriate
- Monitor memory usage

### API Performance
- Implement proper rate limiting
- Use database indexes effectively
- Cache frequently accessed data
- Monitor response times

## Release Process

### Versioning
We use [Semantic Versioning](https://semver.org/):
- MAJOR: Breaking changes
- MINOR: New features (backward compatible)
- PATCH: Bug fixes (backward compatible)

### Release Checklist
- [ ] All tests pass
- [ ] Documentation updated
- [ ] CHANGELOG.md updated
- [ ] Version bumped in package.json
- [ ] Security audit passed
- [ ] Performance benchmarks met

## Community

### Code of Conduct
Please read and follow our [Code of Conduct](CODE_OF_CONDUCT.md).

### Communication
- GitHub Issues for bug reports and feature requests
- GitHub Discussions for general questions
- Discord for real-time chat
- Email for security issues

## Recognition

Contributors will be recognized in:
- CONTRIBUTORS.md file
- Release notes
- Project documentation
- Annual contributor highlights

## License

By contributing, you agree that your contributions will be licensed under the MIT License.

## Questions?

Don't hesitate to ask questions! Create an issue or start a discussion if you need help getting started.
