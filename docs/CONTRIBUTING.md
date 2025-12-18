# Contributing Guidelines

## Welcome!

Thank you for your interest in contributing to The Service Department project! This document provides guidelines for contributing.

## Code of Conduct

- Be respectful and inclusive
- Welcome newcomers and help them learn
- Focus on constructive feedback
- Respect different viewpoints and experiences

## How to Contribute

### Reporting Bugs

1. **Check existing issues** - Make sure the bug hasn't been reported
2. **Create detailed issue** including:
   - Clear description
   - Steps to reproduce
   - Expected vs actual behavior
   - Environment details (OS, Node version, etc.)
   - Error messages or logs

### Suggesting Features

1. **Check existing issues** - See if feature was already suggested
2. **Create feature request** with:
   - Clear description
   - Use case and benefits
   - Possible implementation approach
   - Examples if applicable

### Contributing Code

1. **Fork the repository**
2. **Create a feature branch:**
   ```bash
   git checkout -b feature/your-feature-name
   ```
3. **Make your changes:**
   - Follow code style guidelines
   - Write tests for new features
   - Update documentation
4. **Test your changes:**
   ```bash
   npm test
   ```
5. **Commit your changes:**
   ```bash
   git commit -m "feat: add your feature description"
   ```
6. **Push to your fork:**
   ```bash
   git push origin feature/your-feature-name
   ```
7. **Create Pull Request:**
   - Use clear title and description
   - Reference related issues
   - Include screenshots for UI changes

## Development Setup

See [Developer Guide](./DEVELOPER_GUIDE.md) and [Setup Guide](./SETUP_INSTALLATION.md) for detailed setup instructions.

## Code Style

### TypeScript

- Use TypeScript for all new code
- Follow existing code patterns
- Use meaningful variable names
- Add JSDoc comments for public functions

### Formatting

- Use Prettier (configured in project)
- Run `npm run format` before committing
- Follow ESLint rules

### File Naming

- Use kebab-case for files: `my-feature.ts`
- Use PascalCase for classes: `MyClass`
- Use camelCase for functions: `myFunction`

## Testing

### Writing Tests

- Write tests for all new features
- Aim for 80%+ code coverage
- Use descriptive test names
- Test edge cases and error conditions

### Running Tests

```bash
# All tests
npm test

# Watch mode
npm run test:watch

# Coverage
npm run test:coverage
```

## Commit Messages

Follow [Conventional Commits](https://www.conventionalcommits.org/):

- `feat:` - New feature
- `fix:` - Bug fix
- `docs:` - Documentation changes
- `style:` - Code style changes (formatting)
- `refactor:` - Code refactoring
- `test:` - Test changes
- `chore:` - Build process or auxiliary tool changes

**Examples:**
```
feat: add customer search functionality
fix: resolve invoice calculation error
docs: update API documentation
test: add tests for quote service
```

## Pull Request Process

### Before Submitting

- [ ] Code follows style guidelines
- [ ] Tests pass locally
- [ ] Documentation updated
- [ ] No console.logs or debug code
- [ ] Commits follow conventional format

### PR Description

Include:
- **What** - What changes were made
- **Why** - Why these changes were needed
- **How** - How the changes work
- **Testing** - How to test the changes
- **Screenshots** - For UI changes

### Review Process

1. PR will be reviewed by maintainers
2. Address review comments promptly
3. Make requested changes
4. PR will be merged when approved

## Project Structure

```
backend/
├── src/
│   ├── config/      # Configuration
│   ├── lib/         # Shared libraries
│   ├── middleware/  # Express middleware
│   ├── routes/      # API routes
│   ├── services/    # Business logic
│   └── utils/       # Utilities
├── prisma/          # Database schema
└── __tests__/       # Tests

admin-app/
├── src/
│   ├── components/  # React components
│   ├── services/    # API services
│   └── utils/       # Utilities
└── public/          # Static files

mobile-app/
├── src/
│   ├── screens/     # App screens
│   ├── services/    # API services
│   └── utils/       # Utilities
└── assets/          # Images, fonts, etc.
```

## Areas for Contribution

### High Priority

- Bug fixes
- Performance improvements
- Security enhancements
- Test coverage improvements
- Documentation improvements

### Feature Areas

- API endpoints
- Admin dashboard features
- Mobile app features
- Integration improvements
- AI/ML enhancements

## Questions?

- Check [Developer Guide](./DEVELOPER_GUIDE.md)
- Review [FAQ](./FAQ.md)
- Open an issue for discussion
- Contact maintainers

## License

By contributing, you agree that your contributions will be licensed under the same license as the project.

## Thank You!

Your contributions make this project better. Thank you for taking the time to contribute!

