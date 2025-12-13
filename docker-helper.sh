#!/bin/bash

# Docker helper script for The Service Department
# Run from project root directory

set -e

case "$1" in
    start)
        echo "🚀 Starting services..."
        docker-compose up -d
        echo "✅ Services started!"
        docker-compose ps
        ;;
    stop)
        echo "🛑 Stopping services..."
        docker-compose down
        echo "✅ Services stopped!"
        ;;
    restart)
        echo "🔄 Restarting services..."
        docker-compose restart
        echo "✅ Services restarted!"
        ;;
    logs)
        docker-compose logs -f ${2:-}
        ;;
    status)
        docker-compose ps
        ;;
    build)
        echo "🔨 Building services..."
        docker-compose build
        echo "✅ Build complete!"
        ;;
    rebuild)
        echo "🔨 Rebuilding services..."
        docker-compose build --no-cache
        docker-compose up -d
        echo "✅ Rebuild complete!"
        ;;
    migrate)
        echo "🔄 Running database migrations..."
        docker-compose exec backend npx prisma migrate dev --name ${2:-migration}
        ;;
    migrate-deploy)
        echo "🔄 Deploying migrations..."
        docker-compose exec backend npx prisma migrate deploy
        ;;
    studio)
        echo "🎨 Starting Prisma Studio..."
        echo "Access at http://localhost:5555 (use SSH tunnel)"
        docker-compose exec backend npx prisma studio
        ;;
    db)
        echo "🗄️  Accessing database..."
        docker-compose exec postgres psql -U service_department -d service_department
        ;;
    backup)
        BACKUP_FILE="backup_$(date +%Y%m%d_%H%M%S).sql"
        echo "💾 Creating backup: $BACKUP_FILE"
        docker-compose exec -T postgres pg_dump -U service_department service_department > $BACKUP_FILE
        echo "✅ Backup created: $BACKUP_FILE"
        ;;
    import-materials)
        echo "📦 Importing materials..."
        docker-compose exec backend ts-node scripts/import-materials.ts ${2:-}
        ;;
    import-petroleum)
        echo "⛽ Importing petroleum materials..."
        docker-compose exec backend ts-node scripts/import-petroleum-materials.ts ${2:-}
        ;;
    shell)
        echo "🐚 Opening backend shell..."
        docker-compose exec backend sh
        ;;
    clean)
        echo "🧹 Cleaning up..."
        docker-compose down -v
        echo "✅ Cleanup complete!"
        ;;
    *)
        echo "Docker Helper for The Service Department"
        echo ""
        echo "Usage: $0 {command} [options]"
        echo ""
        echo "Commands:"
        echo "  start              Start all services"
        echo "  stop               Stop all services"
        echo "  restart            Restart all services"
        echo "  logs [service]     View logs (optionally for specific service)"
        echo "  status             Show service status"
        echo "  build              Build Docker images"
        echo "  rebuild            Rebuild Docker images (no cache)"
        echo "  migrate [name]     Run database migration"
        echo "  migrate-deploy     Deploy migrations (production)"
        echo "  studio             Start Prisma Studio"
        echo "  db                 Access PostgreSQL database"
        echo "  backup             Create database backup"
        echo "  import-materials   Import materials (add --dry-run to test)"
        echo "  import-petroleum   Import petroleum materials (add --dry-run to test)"
        echo "  shell              Open shell in backend container"
        echo "  clean              Stop and remove all containers/volumes"
        echo ""
        echo "Examples:"
        echo "  $0 start"
        echo "  $0 logs backend"
        echo "  $0 migrate init"
        echo "  $0 import-materials --dry-run"
        exit 1
        ;;
esac

