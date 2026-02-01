.PHONY: help install dev build start test clean docker-up docker-down migrate-dev migrate-prod seed

help:
	@echo "Available commands:"
	@echo "  make install      - Install dependencies"
	@echo "  make dev          - Start development server"
	@echo "  make build        - Build production bundle"
	@echo "  make start        - Start production server"
	@echo "  make test         - Run tests"
	@echo "  make docker-up    - Start Docker services"
	@echo "  make docker-down  - Stop Docker services"
	@echo "  make migrate-dev  - Run database migrations (dev)"
	@echo "  make migrate-prod - Run database migrations (prod)"
	@echo "  make seed         - Seed database with sample data"
	@echo "  make clean        - Clean build artifacts"

install:
	npm install
	npx prisma generate

dev:
	npm run start:dev

build:
	npm run build

start:
	npm run start:prod

test:
	npm run test

clean:
	rm -rf dist node_modules

docker-up:
	docker-compose up -d
	@echo "Waiting for services to be ready..."
	@sleep 10
	@echo "Services are ready!"
	@echo "API: http://localhost:3000"
	@echo "API Docs: http://localhost:3000/api/docs"

docker-down:
	docker-compose down

docker-logs:
	docker-compose logs -f app

migrate-dev:
	npx prisma migrate dev

migrate-prod:
	npx prisma migrate deploy

seed:
	npm run prisma:seed

studio:
	npx prisma studio
