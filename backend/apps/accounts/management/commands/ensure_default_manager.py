import os

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand


class Command(BaseCommand):
    help = "Create or ensure the configured default manager account."

    def add_arguments(self, parser):
        parser.add_argument(
            "--reset-password",
            action="store_true",
            help="Update the password even if the manager account already exists.",
        )

    def handle(self, *args, **options):
        username = os.getenv(
            "DEFAULT_MANAGER_USERNAME",
            "AkashManger",
        ).strip()
        password = os.getenv("DEFAULT_MANAGER_PASSWORD", "")
        reset_password = options["reset_password"] or (
            os.getenv("DEFAULT_MANAGER_RESET_PASSWORD", "").lower() == "true"
        )

        if not username:
            self.stdout.write(
                self.style.WARNING("DEFAULT_MANAGER_USERNAME is empty; skipping.")
            )
            return

        User = get_user_model()
        existing = User.objects.filter(username=username).first()

        if existing is None:
            if not password:
                self.stdout.write(
                    self.style.WARNING(
                        "Default manager not configured; set "
                        "DEFAULT_MANAGER_PASSWORD to create it."
                    )
                )
                return

            manager = User(
                username=username,
                email=f"{username}@example.invalid",
                first_name="Manager",
                role=User.Role.MANAGER,
                is_active=True,
            )
            manager.set_password(password)
            manager.save()
            self.stdout.write(
                self.style.SUCCESS(f"Created default manager account '{username}'.")
            )
            return

        update_fields = []
        if existing.role != User.Role.MANAGER:
            existing.role = User.Role.MANAGER
            update_fields.append("role")
        if not existing.is_active:
            existing.is_active = True
            update_fields.append("is_active")
        if reset_password and password:
            existing.set_password(password)
            update_fields.append("password")

        if update_fields:
            existing.save(update_fields=update_fields)
            self.stdout.write(
                self.style.SUCCESS(f"Updated default manager account '{username}'.")
            )
        else:
            self.stdout.write(
                self.style.SUCCESS(f"Default manager account '{username}' is ready.")
            )
