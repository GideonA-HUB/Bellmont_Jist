import pytest
from django.core.management import call_command


@pytest.fixture(autouse=True)
def seed_reference_data(db):
    call_command("seed_btb")
