from apps.notifications.models import Notification


def notify(user, *, title: str, body: str, category: str, link: str = "") -> Notification | None:
    profile = getattr(user, "profile", None)
    if profile is not None:
        if category == Notification.Category.SECURITY and not profile.notify_security:
            return None
        if category == Notification.Category.ANNOUNCEMENT and not profile.notify_announcements:
            return None
        if category not in {Notification.Category.SECURITY, Notification.Category.ANNOUNCEMENT}:
            if not profile.notify_transactions:
                return None
    return Notification.objects.create(
        user=user, title=title, body=body, category=category, link=link
    )
