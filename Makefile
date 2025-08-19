.PHONY: help install dev build start test test-watch test-demo lint lint-fix format clean

help: ## Show this help message
	@echo "YouTube Pub/Sub System - Available Commands:"
	@echo ""
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-20s\033[0m %s\n", $$1, $$2}'

install: ## Install dependencies
	npm install

dev: ## Start development server
	npm run dev

build: ## Build TypeScript to JavaScript
	npm run build

start: ## Start production server
	npm run start

test: ## Run all tests
	npm test

test-watch: ## Run tests in watch mode
	npm run test:watch

test-demo: ## Test the demo functionality
	npm run test:demo

lint: ## Run ESLint
	npm run lint

lint-fix: ## Fix ESLint issues automatically
	npm run lint:fix

format: ## Format code with Prettier
	npm run format

clean: ## Clean build artifacts
	npm run clean

setup: install ## Setup the project (install + verify)
	@echo "✅ Project setup complete!"
	@echo "🚀 Run 'make dev' to start the development server"
	@echo "🧪 Run 'make test' to run tests"
	@echo "📖 See README.md for more information"
