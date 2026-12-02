.PHONY: all validate test db review cards author
all: validate test db review cards
validate: ; python3 src/validate.py
test: ; python3 -m pytest -q
db: ; python3 src/build_db.py
review: ; python3 src/review_queue.py
cards: ; python3 src/scenario_cards.py
# regenerate the FIRST DRAFT from the authoring scripts (refuses once any rule is signed)
author: ; cd tools && python3 author_base.py && python3 author_rules.py && python3 author_lexicon.py && python3 author_schemas.py
