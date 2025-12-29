.PHONY: run install migrate help

help:
	@echo "Available commands:"
	@echo "  make install  - Install Python dependencies"
	@echo "  make migrate  - Run database migrations"
	@echo "  make run      - Run the Django development server"

install:
	pip install -r requirements.txt

migrate:
	python manage.py makemigrations
	python manage.py migrate

run:
	python manage.py runserver



