#!/usr/bin/env bash
set -o errexit

pip install -r requirements.txt

python manage.py collectstatic --no-input

if [ -n "${DATABASE_URL_UNPOOLED:-}" ]; then
  DATABASE_URL="$DATABASE_URL_UNPOOLED" python manage.py migrate
else
  python manage.py migrate
fi
