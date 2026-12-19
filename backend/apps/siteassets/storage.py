from django.conf import settings
from django.core.files.storage import FileSystemStorage, Storage


class CloudinaryMediaStorage(Storage):
    def _client(self):
        import cloudinary

        cloudinary.config(
            cloud_name=settings.CLOUDINARY_CLOUD_NAME,
            api_key=settings.CLOUDINARY_API_KEY,
            api_secret=settings.CLOUDINARY_API_SECRET,
            secure=True,
        )

    def _save(self, name, content):
        import cloudinary.uploader

        self._client()
        result = cloudinary.uploader.upload(
            content,
            folder="btb",
            resource_type="auto",
            unique_filename=True,
            overwrite=False,
        )
        return result["secure_url"]

    def url(self, name):
        return name

    def exists(self, name):
        return False

    def delete(self, name):
        return

    def size(self, name):
        return 0


class ConfiguredMediaStorage(Storage):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        if settings.USE_CLOUDINARY:
            self._impl = CloudinaryMediaStorage()
        else:
            self._impl = FileSystemStorage(location=settings.MEDIA_ROOT, base_url=settings.MEDIA_URL)

    def _save(self, name, content):
        return self._impl._save(name, content)

    def url(self, name):
        if name and (str(name).startswith("http://") or str(name).startswith("https://")):
            return name
        return self._impl.url(name)

    def exists(self, name):
        return self._impl.exists(name)

    def delete(self, name):
        return self._impl.delete(name)

    def size(self, name):
        return self._impl.size(name)

    def path(self, name):
        if hasattr(self._impl, "path"):
            return self._impl.path(name)
        raise NotImplementedError("Remote storage has no local path.")
