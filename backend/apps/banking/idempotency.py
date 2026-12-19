from django.db import IntegrityError, transaction
from rest_framework.exceptions import APIException

from apps.banking.models import IdempotencyRecord


class IdempotencyConflict(APIException):
    status_code = 409
    default_detail = "A request with this idempotency key is already being processed."
    default_code = "idempotency_conflict"


def begin_idempotency(*, user, key: str, path: str) -> IdempotencyRecord | None:
    if not key:
        raise APIException("Idempotency-Key header is required.")
    existing = IdempotencyRecord.objects.filter(customer=user, key=key).first()
    if existing:
        if existing.response_status == 0:
            raise IdempotencyConflict()
        return existing
    try:
        with transaction.atomic():
            return IdempotencyRecord.objects.create(
                customer=user, key=key, path=path, response_status=0, response_body={}
            )
    except IntegrityError:
        existing = IdempotencyRecord.objects.get(customer=user, key=key)
        if existing.response_status == 0:
            raise IdempotencyConflict()
        return existing


def finish_idempotency(record: IdempotencyRecord, status: int, body: dict) -> None:
    record.response_status = status
    record.response_body = body
    record.save(update_fields=["response_status", "response_body"])
