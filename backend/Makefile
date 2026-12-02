.PHONY: api test migrate

api:
	python -m triage

test:
	python -m unittest discover -s tests -v

migrate:
	python -m alembic -c alembic.ini upgrade head
