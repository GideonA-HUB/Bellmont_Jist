from rest_framework.views import exception_handler


def api_exception_handler(exc, context):
    response = exception_handler(exc, context)
    if response is None:
        return None
    data = response.data
    detail = "Request failed."
    errors = {}
    if isinstance(data, dict):
        if set(data.keys()) == {"detail"}:
            detail = _as_text(data["detail"])
        else:
            errors = {key: _as_messages(value) for key, value in data.items()}
            detail = _as_text(data.get("detail")) if "detail" in data else "Please correct the highlighted fields."
            errors.pop("detail", None)
    elif isinstance(data, list):
        detail = _as_text(data[0]) if data else detail
    else:
        detail = _as_text(data)
    response.data = {"detail": detail, "errors": errors}
    return response


def _as_text(value) -> str:
    if isinstance(value, list):
        return _as_text(value[0]) if value else "Request failed."
    return str(value)


def _as_messages(value):
    if isinstance(value, list):
        return [str(item) for item in value]
    if isinstance(value, dict):
        return {key: _as_messages(item) for key, item in value.items()}
    return [str(value)]
