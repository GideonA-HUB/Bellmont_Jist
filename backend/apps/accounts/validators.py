import re

from django.core.exceptions import ValidationError


class ComplexityValidator:
    def validate(self, password, user=None):
        if (
            not re.search(r"[A-Z]", password)
            or not re.search(r"[a-z]", password)
            or not re.search(r"\d", password)
            or not re.search(r"[^A-Za-z0-9]", password)
        ):
            raise ValidationError(
                "Password must include an uppercase letter, a lowercase letter, a number, and a symbol.",
                code="password_complexity",
            )

    def get_help_text(self):
        return "Use at least 10 characters with upper and lower case letters, a number, and a symbol."
