#!/bin/bash

# Development Helper Script
# Provides common development tasks and shortcuts

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Print colored message
print_message() {
    echo -e "${GREEN}✓${NC} $1"
}

print_error() {
    echo -e "${RED}✗${NC} $1"
}

print_info() {
    echo -e "${BLUE}ℹ${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}⚠${NC} $1"
}

# Show usage
usage() {
    echo "Development Helper Script"
    echo ""
    echo "Usage: ./scripts/dev-helper.sh <command> [options]"
    echo ""
    echo "Commands:"
    echo "  setup              - Initial project setup (install deps, setup DB)"
    echo "  reset              - Reset development environment"
    echo "  clean              - Clean build artifacts and node_modules"
    echo "  test               - Run all tests"
    echo "  lint               - Run linters for all apps"
    echo "  format             - Format code for all apps"
    echo "  db:reset           - Reset database (WARNING: deletes data)"
    echo "  db:seed            - Seed database with sample data"
    echo "  db:migrate         - Run database migrations"
    echo "  db:studio          - Open Prisma Studio"
    echo "  start:backend      - Start backend server"
    echo "  start:admin        - Start admin app"
    echo "  start:mobile       - Start mobile app"
    echo "  start:all          - Start all services"
    echo "  build:all          - Build all applications"
    echo "  check:deps         - Check for outdated dependencies"
    echo "  check:security     - Run security audit"
    echo "  generate:route     - Generate new API route"
    echo "  generate:service   - Generate new service"
    echo "  generate:model     - Generate new Prisma model"
    echo ""
}

# Setup project
setup() {
    print_info "Setting up project..."
    
    # Backend
    print_info "Setting up backend..."
    cd backend
    npm install
    cp .env.example .env 2>/dev/null || print_warning ".env.example not found"
    npx prisma generate
    cd ..
    
    # Admin App
    print_info "Setting up admin app..."
    cd admin-app
    npm install
    cp .env.example .env 2>/dev/null || print_warning ".env.example not found"
    cd ..
    
    # Mobile App
    print_info "Setting up mobile app..."
    cd mobile
    npm install
    cp .env.example .env 2>/dev/null || print_warning ".env.example not found"
    cd ..
    
    print_message "Setup complete!"
}

# Reset development environment
reset() {
    print_warning "This will reset your development environment"
    read -p "Are you sure? (y/N) " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        print_info "Cancelled"
        exit 0
    fi
    
    print_info "Resetting environment..."
    
    # Clean
    clean
    
    # Reset database
    cd backend
    npx prisma migrate reset --force
    npx prisma generate
    cd ..
    
    print_message "Environment reset complete!"
}

# Clean build artifacts
clean() {
    print_info "Cleaning build artifacts..."
    
    # Remove node_modules
    find . -name "node_modules" -type d -prune -exec rm -rf {} + 2>/dev/null || true
    
    # Remove dist folders
    find . -name "dist" -type d -prune -exec rm -rf {} + 2>/dev/null || true
    
    # Remove build folders
    find . -name "build" -type d -prune -exec rm -rf {} + 2>/dev/null || true
    
    # Remove .next folders
    find . -name ".next" -type d -prune -exec rm -rf {} + 2>/dev/null || true
    
    print_message "Clean complete!"
}

# Run all tests
test() {
    print_info "Running all tests..."
    
    cd backend && npm test && cd ..
    cd admin-app && npm test && cd ..
    cd mobile && npm test && cd ..
    
    print_message "All tests complete!"
}

# Run linters
lint() {
    print_info "Running linters..."
    
    cd backend && npm run lint && cd ..
    cd admin-app && npm run lint && cd ..
    cd mobile && npm run lint && cd ..
    
    print_message "Linting complete!"
}

# Format code
format() {
    print_info "Formatting code..."
    
    cd backend && npm run format && cd ..
    cd admin-app && npm run format && cd ..
    cd mobile && npm run format && cd ..
    
    print_message "Formatting complete!"
}

# Database operations
db_reset() {
    print_warning "This will delete all database data!"
    read -p "Are you sure? (y/N) " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        print_info "Cancelled"
        exit 0
    fi
    
    cd backend
    npx prisma migrate reset --force
    npx prisma generate
    cd ..
    
    print_message "Database reset complete!"
}

db_seed() {
    cd backend
    npm run db:seed
    cd ..
    
    print_message "Database seeded!"
}

db_migrate() {
    cd backend
    npx prisma migrate dev
    cd ..
    
    print_message "Migrations complete!"
}

db_studio() {
    cd backend
    print_info "Opening Prisma Studio at http://localhost:5555"
    npx prisma studio
}

# Start services
start_backend() {
    cd backend
    npm run dev
}

start_admin() {
    cd admin-app
    npm start
}

start_mobile() {
    cd mobile
    npm start
}

start_all() {
    print_info "Starting all services..."
    print_warning "This will start services in separate terminals"
    print_info "Press Ctrl+C to stop all services"
    
    # Start backend in background
    cd backend && npm run dev &
    BACKEND_PID=$!
    
    # Start admin app in background
    cd ../admin-app && npm start &
    ADMIN_PID=$!
    
    # Wait for interrupt
    trap "kill $BACKEND_PID $ADMIN_PID 2>/dev/null; exit" INT TERM
    wait
}

# Build all
build_all() {
    print_info "Building all applications..."
    
    cd backend && npm run build && cd ..
    cd admin-app && npm run build && cd ..
    # Mobile app doesn't need build for development
    
    print_message "Build complete!"
}

# Check dependencies
check_deps() {
    print_info "Checking for outdated dependencies..."
    
    cd backend && npm outdated && cd ..
    cd admin-app && npm outdated && cd ..
    cd mobile && npm outdated && cd ..
    
    print_message "Dependency check complete!"
}

# Security audit
check_security() {
    print_info "Running security audit..."
    
    cd backend && npm audit && cd ..
    cd admin-app && npm audit && cd ..
    cd mobile && npm audit && cd ..
    
    print_message "Security audit complete!"
}

# Generate route
generate_route() {
    if [ -z "$2" ]; then
        print_error "Route name required"
        echo "Usage: ./scripts/dev-helper.sh generate:route <route-name>"
        exit 1
    fi
    
    ROUTE_NAME=$2
    ROUTE_FILE="backend/src/routes/${ROUTE_NAME}.ts"
    
    if [ -f "$ROUTE_FILE" ]; then
        print_error "Route already exists: $ROUTE_FILE"
        exit 1
    fi
    
    print_info "Generating route: $ROUTE_NAME"
    
    cat > "$ROUTE_FILE" << EOF
import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { logger } from '../utils/logger';

const router = Router();

/**
 * GET /api/${ROUTE_NAME}
 * Get all ${ROUTE_NAME}
 */
router.get(
  '/',
  asyncHandler(async (req, res) => {
    logger.info('GET /api/${ROUTE_NAME}');
    // TODO: Implement
    res.json({ message: '${ROUTE_NAME} route' });
  })
);

/**
 * GET /api/${ROUTE_NAME}/:id
 * Get ${ROUTE_NAME} by ID
 */
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    logger.info(\`GET /api/${ROUTE_NAME}/\${req.params.id}\`);
    // TODO: Implement
    res.json({ message: 'Get ${ROUTE_NAME} by ID' });
  })
);

/**
 * POST /api/${ROUTE_NAME}
 * Create new ${ROUTE_NAME}
 */
router.post(
  '/',
  asyncHandler(async (req, res) => {
    logger.info('POST /api/${ROUTE_NAME}');
    // TODO: Implement
    res.json({ message: 'Create ${ROUTE_NAME}' });
  })
);

/**
 * PUT /api/${ROUTE_NAME}/:id
 * Update ${ROUTE_NAME}
 */
router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    logger.info(\`PUT /api/${ROUTE_NAME}/\${req.params.id}\`);
    // TODO: Implement
    res.json({ message: 'Update ${ROUTE_NAME}' });
  })
);

/**
 * DELETE /api/${ROUTE_NAME}/:id
 * Delete ${ROUTE_NAME}
 */
router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    logger.info(\`DELETE /api/${ROUTE_NAME}/\${req.params.id}\`);
    // TODO: Implement
    res.json({ message: 'Delete ${ROUTE_NAME}' });
  })
);

export default router;
EOF
    
    print_message "Route generated: $ROUTE_FILE"
    print_info "Don't forget to register it in src/index.ts"
}

# Generate service
generate_service() {
    if [ -z "$2" ]; then
        print_error "Service name required"
        echo "Usage: ./scripts/dev-helper.sh generate:service <service-name>"
        exit 1
    fi
    
    SERVICE_NAME=$2
    SERVICE_FILE="backend/src/services/${SERVICE_NAME}Service.ts"
    
    if [ -f "$SERVICE_FILE" ]; then
        print_error "Service already exists: $SERVICE_FILE"
        exit 1
    fi
    
    print_info "Generating service: $SERVICE_NAME"
    
    cat > "$SERVICE_FILE" << EOF
import { logger } from '../utils/logger';
import { prisma } from '../utils/prisma';

/**
 * ${SERVICE_NAME} Service
 * Business logic for ${SERVICE_NAME} operations
 */
export class ${SERVICE_NAME}Service {
  /**
   * Get all ${SERVICE_NAME}
   */
  static async getAll() {
    logger.info('Getting all ${SERVICE_NAME}');
    // TODO: Implement
    return [];
  }

  /**
   * Get ${SERVICE_NAME} by ID
   */
  static async getById(id: string) {
    logger.info(\`Getting ${SERVICE_NAME} by ID: \${id}\`);
    // TODO: Implement
    return null;
  }

  /**
   * Create ${SERVICE_NAME}
   */
  static async create(data: any) {
    logger.info('Creating ${SERVICE_NAME}');
    // TODO: Implement
    return null;
  }

  /**
   * Update ${SERVICE_NAME}
   */
  static async update(id: string, data: any) {
    logger.info(\`Updating ${SERVICE_NAME}: \${id}\`);
    // TODO: Implement
    return null;
  }

  /**
   * Delete ${SERVICE_NAME}
   */
  static async delete(id: string) {
    logger.info(\`Deleting ${SERVICE_NAME}: \${id}\`);
    // TODO: Implement
    return true;
  }
}
EOF
    
    print_message "Service generated: $SERVICE_FILE"
}

# Generate model
generate_model() {
    if [ -z "$2" ]; then
        print_error "Model name required"
        echo "Usage: ./scripts/dev-helper.sh generate:model <model-name>"
        exit 1
    fi
    
    MODEL_NAME=$2
    MODEL_FILE="backend/prisma/schema.prisma"
    
    print_info "Generating Prisma model: $MODEL_NAME"
    print_warning "This will append to schema.prisma - you'll need to edit it manually"
    
    cat >> "$MODEL_FILE" << EOF

model ${MODEL_NAME} {
  id        String   @id @default(uuid())
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  
  // TODO: Add fields
  
  @@map("${MODEL_NAME,,}s")
}
EOF
    
    print_message "Model added to schema.prisma"
    print_info "Run 'npx prisma migrate dev' to create migration"
}

# Main command handler
case "$1" in
    setup)
        setup
        ;;
    reset)
        reset
        ;;
    clean)
        clean
        ;;
    test)
        test
        ;;
    lint)
        lint
        ;;
    format)
        format
        ;;
    db:reset)
        db_reset
        ;;
    db:seed)
        db_seed
        ;;
    db:migrate)
        db_migrate
        ;;
    db:studio)
        db_studio
        ;;
    start:backend)
        start_backend
        ;;
    start:admin)
        start_admin
        ;;
    start:mobile)
        start_mobile
        ;;
    start:all)
        start_all
        ;;
    build:all)
        build_all
        ;;
    check:deps)
        check_deps
        ;;
    check:security)
        check_security
        ;;
    generate:route)
        generate_route "$@"
        ;;
    generate:service)
        generate_service "$@"
        ;;
    generate:model)
        generate_model "$@"
        ;;
    *)
        usage
        exit 1
        ;;
esac

