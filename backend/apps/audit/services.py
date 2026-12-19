from apps.audit.models import AuditLog
from apps.core.constants import client_ip


def record_audit(*, actor, action, target=None, message="", metadata=None, request=None):
    authenticated = bool(actor and getattr(actor, "is_authenticated", False))
    AuditLog.objects.create(
        actor=actor if authenticated else None,
        action=action,
        target_type=target._meta.label if target is not None else "",
        target_id="" if target is None or not getattr(target, "pk", None) else str(target.pk),
        message=message,
        metadata=metadata or {},
        ip_address=client_ip(request),
    )
